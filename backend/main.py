from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi import BackgroundTasks
from contextlib import asynccontextmanager
from pydantic import BaseModel
import joblib
import pandas as pd
import numpy as np
import os
import asyncio
import logging
import datetime
from typing import Optional

# ── Blockchain integration (graceful fallback when node is offline) ─────────
from blockchain import log_event as bc_log_event, get_records as bc_get_records, is_blockchain_available

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ── Load trained models ───────────────────────────────────────────────────────
BASE_DIR      = os.path.dirname(os.path.abspath(__file__))
anomaly_model = joblib.load(os.path.join(BASE_DIR, "../models/anomaly_model.pkl"))
rul_model     = joblib.load(os.path.join(BASE_DIR, "../models/rul_model.pkl"))

features = ["temperature", "vibration", "rpm", "load", "wear", "thermal_stress", "vibration_spike"]

# ── Pydantic models ───────────────────────────────────────────────────────────

class SensorData(BaseModel):
    roller_id:       str   = "RLR-001"
    temperature:     float
    vibration:       float
    rpm:             float
    load:            float
    wear:            float
    thermal_stress:  float
    vibration_spike: float


class CascadeRequest(BaseModel):
    roller_id:     str
    rul_threshold: float = 100.0


# ── Cascade adjacency graph ───────────────────────────────────────────────────
ROLLER_ADJACENCY: dict[str, list[str]] = {
    "RLR-001": ["RLR-002"],
    "RLR-002": ["RLR-001", "RLR-003"],
    "RLR-003": ["RLR-002", "RLR-004"],
    "RLR-004": ["RLR-003", "RLR-005"],
    "RLR-005": ["RLR-004"],
}
ROLLER_SEQUENCE = ["RLR-001", "RLR-002", "RLR-003", "RLR-004", "RLR-005"]

# ── Per-roller initial sensor state ──────────────────────────────────────────
# Each roller starts with slightly different baselines to
# create organic variation in the live simulation.
INITIAL_SENSOR_STATE: dict[str, dict] = {
    "RLR-001": {"temperature": 462.0, "vibration": 0.24, "rpm": 118.0, "load": 0.52, "wear": 0.06, "thermal_stress": 0.22, "vibration_spike": 0},
    "RLR-002": {"temperature": 448.0, "vibration": 0.31, "rpm": 121.0, "load": 0.48, "wear": 0.04, "thermal_stress": 0.18, "vibration_spike": 0},
    "RLR-003": {"temperature": 455.0, "vibration": 0.20, "rpm": 119.0, "load": 0.60, "wear": 0.03, "thermal_stress": 0.20, "vibration_spike": 0},
    "RLR-004": {"temperature": 468.0, "vibration": 0.27, "rpm": 116.0, "load": 0.65, "wear": 0.07, "thermal_stress": 0.25, "vibration_spike": 0},
    "RLR-005": {"temperature": 451.0, "vibration": 0.22, "rpm": 122.0, "load": 0.50, "wear": 0.05, "thermal_stress": 0.19, "vibration_spike": 0},
}

# ── Sensor hard limits ────────────────────────────────────────────────────────
SENSOR_LIMITS = {
    "temperature":   (300.0, 515.0),
    "vibration":     (0.05,  0.95),
    "rpm":           (80.0,  145.0),
    "load":          (0.10,  0.90),
    "wear":          (0.01,  0.98),
    "thermal_stress":(0.05,  1.00),
    "vibration_spike": (0,   1),
}

# ── Noise parameters per sensor (std-dev per 5s tick) ────────────────────────
SENSOR_NOISE = {
    "temperature":    1.5,
    "vibration":      0.008,
    "rpm":            0.8,
    "load":           0.012,
    "wear":           0.001,   # slow degradation
    "thermal_stress": 0.008,
    "vibration_spike": 0,
}

# ── Wear ratchet: wear only increases (irreversible degradation) ──────────────
WEAR_RATCHET = True

# ── In-memory live simulation state ──────────────────────────────────────────
# Deepcopy so mutations don't affect INITIAL_SENSOR_STATE
import copy
_live_sensor:      dict[str, dict] = copy.deepcopy(INITIAL_SENSOR_STATE)
_live_predictions: dict[str, dict] = {}
_last_updated:     Optional[str]   = None

# ── Helpers ───────────────────────────────────────────────────────────────────

def clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def calculate_health_score(remaining_life: float) -> float:
    return max(0.0, min(100.0, (remaining_life / 500.0) * 100.0))


def _determine_event_type(anomaly: int, rul: float) -> Optional[str]:
    if anomaly == -1 and rul < 50:
        return "ANOMALY_CRITICAL"
    if anomaly == -1:
        return "ANOMALY_DETECTED"
    if rul < 50:
        return "CRITICAL_WARNING"
    return None


