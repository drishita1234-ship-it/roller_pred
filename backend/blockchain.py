"""
blockchain.py – web3.py integration layer for the GlassForge Sentinel
                predictive maintenance system.

Connects to a local Hardhat Ethereum node and exposes a single helper
function `log_event()` that records critical maintenance events as
immutable on-chain transactions.

Contract auto-discovery:
  - Address is read from  ./contract_address.txt  (written by deploy.js)
  - ABI     is read from  ./MaintenanceLedger_abi.json  (written by deploy.js)

Environment variables (optional overrides):
  BLOCKCHAIN_RPC_URL  – defaults to http://127.0.0.1:8545
  CONTRACT_ADDRESS    – overrides contract_address.txt
"""

from __future__ import annotations

import json
import logging
import os
import time
from pathlib import Path
from typing import Any

from web3 import Web3
from web3.middleware import ExtraDataToPOAMiddleware  # handles Hardhat geth-poa

logger = logging.getLogger(__name__)

# ── Configuration ─────────────────────────────────────────────────────────────

BASE_DIR = Path(__file__).parent
RPC_URL = os.getenv("BLOCKCHAIN_RPC_URL", "http://127.0.0.1:8545")

_ABI_PATH = BASE_DIR / "MaintenanceLedger_abi.json"
_ADDR_PATH = BASE_DIR / "contract_address.txt"


# ── Internal helpers ──────────────────────────────────────────────────────────

def _load_abi() -> list[dict]:
    if not _ABI_PATH.exists():
        raise FileNotFoundError(
            f"ABI file not found at {_ABI_PATH}. "
            "Run 'npm run deploy:local' inside the blockchain/ directory first."
        )
    with open(_ABI_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def _load_address() -> str:
    env_addr = os.getenv("CONTRACT_ADDRESS", "").strip()
    if env_addr:
        return Web3.to_checksum_address(env_addr)
    if not _ADDR_PATH.exists():
        raise FileNotFoundError(
            f"Contract address file not found at {_ADDR_PATH}. "
            "Run 'npm run deploy:local' inside the blockchain/ directory first."
        )
    raw = _ADDR_PATH.read_text(encoding="utf-8").strip()
    return Web3.to_checksum_address(raw)


# ── Public interface ──────────────────────────────────────────────────────────

class BlockchainClient:
    """Singleton-like client that connects once and reuses the connection."""

    _instance: "BlockchainClient | None" = None

    def __init__(self) -> None:
        self.w3 = Web3(Web3.HTTPProvider(RPC_URL))
        # Hardhat uses PoA-compatible middleware
        self.w3.middleware_onion.inject(ExtraDataToPOAMiddleware, layer=0)

        self._connected = self.w3.is_connected()
        self._contract = None

        if self._connected:
            try:
                abi = _load_abi()
                address = _load_address()
                self._contract = self.w3.eth.contract(address=address, abi=abi)
                logger.info("BlockchainClient connected to %s | contract %s", RPC_URL, address)
            except FileNotFoundError as exc:
                logger.warning("BlockchainClient: %s – blockchain logging disabled.", exc)
        else:
            logger.warning(
                "BlockchainClient: cannot reach %s – blockchain logging disabled.", RPC_URL
            )

    @classmethod
    def get(cls) -> "BlockchainClient":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    @property
    def available(self) -> bool:
        return self._connected and self._contract is not None

    def log_event(self, roller_id: str, event_type: str, predicted_rul: int) -> dict[str, Any]:
        """
        Submit a logEvent transaction to the MaintenanceLedger contract.

        Parameters
        ----------
        roller_id     : e.g. "RLR-003"
        event_type    : e.g. "CRITICAL_WARNING" | "ANOMALY_DETECTED"
        predicted_rul : integer RUL value (floored)

        Returns
        -------
        dict with keys: tx_hash, roller_id, event_type, predicted_rul, timestamp, status
        """
        if not self.available:
            logger.warning("log_event called but blockchain is unavailable – skipping.")
            return {
                "status": "skipped",
                "reason": "Blockchain node unreachable or contract not deployed.",
                "roller_id": roller_id,
                "event_type": event_type,
                "predicted_rul": predicted_rul,
                "timestamp": int(time.time()),
                "tx_hash": None,
            }

        account = self.w3.eth.accounts[0]  # Use first Hardhat test account
        rul_int = max(0, int(predicted_rul))

        tx_hash = self._contract.functions.logEvent(
            roller_id, event_type, rul_int
        ).transact({"from": account})

        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash, timeout=30)
        tx_hash_hex = receipt["transactionHash"].hex()

        logger.info(
            "Blockchain event logged | roller=%s type=%s rul=%d tx=%s",
            roller_id, event_type, rul_int, tx_hash_hex
        )

        return {
            "status": "recorded",
            "tx_hash": tx_hash_hex,
            "roller_id": roller_id,
            "event_type": event_type,
            "predicted_rul": rul_int,
            "timestamp": int(time.time()),
        }

    def get_records(self) -> list[dict[str, Any]]:
        """
        Fetch all logged maintenance events from the contract (read-only call).

        Returns
        -------
        List of dicts with keys: roller_id, event_type, predicted_rul, timestamp
        """
        if not self.available:
            return []

        raw = self._contract.functions.getRecords().call()
        return [
            {
                "roller_id": rec[0],
                "event_type": rec[1],
                "predicted_rul": int(rec[2]),
                "timestamp": int(rec[3]),
            }
            for rec in raw
        ]


# ── Module-level convenience functions ───────────────────────────────────────

def log_event(roller_id: str, event_type: str, predicted_rul: int | float) -> dict[str, Any]:
    """Module-level wrapper – use this in main.py."""
    return BlockchainClient.get().log_event(roller_id, event_type, int(predicted_rul))


def get_records() -> list[dict[str, Any]]:
    """Module-level wrapper – use this in main.py."""
    return BlockchainClient.get().get_records()


def is_blockchain_available() -> bool:
    return BlockchainClient.get().available
