"use client";

import { createContext, useContext, ReactNode } from "react";
import { useLiveRollers, ActiveSimulation, TimelineEvent } from "@/hooks/useLiveRollers";
import { Roller, Alert } from "@/lib/mock-api";
import type { SnapshotRoller } from "@/lib/api/simulation";

interface RollersContextValue {
  rollers: Roller[];
  alerts: Alert[];
  isError: boolean;
  triggerSimulation: (rollerId: string, type: 'overheating' | 'wear' | 'misalignment' | 'vibration') => void;
  timeline: TimelineEvent[];
  activeSimulation: ActiveSimulation | null;
  lastUpdated: string | null;
  // Snapshot mode (stubs – kept for interface compatibility)
  snapshotTimestamp: string | null;
  snapshotActive: boolean;
  activateSnapshot: (rows: Array<{
    roller_id: string; temperature: number; vibration: number;
    rpm: number; load: number; wear: number;
    thermal_stress: number; vibration_spike: number;
  }>) => Promise<void>;
  applySnapshotPredictions: (snapshotRollers: SnapshotRoller[], ts: string) => void;
  deactivateSnapshot: () => Promise<void>;
}

const RollersContext = createContext<RollersContextValue | null>(null);

export function RollersProvider({ children }: { children: ReactNode }) {
  const rollersState = useLiveRollers();
  return (
    <RollersContext.Provider value={rollersState}>
      {children}
    </RollersContext.Provider>
  );
}

export function useRollers(): RollersContextValue {
  const ctx = useContext(RollersContext);
  if (!ctx) throw new Error("useRollers must be used inside <RollersProvider>");
  return ctx;
}