def _run_ml(roller_id: str, sensors: dict) -> dict:
    """Run anomaly + RUL models for a single roller."""
    X = [[sensors[f] for f in features]]
    anomaly = int(anomaly_model.predict(X)[0])
    rul     = float(rul_model.predict(X)[0])
    health  = calculate_health_score(rul)

    if anomaly == -1 or rul < 100:
        status = "critical"
    elif rul <= 300:
        status = "warning"
    else:
        status = "healthy"

    return {
        "roller_id":      roller_id,
        "anomaly":        anomaly,
        "remaining_life": round(rul, 2),
        "health_score":   round(health, 2),
        "status":         status,
        "sensor":         {k: round(v, 4) for k, v in sensors.items()},
    }


# ── Background simulation loop ────────────────────────────────────────────────

async def simulation_loop():
    """
    Runs every 5 seconds. Applies small controlled noise to each roller's
    sensor state, runs ML prediction, stores results in _live_predictions.
    Triggers blockchain logging when a critical condition is detected.
    """
    global _live_sensor, _live_predictions, _last_updated

    # Seed NumPy RNG from system entropy once per process
    rng = np.random.default_rng()

    logger.info("Simulation loop started – updating every 5 seconds")

    while True:
        await asyncio.sleep(5)

        for roller_id in ROLLER_SEQUENCE:
            s = _live_sensor[roller_id]

            # Apply Gaussian noise to each sensor
            for field, std in SENSOR_NOISE.items():
                if field == "vibration_spike":
                    # Rare spike: 3% chance per tick
                    s[field] = 1 if rng.random() < 0.03 else 0
                    continue

                delta = float(rng.normal(0, std))

                # Slow drift: temperature tends to gradually rise,
                # wear always increases (irreversible)
                if field == "temperature":
                    delta += 0.08          # tiny upward drift
                if field == "wear":
                    delta = abs(delta)     # wear is monotonically increasing

                lo, hi = SENSOR_LIMITS[field]
                s[field] = clamp(s[field] + delta, lo, hi)

            # Recompute thermal_stress from temperature
            s["thermal_stress"] = clamp((s["temperature"] - 420.0) / 100.0, 0.05, 1.0)

            # Run ML
            pred = _run_ml(roller_id, s)
            _live_predictions[roller_id] = pred

            # Blockchain trigger (non-blocking best-effort)
            event_type = _determine_event_type(pred["anomaly"], pred["remaining_life"])
            if event_type:
                try:
                    result = bc_log_event(
                        roller_id=roller_id,
                        event_type=event_type,
                        predicted_rul=int(pred["remaining_life"]),
                    )
                    logger.info(
                        "Blockchain event | roller=%s type=%s rul=%.1f tx=%s",
                        roller_id, event_type, pred["remaining_life"],
                        result.get("tx_hash", "N/A"),
                    )
                except Exception as exc:
                    logger.debug("Blockchain log skipped: %s", exc)

        _last_updated = datetime.datetime.utcnow().isoformat() + "Z"
        logger.debug("Sim tick complete | updated=%s", _last_updated)


