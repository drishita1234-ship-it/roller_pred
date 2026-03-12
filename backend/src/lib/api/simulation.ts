// ── Types ───────────────────────────────────────────────────────────────────

export interface SnapshotRoller {
  roller_id: string;
  anomaly: number;
  remaining_life: number;
  health_score: number;
  status: "healthy" | "warning" | "critical";
  sensor: Record<string, number>;
}

export interface SnapshotData {
  timestamp: string;
  rollers: SnapshotRoller[];
}

export interface SnapshotResponse {
  snapshot_active: boolean;
  snapshot: SnapshotData | null;
}

export interface CascadeAffected {
  roller: string;
  distance: number;
  direction: "upstream" | "downstream";
  risk_increase: number;
}

export interface CascadeResponse {
  root_failure: string;
  adjacency: Record<string, string[]>;
  affected: CascadeAffected[];
  cascade_severity: "LOW" | "MEDIUM" | "HIGH";
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

// ── Snapshot API ─────────────────────────────────────────────────────────────

/**
 * Upload a JSON/CSV-like payload to lock a simulation snapshot on the backend.
 * Accepts an array of raw sensor rows (one per roller).
 */
export async function loadSnapshot(
  rollers: Array<{
    roller_id: string;
    temperature: number;
    vibration: number;
    rpm: number;
    load: number;
    wear: number;
    thermal_stress: number;
    vibration_spike: number;
  }>
): Promise<{ status: string; snapshot_timestamp: string; rollers: number }> {
  const res = await fetch(`${API_BASE}/simulation/load_snapshot`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rollers }),
  });
  if (!res.ok) throw new Error(`load_snapshot failed: ${res.statusText}`);
  return res.json();
}

/** Fetch the current snapshot state from the backend. */
export async function fetchSnapshot(): Promise<SnapshotResponse> {
  const res = await fetch(`${API_BASE}/simulation/snapshot`);
  if (!res.ok) throw new Error(`fetch_snapshot failed: ${res.statusText}`);
  return res.json();
}

/** Clear the active snapshot and resume live mode. */
export async function clearSnapshot(): Promise<void> {
  await fetch(`${API_BASE}/simulation/load_snapshot`, { method: "DELETE" });
}

// ── Cascade API ───────────────────────────────────────────────────────────────

/** Run a cascading failure prediction starting from rollerId as the root. */
export async function predictCascade(rollerId: string): Promise<CascadeResponse> {
  const res = await fetch(`${API_BASE}/predict/cascade`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roller_id: rollerId }),
  });
  if (!res.ok) throw new Error(`predict_cascade failed: ${res.statusText}`);
  return res.json();
}
