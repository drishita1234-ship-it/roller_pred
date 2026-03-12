"use client";

import { useState, useMemo } from "react";
import { useRollers } from "@/contexts/RollersContext";
import { Roller } from "@/lib/mock-api";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList, Wrench, AlertTriangle, CheckCircle2, Clock,
  DollarSign, Users, Cpu, ChevronRight, Zap
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────
interface PlannerInputs {
  maintenanceWindow: number;   // hours
  technicians: number;
  budget: number;              // USD
  priority: "low" | "medium" | "high";
}

interface MaintenanceTask {
  rollerId: string;
  action: string;
  estimatedTime: number;       // hours
  estimatedCost: number;       // USD
  severity: "critical" | "warning" | "healthy";
  priorityScore: number;
}

// ─── Priority scoring ─────────────────────────────────────────
function scoredRollers(rollers: Roller[]): (Roller & { score: number })[] {
  return rollers
    .map(r => {
      const rul = Math.max(r.remaining_life_predicted, 0.1);
      const avgVib  = r.vibration.reduce((a, b) => a + b, 0) / r.vibration.length;
      const avgTemp = r.temperature.reduce((a, b) => a + b, 0) / r.temperature.length;
      const score = (1 / rul) * 0.5 + avgVib * 0.3 + (avgTemp / 520) * 0.2;
      return { ...r, score };
    })
    .sort((a, b) => b.score - a.score);
}

function buildTasks(rollers: Roller[], inputs: PlannerInputs): MaintenanceTask[] {
  const TASK_CONFIG: Record<string, { label: string; time: number; baseCost: number }> = {
    critical: { label: "Replace bearing",        time: 2.5, baseCost: 4500 },
    warning:  { label: "Lubricate & inspect",    time: 1.0, baseCost: 1200 },
    healthy:  { label: "Routine monitoring",     time: 0.5, baseCost:  300 },
  };

  const priorityMultiplier = { low: 0.8, medium: 1, high: 1.3 }[inputs.priority];

  let totalTime = 0;
  let totalCost = 0;
  const tasks: MaintenanceTask[] = [];

  for (const r of scoredRollers(rollers)) {
    const sev = r.status === "critical" ? "critical"
              : r.status === "warning"  ? "warning"
              : "healthy";

    const cfg = TASK_CONFIG[sev];
    const taskTime = cfg.time;
    const taskCost = cfg.baseCost * priorityMultiplier;

    if (totalTime + taskTime > inputs.maintenanceWindow) continue;
    if (totalCost + taskCost > inputs.budget) continue;

    tasks.push({
      rollerId: r.id,
      action: r.status === "critical" ? `${cfg.label} on ${r.id}`
            : r.status === "warning"  ? `${cfg.label} on ${r.id}`
            : `${cfg.label} — ${r.id}`,
      estimatedTime: taskTime,
      estimatedCost: Math.round(taskCost),
      severity: sev,
      priorityScore: r.score,
    });

    totalTime += taskTime;
    totalCost += Math.round(taskCost);
  }

  return tasks;
}

// ─── Sub-components ───────────────────────────────────────────
const SEV_COLOR: Record<string, string> = {
  critical: "text-red-400 border-red-500/30 bg-red-500/10",
  warning:  "text-yellow-400 border-yellow-500/30 bg-yellow-500/10",
  healthy:  "text-green-400 border-green-500/30 bg-green-500/10",
};
const SEV_ICON: Record<string, React.ReactNode> = {
  critical: <AlertTriangle className="w-3.5 h-3.5 text-red-500" />,
  warning:  <AlertTriangle className="w-3.5 h-3.5 text-yellow-500" />,
  healthy:  <CheckCircle2  className="w-3.5 h-3.5 text-green-500" />,
};