# ── Lifespan: start background loop on startup ────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initial prediction for all rollers so /simulation/state is not empty
    for roller_id in ROLLER_SEQUENCE:
        _live_predictions[roller_id] = _run_ml(roller_id, _live_sensor[roller_id])

    # Kick off background loop
    task = asyncio.create_task(simulation_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="GlassForge Sentinel API",
    description="Predictive maintenance API with live simulation, ML predictions, cascade analysis, and blockchain event ledger.",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/")
def home():
    return {"message": "GlassForge Sentinel v3.0 – Live Simulation + ML + Blockchain"}


@app.get("/health")
def health_check():
    return {
        "status":             "online",
        "blockchain":         "connected" if is_blockchain_available() else "offline",
        "simulation_running": True,
        "last_updated":       _last_updated,
    }


# ── GET /simulation/state ─────────────────────────────────────────────────────

@app.get("/simulation/state")
def get_simulation_state():
    """
    Returns the latest ML predictions for all 5 rollers.
    The frontend polls this every 5 seconds to update the dashboard.
    """
    return {
        "mode":         "live_simulation",
        "last_updated": _last_updated,
        "rollers":      list(_live_predictions.values()),
    }


# ── POST /predict  (still available for one-off calls / simulator page) ───────

@app.post("/predict")
def predict(data: SensorData):
    """Direct prediction endpoint – unchanged for backwards compatibility."""
    data_dict = data.model_dump() if hasattr(data, "model_dump") else data.dict()
    roller_id = data_dict.pop("roller_id", "RLR-001")

    X_data  = [[data_dict[f] for f in features]]
    anomaly = int(anomaly_model.predict(X_data)[0])
    rul     = float(rul_model.predict(X_data)[0])
    health  = calculate_health_score(rul)

    if anomaly == -1 or rul < 100:
        status = "critical"
    elif rul <= 300:
        status = "warning"
    else:
        status = "healthy"

    blockchain_result = None
    event_type = _determine_event_type(anomaly, rul)
    if event_type:
        try:
            blockchain_result = bc_log_event(roller_id=roller_id, event_type=event_type, predicted_rul=int(rul))
        except Exception as exc:
            blockchain_result = {"status": "error", "reason": str(exc)}

    return {
        "roller_id":      roller_id,
        "anomaly":        anomaly,
        "remaining_life": rul,
        "health_score":   round(health, 2),
        "status":         status,
        "blockchain":     blockchain_result,
    }


# ── POST /predict/cascade ─────────────────────────────────────────────────────

@app.post("/predict/cascade")
def predict_cascade(req: CascadeRequest):
    root = req.roller_id.upper()
    if root not in ROLLER_ADJACENCY:
        return {"error": f"Unknown roller '{root}'"}

    # BFS distances
    distances: dict[str, int] = {root: 0}
    queue = [root]
    while queue:
        current = queue.pop(0)
        for nb in ROLLER_ADJACENCY.get(current, []):
            if nb not in distances:
                distances[nb] = distances[current] + 1
                queue.append(nb)

    BASE_RISK = {1: 0.20, 2: 0.10, 3: 0.05}
    root_idx  = ROLLER_SEQUENCE.index(root) if root in ROLLER_SEQUENCE else 2
    affected  = []

    for roller_id, dist in distances.items():
        if roller_id == root:
            continue
        base       = BASE_RISK.get(dist, 0.02)
        target_idx = ROLLER_SEQUENCE.index(roller_id) if roller_id in ROLLER_SEQUENCE else 2
        direction  = "downstream" if target_idx > root_idx else "upstream"
        directional= 1.10 if direction == "downstream" else 0.90
        affected.append({
            "roller":        roller_id,
            "distance":      dist,
            "direction":     direction,
            "risk_increase": round(base * directional, 4),
        })

    affected.sort(key=lambda x: (x["distance"], -x["risk_increase"]))

    high_risk_count = len([a for a in affected if a["risk_increase"] >= 0.15])
    return {
        "root_failure":      root,
        "adjacency":         ROLLER_ADJACENCY,
        "affected":          affected,
        "cascade_severity":  "HIGH" if high_risk_count >= 2 else "MEDIUM" if affected else "LOW",
    }


# ── GET /blockchain/events ────────────────────────────────────────────────────

@app.get("/blockchain/events")
def get_blockchain_events():
    try:
        records = bc_get_records()
        return {
            "status":               "ok",
            "blockchain_connected": is_blockchain_available(),
            "total":                len(records),
            "events":               records,
        }
    except Exception as exc:
        logger.error("Failed to fetch blockchain records: %s", exc)
        return {"status": "error", "blockchain_connected": False, "total": 0, "events": [], "error": str(exc)}


# ── WebSocket /ws/predict ─────────────────────────────────────────────────────

@app.websocket("/ws/predict")
async def websocket_predict(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            payload   = await websocket.receive_json()
            is_list   = isinstance(payload, list)
            data_list = payload if is_list else [payload]
            results   = []

            for data in data_list:
                req_id        = data.get("id")
                features_data = {k: v for k, v in data.items() if k != "id"}
                roller_id     = features_data.pop("roller_id", req_id or "RLR-001")

                df = pd.DataFrame([features_data])
                X  = df[features]

                anomaly = int(anomaly_model.predict(X)[0])
                rul     = float(rul_model.predict(X)[0])
                health  = calculate_health_score(rul)

                status = "critical" if (anomaly == -1 or rul < 100) else "warning" if rul <= 300 else "healthy"

                blockchain_result = None
                event_type = _determine_event_type(anomaly, rul)
                if event_type:
                    try:
                        blockchain_result = bc_log_event(roller_id=roller_id, event_type=event_type, predicted_rul=int(rul))
                    except Exception as exc:
                        logger.error("WS blockchain log failed: %s", exc)

                results.append({
                    "id": req_id, "anomaly": anomaly,
                    "remaining_life": rul, "health_score": round(health, 2),
                    "status": status, "blockchain": blockchain_result,
                })

            await websocket.send_json(results if is_list else results[0])

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")