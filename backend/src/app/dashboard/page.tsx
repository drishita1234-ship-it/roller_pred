
"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RollerCard } from "@/components/dashboard/RollerCard";
import { HealthCharts } from "@/components/dashboard/HealthCharts";
import { RULPanel } from "@/components/dashboard/RULPanel";
import { AlertFeed } from "@/components/dashboard/AlertFeed";
import { SimulationTool } from "@/components/dashboard/SimulationTool";
import { DigitalTwin3D } from "@/components/dashboard/DigitalTwin3D";
import { FailurePropagationGraph } from "@/components/dashboard/FailurePropagationGraph";
import { FailureTimeline } from "@/components/dashboard/FailureTimeline";
import { RootCauseAnalyzer } from "@/components/dashboard/RootCauseAnalyzer";
import { CascadeView } from "@/components/dashboard/CascadeView";
import { useRollers } from "@/contexts/RollersContext";
import { Loader2, RefreshCw, LayoutDashboard, Database, Zap, Cpu, GitFork, Radio } from "lucide-react";

export default function DashboardPage() {
  const {
    rollers, alerts, isError, triggerSimulation, timeline, activeSimulation,
    lastUpdated,
  } = useRollers();

  const [activeRollerId,   setActiveRollerId]   = useState<string | null>(null);
  const [rcaRollerId,      setRcaRollerId]       = useState<string | null>(null);
  const [showCascade,      setShowCascade]        = useState(false);

  const rcaRoller = rollers.find(r => r.id === rcaRollerId) ?? null;

  useEffect(() => {
    if (!activeRollerId && rollers.length > 0) {
      setActiveRollerId(rollers[0].id);
    }
  }, [rollers, activeRollerId]);

  const activeRoller = rollers.find(r => r.id === activeRollerId) || rollers[0];

  if (!rollers || rollers.length === 0) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
        <p className="font-headline tracking-widest text-primary animate-pulse">BOOTING SENTINEL OS...</p>
      </div>
    );
  }

  return (
    <main className="flex-1 container mx-auto p-4 md:p-6 space-y-6 pb-20">

      {/* ── Top Status Bar ── */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex items-center gap-2">
          <LayoutDashboard className="w-5 h-5 text-primary" />
          <h2 className="text-sm font-headline font-bold uppercase tracking-[0.3em]">Operational Dashboard</h2>
        </div>
        <div className="flex items-center gap-3">
          {/* Cascade toggle */}
          <button
            id="cascade-view-toggle"
            onClick={() => setShowCascade(p => !p)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[10px] font-headline uppercase tracking-widest transition-all ${
              showCascade
                ? "bg-orange-500/20 border-orange-500/50 text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
                : "bg-white/5 border-white/10 text-muted-foreground hover:border-orange-500/30 hover:text-orange-400"
            }`}
          >
            <GitFork className="w-3 h-3" />
            Cascade View
          </button>
          {/* Live simulation indicator */}
          <div className="flex items-center gap-4 text-[10px] font-headline uppercase tracking-widest text-muted-foreground bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
            <span className="flex items-center gap-1.5">
              <Database className="w-3 h-3 text-primary" />
              Live Simulation
            </span>
            <div className="w-[1px] h-3 bg-white/20" />
            <span className="flex items-center gap-1.5">
              <Radio className="w-3 h-3 text-green-400 animate-pulse" />
              {lastUpdated
                ? `Updated ${new Date(lastUpdated).toLocaleTimeString()}`
                : 'Syncing...'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Simulation Banner ── */}
      <AnimatePresence>
        {activeSimulation && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className="bg-orange-500/20 border border-orange-500/50 p-4 rounded-xl flex items-center justify-center gap-4 shadow-[0_0_30px_rgba(249,115,22,0.3)] backdrop-blur-md relative z-50"
          >
            <div className="bg-orange-500 p-2 rounded-full text-black">
              <Zap className="w-5 h-5" />
            </div>
            <span className="text-sm font-headline uppercase tracking-[0.2em] text-orange-400 font-bold">
              Simulation injected <span className="text-white mx-2">•</span>{" "}
              <span className="text-white font-mono">{activeSimulation.type}</span> anomaly directly engaged onto module{" "}
              <span className="text-white font-mono">{activeSimulation.rollerId}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Cascade View (expandable panel) ── */}
      <AnimatePresence>
        {showCascade && (
          <CascadeView
            rollers={rollers}
            onClose={() => setShowCascade(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Roller Cards Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {rollers.map((roller) => (
          <div key={roller.id} className="relative group">
            <RollerCard
              roller={roller}
              isActive={activeRollerId === roller.id}
              onClick={() => setActiveRollerId(roller.id)}
              activeSimulation={activeSimulation}
            />
            {/* RCA trigger */}
            <button
              onClick={() => setRcaRollerId(prev => prev === roller.id ? null : roller.id)}
              title="Open Root Cause Analyzer"
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg bg-primary/20 border border-primary/30 hover:bg-primary/30 z-10"
            >
              <Cpu className="w-3 h-3 text-primary" />
            </button>
            {/* Cascade trigger per card */}
            <button
              onClick={() => { setShowCascade(true); }}
              title="Analyse cascade from this roller"
              className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg bg-orange-500/20 border border-orange-500/30 hover:bg-orange-500/30 z-10"
            >
              <GitFork className="w-3 h-3 text-orange-400" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
          <FailurePropagationGraph rollers={rollers} />
          <DigitalTwin3D
            rollers={rollers}
            activeId={activeRollerId || ''}
            onRollerSelect={setActiveRollerId}
            activeSimulation={activeSimulation}
          />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-8">
              <HealthCharts roller={activeRoller} />
            </div>
            <div className="md:col-span-4">
              <RULPanel rulValue={activeRoller.remaining_life_live} predictedValue={activeRoller.remaining_life_predicted} />
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-3 space-y-6 h-full flex flex-col">
          <div className="flex-1 min-h-[300px]">
            <AlertFeed alerts={alerts} />
          </div>
          <FailureTimeline timeline={timeline} />
          <div className="flex-1 min-h-[300px]">
            <SimulationTool
              activeRollerId={activeRollerId || "RLR-001"}
              onTrigger={triggerSimulation}
            />
          </div>
        </div>
      </div>

      {/* Root Cause Analyzer Side Panel */}
      <AnimatePresence>
        {rcaRoller && (
          <RootCauseAnalyzer
            roller={rcaRoller}
            onClose={() => setRcaRollerId(null)}
          />
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="fixed bottom-0 w-full bg-background/90 border-t border-white/10 backdrop-blur-md px-6 py-2 flex justify-between items-center z-40 text-[9px] uppercase tracking-widest text-muted-foreground font-headline">
        <div className="flex gap-4">
          <span>FACTORY LOC: NORTH-A12</span>
          <span>UPTIME: 142.5 HRS</span>
        </div>
        <div className="text-primary/60 flex items-center gap-2">
          <Cpu className="w-3 h-3" />
          HOVER ROLLER CARDS • ⚙ ROOT CAUSE ANALYSIS • ↖ CASCADE VIEW
        </div>
      </footer>
    </main>
  );
}