// ─── Main Page ────────────────────────────────────────────────
export default function PlannerPage() {
  const { rollers } = useRollers();

  const [inputs, setInputs] = useState<PlannerInputs>({
    maintenanceWindow: 8,
    technicians: 2,
    budget: 20000,
    priority: "medium",
  });
  const [generated, setGenerated] = useState(false);

  const tasks = useMemo(() => (generated ? buildTasks(rollers, inputs) : []), [rollers, inputs, generated]);
  const totalTime = tasks.reduce((s, t) => s + t.estimatedTime, 0);
  const totalCost = tasks.reduce((s, t) => s + t.estimatedCost, 0);

  return (
    <main className="container mx-auto p-4 md:p-6 pb-10 space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20">
          <ClipboardList className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-sm font-headline font-bold uppercase tracking-[0.3em] text-white">
            AI Maintenance Planner
          </h1>
          <p className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
            Optimized maintenance schedule based on live roller health
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* ─── LEFT: Inputs ─── */}
        <Card className="lg:col-span-2 glass-card border-white/5 bg-black/30">
          <CardHeader className="pb-3 border-b border-white/10">
            <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-primary">
              Constraint Parameters
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-6">

            {/* Maintenance Window */}
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
                <span className="flex items-center gap-1.5"><Clock className="w-3 h-3" />Maintenance Window</span>
                <span className="text-white font-mono">{inputs.maintenanceWindow}h</span>
              </div>
              <input
                type="range" min={2} max={24} step={1}
                value={inputs.maintenanceWindow}
                onChange={e => setInputs(p => ({ ...p, maintenanceWindow: +e.target.value }))}
                className="w-full accent-primary h-1 bg-white/10 rounded-full cursor-pointer"
              />
              <div className="flex justify-between text-[9px] font-mono text-muted-foreground/50">
                <span>2h</span><span>24h</span>
              </div>
            </div>

            {/* Technicians */}
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
                <span className="flex items-center gap-1.5"><Users className="w-3 h-3" />Technicians Available</span>
                <span className="text-white font-mono">{inputs.technicians}</span>
              </div>
              <input
                type="range" min={1} max={8} step={1}
                value={inputs.technicians}
                onChange={e => setInputs(p => ({ ...p, technicians: +e.target.value }))}
                className="w-full accent-primary h-1 bg-white/10 rounded-full cursor-pointer"
              />
              <div className="flex justify-between text-[9px] font-mono text-muted-foreground/50">
                <span>1</span><span>8</span>
              </div>
            </div>

            {/* Budget */}
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
                <span className="flex items-center gap-1.5"><DollarSign className="w-3 h-3" />Budget</span>
                <span className="text-white font-mono">${inputs.budget.toLocaleString()}</span>
              </div>
              <input
                type="range" min={1000} max={50000} step={500}
                value={inputs.budget}
                onChange={e => setInputs(p => ({ ...p, budget: +e.target.value }))}
                className="w-full accent-primary h-1 bg-white/10 rounded-full cursor-pointer"
              />
              <div className="flex justify-between text-[9px] font-mono text-muted-foreground/50">
                <span>$1k</span><span>$50k</span>
              </div>
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <p className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Cpu className="w-3 h-3" />Production Priority
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["low", "medium", "high"] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setInputs(prev => ({ ...prev, priority: p }))}
                    className={cn(
                      "px-3 py-2 rounded-lg text-[10px] font-headline uppercase tracking-widest border transition-all",
                      inputs.priority === p
                        ? p === "high"   ? "bg-red-500/20 border-red-500/50 text-red-400"
                        : p === "medium" ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-400"
                        : "bg-green-500/20 border-green-500/50 text-green-400"
                        : "border-white/10 text-muted-foreground hover:border-white/20"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => setGenerated(true)}
              className="w-full py-3 rounded-xl bg-primary text-black font-headline font-bold uppercase tracking-[0.2em] text-xs hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 neon-glow-blue"
            >
              <Zap className="w-4 h-4" />
              Generate Maintenance Plan
            </motion.button>

            {/* Roller Priority Preview */}
            <div className="space-y-2">
              <p className="text-[9px] font-headline uppercase tracking-widest text-muted-foreground">AI Priority Queue</p>
              {scoredRollers(rollers).map((r, i) => (
                <div key={r.id} className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-muted-foreground">#{i + 1} {r.id}</span>
                  <div className="flex items-center gap-2">
                    <span className={cn("px-1.5 py-0.5 rounded text-[9px] font-bold uppercase", SEV_COLOR[r.status === "critical" ? "critical" : r.status === "warning" ? "warning" : "healthy"])}>
                      {r.status}
                    </span>
                    <span className="text-primary">{r.score.toFixed(4)}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ─── RIGHT: Plan Output ─── */}
        <div className="lg:col-span-3 space-y-4">
          {!generated ? (
            <div className="h-full glass-card border-white/5 bg-black/20 rounded-xl flex flex-col items-center justify-center gap-4 min-h-[400px]">
              <div className="p-4 rounded-full bg-primary/10 border border-primary/20">
                <ClipboardList className="w-8 h-8 text-primary/50" />
              </div>
              <p className="text-xs font-headline uppercase tracking-widest text-muted-foreground text-center max-w-xs">
                Configure your constraints and click <span className="text-primary">Generate</span> to produce an AI-optimized maintenance schedule
              </p>
            </div>
          ) : (
            <AnimatePresence>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                {/* Summary Header */}
                <Card className="glass-card border-primary/20 bg-primary/5">
                  <CardContent className="p-5">
                    <div className="flex flex-wrap gap-6 items-center justify-between">
                      <div>
                        <p className="text-[9px] font-headline uppercase tracking-[0.3em] text-primary mb-1">Generated Plan</p>
                        <p className="text-xl font-headline font-bold text-white">{tasks.length} Tasks Scheduled</p>
                      </div>
                      <div className="flex gap-6">
                        <div className="text-center">
                          <p className="text-[9px] font-headline uppercase tracking-widest text-muted-foreground">Total Time</p>
                          <p className="text-lg font-mono font-bold text-white">{totalTime.toFixed(1)}h</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[9px] font-headline uppercase tracking-widest text-muted-foreground">Est. Cost</p>
                          <p className="text-lg font-mono font-bold text-white">${totalCost.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[9px] font-headline uppercase tracking-widest text-muted-foreground">Technicians</p>
                          <p className="text-lg font-mono font-bold text-white">{inputs.technicians}</p>
                        </div>
                      </div>
                    </div>

                    {/* Budget utilization bar */}
                    <div className="mt-4 space-y-1">
                      <div className="flex justify-between text-[9px] font-mono text-muted-foreground">
                        <span>Budget utilization</span>
                        <span>{Math.round((totalCost / inputs.budget) * 100)}%</span>
                      </div>
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (totalCost / inputs.budget) * 100)}%` }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                          className={cn("h-full rounded-full", totalCost > inputs.budget * 0.9 ? "bg-red-500" : "bg-primary")}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Task List */}
                {tasks.length === 0 ? (
                  <Card className="glass-card border-white/5">
                    <CardContent className="p-8 text-center">
                      <p className="text-xs font-headline uppercase tracking-widest text-muted-foreground">
                        No tasks fit within current constraints. Try increasing the maintenance window or budget.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  tasks.map((task, i) => (
                    <motion.div
                      key={task.rollerId}
                      initial={{ opacity: 0, x: 30 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.08 }}
                    >
                      <Card className={cn("glass-card border transition-all", SEV_COLOR[task.severity].split(" ").slice(1).join(" "))}>
                        <CardContent className="p-4 flex items-center gap-4">
                          <div className="flex-shrink-0 w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-mono text-muted-foreground">
                            {i + 1}
                          </div>
                          <div className="flex-shrink-0">{SEV_ICON[task.severity]}</div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-headline font-semibold text-white capitalize">{task.action}</p>
                            <div className="flex items-center gap-3 mt-1">
                              <span className={cn("text-[9px] font-headline font-bold uppercase px-1.5 py-0.5 rounded border", SEV_COLOR[task.severity])}>
                                {task.severity}
                              </span>
                              <span className="text-[9px] font-mono text-muted-foreground">Score: {task.priorityScore.toFixed(4)}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-0.5">
                            <p className="text-xs font-mono text-white">{task.estimatedTime}h</p>
                            <p className="text-[10px] font-mono text-muted-foreground">${task.estimatedCost.toLocaleString()}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-muted-foreground/30" />
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))
                )}

                {/* Regenerate button */}
                <button
                  onClick={() => setGenerated(false)}
                  className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                >
                  <Wrench className="w-3 h-3" /> Adjust Parameters
                </button>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </main>
  );
}
