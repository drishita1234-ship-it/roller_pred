// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title MaintenanceLedger
/// @notice Tamper-proof on-chain ledger for predictive maintenance events.
/// @dev Deployed on a local Hardhat node for the GlassForge Sentinel system.
contract MaintenanceLedger {
    // ─── Data Structures ─────────────────────────────────────────────────────

    struct MaintenanceEvent {
        string rollerId;
        string eventType;
        uint256 predictedRUL;
        uint256 timestamp;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    MaintenanceEvent[] private records;
    address public owner;

    // ─── Events ───────────────────────────────────────────────────────────────

    event EventLogged(
        uint256 indexed index,
        string rollerId,
        string eventType,
        uint256 predictedRUL,
        uint256 timestamp
    );

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
    }

    // ─── Functions ────────────────────────────────────────────────────────────

    /// @notice Log a critical maintenance event to the immutable ledger.
    /// @param rollerId  Unique roller identifier (e.g. "RLR-003")
    /// @param eventType Human-readable event category (e.g. "CRITICAL_WARNING")
    /// @param predictedRUL Predicted remaining useful life in hours
    function logEvent(
        string calldata rollerId,
        string calldata eventType,
        uint256 predictedRUL
    ) external {
        MaintenanceEvent memory evt = MaintenanceEvent({
            rollerId: rollerId,
            eventType: eventType,
            predictedRUL: predictedRUL,
            timestamp: block.timestamp
        });

        records.push(evt);

        emit EventLogged(
            records.length - 1,
            rollerId,
            eventType,
            predictedRUL,
            block.timestamp
        );
    }

    /// @notice Retrieve all logged maintenance events.
    /// @return Array of all MaintenanceEvent structs stored on-chain.
    function getRecords() external view returns (MaintenanceEvent[] memory) {
        return records;
    }

    /// @notice Returns the total number of records logged.
    function recordCount() external view returns (uint256) {
        return records.length;
    }
}
