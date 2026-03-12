import { useState, useEffect, useCallback, useRef } from 'react';
import { predictRollerHealth, SensorData, checkApiHealth } from '../lib/api/predict';
import { Roller, RollerStatus, Alert } from '../lib/mock-api';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TimelineEvent {
  roller: string;
  event: 'Failure' | 'Cascade Risk';
  time: number;
}

export interface ActiveSimulation {
  rollerId: string;
  type: 'overheating' | 'wear' | 'misalignment' | 'vibration';
  timestamp: number;
}

// ── Timeline calculation ──────────────────────────────────────────────────────

export function calculateFailureTimeline(rollers: Roller[]): TimelineEvent[] {
  if (!rollers || rollers.length === 0) return [];

  let earliest = rollers[0];
  for (let i = 1; i < rollers.length; i++) {
    if (rollers[i].remaining_life_predicted < earliest.remaining_life_predicted) {
      earliest = rollers[i];
    }
  }

  const events: TimelineEvent[] = [];
  const baseTime = earliest.remaining_life_predicted;
  events.push({ roller: earliest.id, event: 'Failure', time: baseTime });

  const startIdx = rollers.findIndex(r => r.id === earliest.id);
  let currentTime = baseTime;
  for (let i = startIdx + 1; i < rollers.length; i++) {
    currentTime += 4;
    events.push({ roller: rollers[i].id, event: 'Cascade Risk', time: currentTime });
  }

  return events;
}

// ── Internal roller state shape ───────────────────────────────────────────────

interface RollerState {
  id: string;
  name: string;
  temperature:     number;
  vibration:       number;
  rpm:             number;
  load:            number;
  wear:            number;
  thermal_stress:  number;
  vibration_spike: number;
  health_score:    number;
  remaining_life_predicted: number;
  remaining_life_live:      number;
  status: RollerStatus;
  temperatureHistory: number[];
  vibrationHistory:   number[];
  speedHistory:       number[];
  // Simulation tool modifiers (UI-only spikes)
  artificialTemperatureSpike: number;
  artificialVibrationSpike:   number;
  artificialWearSpike:        number;
  artificialRpmSpike:         number;
  artificialThermalStressSpike: number;
}

const ROLLER_IDS   = ['RLR-001', 'RLR-002', 'RLR-003', 'RLR-004', 'RLR-005'];
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000';

// ── Initial state factory ─────────────────────────────────────────────────────

const INITIAL_TEMPS: Record<string, number> = {
  'RLR-001': 462, 'RLR-002': 448, 'RLR-003': 455, 'RLR-004': 468, 'RLR-005': 451,
};
const INITIAL_VIBS: Record<string, number> = {
  'RLR-001': 0.24, 'RLR-002': 0.31, 'RLR-003': 0.20, 'RLR-004': 0.27, 'RLR-005': 0.22,
};

function createInitialState(id: string, index: number): RollerState {
  const temp = INITIAL_TEMPS[id] ?? 455;
  const vib  = INITIAL_VIBS[id]  ?? 0.22;
  return {
    id,
    name: `Conveyor Roller ${index + 1}`,
    temperature:     temp,
    vibration:       vib,
    rpm:             120,
    load:            0.5,
    wear:            0.05,
    thermal_stress:  0.20,
    vibration_spike: 0,
    health_score:    90,
    remaining_life_predicted: 450,
    remaining_life_live:      450,
    status: 'healthy',
    temperatureHistory: Array(7).fill(temp),
    vibrationHistory:   Array(7).fill(vib),
    speedHistory:       Array(7).fill(120),
    artificialTemperatureSpike:   0,
    artificialVibrationSpike:     0,
    artificialWearSpike:          0,
    artificialRpmSpike:           0,
    artificialThermalStressSpike: 0,
  };
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useLiveRollers() {
  const [rollersState, setRollersState] = useState<Record<string, RollerState>>(
    Object.fromEntries(ROLLER_IDS.map((id, i) => [id, createInitialState(id, i)]))
  );

  const rollersRef = useRef(rollersState);
  useEffect(() => { rollersRef.current = rollersState; }, [rollersState]);

  const [alerts,           setAlerts]           = useState<Alert[]>([]);
  const [isConnected,      setIsConnected]       = useState(true);
  const [activeSimulation, setActiveSimulation]  = useState<ActiveSimulation | null>(null);
  const [lastUpdated,      setLastUpdated]       = useState<string | null>(null);

  const timelineAlertsSent = useRef<Set<string>>(new Set());

  // ── Simulation Tool (per-roller manual spike, same as before) ─────────────

  const triggerSimulation = useCallback(async (
    rollerId: string,
    type: 'overheating' | 'wear' | 'misalignment' | 'vibration'
  ) => {
    const cur = rollersRef.current[rollerId];
    if (!cur) return;

    let newTemp  = cur.temperature;
    let newVib   = cur.vibration;
    let newWear  = cur.wear;
    let newRpm   = cur.rpm;
    let newStress= cur.thermal_stress;
    let newSpike = cur.vibration_spike;

    switch (type) {
      case 'overheating':  newTemp += 60;  newStress += 0.4; break;
      case 'wear':         newWear += 0.3; newVib    += 0.2; break;
      case 'misalignment': newRpm  -= 8;  newVib    += 0.3; break;
      case 'vibration':    newVib   = 0.9; newSpike  = 1;   break;
    }

    newTemp  = Math.min(515, newTemp);
    newVib   = Math.min(0.95, newVib);
    newWear  = Math.min(0.98, newWear);

    console.log('Simulation triggered', rollerId, type);
    setActiveSimulation({ rollerId, type, timestamp: Date.now() });
    setTimeout(() => setActiveSimulation(null), 4000);

    const sensorData: SensorData = {
      roller_id:       rollerId,
      temperature:     +newTemp.toFixed(2),
      vibration:       +Math.min(1, newVib).toFixed(4),
      rpm:             +newRpm.toFixed(2),
      load:            +cur.load.toFixed(4),
      wear:            +Math.min(1, newWear).toFixed(4),
      thermal_stress:  +newStress.toFixed(4),
      vibration_spike: newSpike,
    };

    try {
      const prediction = await predictRollerHealth(sensorData);

      setRollersState((prev) => {
        const state = { ...prev[rollerId] };
        return {
          ...prev,
          [rollerId]: {
            ...state,
            ...sensorData,
            temperatureHistory: [...state.temperatureHistory.slice(1), sensorData.temperature],
            vibrationHistory:   [...state.vibrationHistory.slice(1),   sensorData.vibration],
            speedHistory:       [...state.speedHistory.slice(1),        sensorData.rpm],
            health_score:             prediction.health_score,
            remaining_life_predicted: prediction.remaining_life,
            remaining_life_live:      prediction.remaining_life,
            status:                   prediction.status as RollerStatus,
          },
        };
      });

      if (prediction.status === 'warning' || prediction.status === 'critical') {
        setAlerts((cur) => {
          const alert: Alert = {
            id:        Math.random().toString(36).slice(2, 9),
            rollerId,
            severity:  prediction.status === 'critical' ? 'critical' : 'warning',
            message:   prediction.status === 'critical'
              ? `${rollerId} failure predicted within ${Math.ceil(prediction.remaining_life)}h`
              : `${rollerId} vibration or temperature anomaly detected`,
            timestamp: new Date().toISOString(),
          };
          return [alert, ...cur].slice(0, 20);
        });
      }
    } catch (err) {
      console.error('Simulation API call failed', err);
    }
  }, []);

  // ── Core: poll GET /simulation/state every 5 seconds ─────────────────────

  useEffect(() => {
    let isMounted = true;

    const poll = async () => {
      try {
        const res  = await fetch(`${API_BASE_URL}/simulation/state`);
        if (!res.ok) throw new Error(res.statusText);

        const data = await res.json();
        // data.rollers: Array<{ roller_id, anomaly, remaining_life, health_score, status, sensor }>

        if (!isMounted) return;

        const newAlerts: Alert[] = [];

        setRollersState((prev) => {
          const next = { ...prev };

          for (const r of data.rollers) {
            const id      = r.roller_id as string;
            const sensor  = r.sensor ?? {};
            const pStatus = (r.status as string).toLowerCase() as RollerStatus;
            const existing = prev[id];
            if (!existing) continue;

            // Merge new sensor values, update history arrays
            const newTemp  = (sensor.temperature   ?? existing.temperature)  as number;
            const newVib   = (sensor.vibration      ?? existing.vibration)    as number;
            const newRpm   = (sensor.rpm             ?? existing.rpm)          as number;

            next[id] = {
              ...existing,
              temperature:     newTemp,
              vibration:       newVib,
              rpm:             newRpm,
              load:            (sensor.load           ?? existing.load)           as number,
              wear:            (sensor.wear            ?? existing.wear)           as number,
              thermal_stress:  (sensor.thermal_stress  ?? existing.thermal_stress) as number,
              vibration_spike: (sensor.vibration_spike ?? existing.vibration_spike) as number,
              temperatureHistory: [...existing.temperatureHistory.slice(1), newTemp],
              vibrationHistory:   [...existing.vibrationHistory.slice(1),   newVib],
              speedHistory:       [...existing.speedHistory.slice(1),        newRpm],
              health_score:             r.health_score as number,
              remaining_life_predicted: r.remaining_life as number,
              // reset countdown to fresh prediction each tick
              remaining_life_live:      r.remaining_life as number,
              status:                   pStatus,
            };

            if (pStatus === 'warning' || pStatus === 'critical') {
              newAlerts.push({
                id:        Math.random().toString(36).slice(2, 9),
                rollerId:  id,
                severity:  pStatus === 'critical' ? 'critical' : 'warning',
                message:   pStatus === 'critical'
                  ? `${id} failure predicted within ${Math.ceil(r.remaining_life)}h`
                  : `${id} vibration or temperature anomaly detected`,
                timestamp: new Date().toISOString(),
              });
            }
          }

          // ── Simple cascade propagation (client-side, same logic as before) ──
          const rollerSeq = ['RLR-001', 'RLR-002', 'RLR-003', 'RLR-004', 'RLR-005'];
          let cascadeVib = 0, cascadeWear = 0, cascadeSource = '';

          rollerSeq.forEach((rid) => {
            const r = next[rid];
            if (!r) return;

            if (cascadeVib > 0 || cascadeWear > 0) {
              r.vibration = Math.min(0.95, r.vibration + cascadeVib);
              r.wear      = Math.min(0.98, r.wear      + cascadeWear);
              r.vibrationHistory[r.vibrationHistory.length - 1] = r.vibration;

              if (r.status === 'healthy') {
                r.status = 'propagated risk' as RollerStatus;
                if (prev[rid]?.status !== 'propagated risk') {
                  newAlerts.push({
                    id:        Math.random().toString(36).slice(2, 9),
                    rollerId:  rid,
                    severity:  'warning',
                    message:   `Propagated Risk: ${rid} affected by upstream degradation (${cascadeSource})`,
                    timestamp: new Date().toISOString(),
                  });
                }
              }
            }

            if (r.status === 'critical') {
              cascadeVib += 0.15; cascadeWear += 0.10;
              if (!cascadeSource) cascadeSource = rid;
            } else if (r.status === 'warning') {
              cascadeVib += 0.07; cascadeWear += 0.05;
              if (!cascadeSource) cascadeSource = rid;
            }

            cascadeVib  *= 0.5;
            cascadeWear *= 0.5;
          });

          return next;
        });

        if (newAlerts.length > 0) {
          setAlerts((cur) => [...newAlerts, ...cur].slice(0, 30));
        }

        setLastUpdated(data.last_updated ?? new Date().toISOString());
        setIsConnected(true);
      } catch (err) {
        console.error('Failed to fetch simulation state:', err);
        if (isMounted) setIsConnected(false);
      }
    };

    // Poll immediately on mount, then every 5 seconds
    poll();
    const intervalId = setInterval(poll, 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  // ── Health check ───────────────────────────────────────────────────────────

  useEffect(() => {
    let isMounted = true;
    const verify = async () => {
      try {
        const res  = await fetch(`${API_BASE_URL}/health`);
        const data = await res.json();
        if (isMounted) setIsConnected(data.status === 'online');
      } catch {
        if (isMounted) setIsConnected(false);
      }
    };
    verify();
    const hi = setInterval(verify, 10000);
    return () => { isMounted = false; clearInterval(hi); };
  }, []);

  // ── Countdown timer (1 s decrement of remaining_life_live) ────────────────

  useEffect(() => {
    const tid = setInterval(() => {
      setRollersState((cur) => {
        const next  = { ...cur };
        let changed = false;

        Object.keys(next).forEach((id) => {
          const r = next[id];
          const newLive = Math.max(0, r.remaining_life_live - 1 / 3600);
          if (newLive === r.remaining_life_live) return;
          changed = true;

          let newStatus = r.status;
          if (newLive <= 100)                                           newStatus = 'critical';
          else if (newLive <= 300 && r.status === 'healthy')           newStatus = 'warning';
          else if (newLive > 300  && r.status !== 'propagated risk')   newStatus = 'healthy';

          next[id] = { ...r, remaining_life_live: newLive, status: newStatus };
        });

        return changed ? next : cur;
      });
    }, 1000);

    return () => clearInterval(tid);
  }, []);

  // ── Alert TTL cleanup ──────────────────────────────────────────────────────

  useEffect(() => {
    const ci = setInterval(() => {
      setAlerts((cur) => {
        const now = Date.now();
        return cur.filter((a) => now - new Date(a.timestamp).getTime() < 30_000);
      });
    }, 30_000);
    return () => clearInterval(ci);
  }, []);

  // ── Shape output for pages ─────────────────────────────────────────────────

  const rollers: Roller[] = Object.values(rollersState)
    .map((r) => ({
      id:                       r.id,
      name:                     r.name,
      status:                   r.status,
      temperature:              r.temperatureHistory,
      vibration:                r.vibrationHistory,
      speed:                    r.speedHistory,
      remaining_life_predicted: r.remaining_life_predicted,
      remaining_life_live:      r.remaining_life_live,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const timeline = calculateFailureTimeline(rollers);

  return {
    rollers,
    alerts,
    isError: !isConnected,
    triggerSimulation,
    timeline,
    activeSimulation,
    lastUpdated,
    // Snapshot API stubs (kept for context compatibility, no-op now)
    snapshotTimestamp:         null as string | null,
    snapshotActive:            false,
    activateSnapshot:          async () => {},
    applySnapshotPredictions:  () => {},
    deactivateSnapshot:        async () => {},
  };
}
