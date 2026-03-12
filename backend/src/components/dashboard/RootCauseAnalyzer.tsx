"use client";

import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Roller } from "@/lib/mock-api";
import { X, Cpu, Thermometer, Activity, Settings, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  roller: Roller;
  onClose: () => void;
}

const CAUSE_COLORS = {
  temperature: "#f97316",
  vibration:   "#eab308",
  wear:        "#a855f7",
};

const FAILURE_LABELS: Record<string, { cause: string; recommendation: string }> = {
  temperature: {
    cause: "Overheating bearing failure",
    recommendation: "Schedule immediate cooling system inspection and bearing replacement.",
  },
  vibration: {
    cause: "Mechanical misalignment / imbalance",
    recommendation: "Realign roller assembly and check for loose mounting hardware.",
  },
  wear: {
    cause: "Progressive surface degradation",
    recommendation: "Replace worn bearing race and apply high-temperature grease.",
  },
};

function PieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#020617]/95 border border-white/10 p-3 rounded-lg backdrop-blur-md shadow-xl">
      <p className="text-[10px] font-headline uppercase tracking-widest mb-1" style={{ color: payload[0].payload.fill }}>
        {payload[0].name}
      </p>
      <p className="text-sm font-mono font-bold text-white">{Number(payload[0].value).toFixed(1)}%</p>
    </div>
  );
}

export function RootCauseAnalyzer({ roller, onClose }: Props) {
  const { tempImpact, vibImpact, wearImpact, dominant } = useMemo(() => {
    const latestTemp = roller.temperature[roller.temperature.length - 1];
    const latestVib  = roller.vibration[roller.vibration.length - 1];
    // Derive wear from RUL degradation (normalized 0–1)
    const wearProxy  = Math.max(0, Math.min(1, (500 - roller.remaining_life_predicted) / 500));

    const tempRaw = latestTemp / 520;
    const vibRaw  = latestVib;         // already 0–1
    const wearRaw = wearProxy;

    const total = tempRaw + vibRaw + wearRaw || 1;

    const tempPct = (tempRaw / total) * 100;
    const vibPct  = (vibRaw  / total) * 100;
    const wearPct = (wearRaw / total) * 100;

    const dominant = tempPct >= vibPct && tempPct >= wearPct ? "temperature"
      : vibPct >= wearPct ? "vibration" : "wear";

    return { tempImpact: tempPct, vibImpact: vibPct, wearImpact: wearPct, dominant };
  }, [roller]);

  const pieData = [
    { name: "Temperature", value: parseFloat(tempImpact.toFixed(1)), fill: CAUSE_COLORS.temperature },
    { name: "Vibration",   value: parseFloat(vibImpact.toFixed(1)),  fill: CAUSE_COLORS.vibration },
    { name: "Wear",        value: parseFloat(wearImpact.toFixed(1)), fill: CAUSE_COLORS.wear },
  ];

  const diagnosis = FAILURE_LABELS[dominant];

  const statusColor = roller.status === "critical" ? "text-red-400" :
    roller.status === "warning" ? "text-yellow-400" : "text-green-400";

  const bars = [
    { label: "Temperature Contribution", value: tempImpact, color: CAUSE_COLORS.temperature, icon: Thermometer },
    { label: "Vibration Contribution",   value: vibImpact,  color: CAUSE_COLORS.vibration,   icon: Activity },
    { label: "Wear Contribution",        value: wearImpact, color: CAUSE_COLORS.wear,         icon: Settings },
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 60 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 60 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed top-14 right-0 bottom-0 w-full sm:w-[420px] z-50 glass-card border-l border-white/10 bg-background/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-y-auto"
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/5 sticky top-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
              <Cpu className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-[9px] font-headline uppercase tracking-[0.3em] text-muted-foreground">Root Cause Analyzer</p>
              <h2 className="text-base font-headline font-bold text-white tracking-wider">{roller.id}</h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={cn("text-[10px] font-headline font-bold uppercase px-2 py-1 rounded border", statusColor,
              roller.status === "critical" ? "border-red-500/30 bg-red-500/10" :
              roller.status === "warning"  ? "border-yellow-500/30 bg-yellow-500/10" :
              "border-green-500/30 bg-green-500/10"
            )}>
              {roller.status}
            </span>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-6 flex-1">

          {/* Pie Chart */}
          <div>
            <p className="text-[10px] font-headline uppercase tracking-[0.25em] text-muted-foreground mb-3">
              Failure Contribution Analysis
            </p>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                    animationBegin={0}
                    animationDuration={700}
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip content={<PieTooltip />} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: "9px", fontFamily: "Rajdhani", textTransform: "uppercase", letterSpacing: "0.1em" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Contribution Bars */}
          <div className="space-y-3">
            {bars.map(({ label, value, color, icon: Icon }) => (
              <div key={label} className="space-y-1.5">
                <div className="flex justify-between items-center text-[10px] font-headline uppercase tracking-widest">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Icon className="w-3 h-3" style={{ color }} />
                    {label}
                  </span>
                  <span className="font-mono font-bold" style={{ color }}>{value.toFixed(1)}%</span>
                </div>
                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${value}%` }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}60` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Diagnosis Panel */}
          <div className={cn(
            "rounded-xl border p-4 space-y-3",
            dominant === "temperature" ? "bg-orange-500/10 border-orange-500/30" :
            dominant === "vibration"   ? "bg-yellow-500/10 border-yellow-500/30" :
            "bg-purple-500/10 border-purple-500/30"
          )}>
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: CAUSE_COLORS[dominant] }} />
              <div>
                <p className="text-[9px] font-headline uppercase tracking-[0.3em] text-muted-foreground mb-1">Most Probable Cause</p>
                <p className="text-sm font-headline font-bold text-white">{diagnosis.cause}</p>
              </div>
            </div>
            <div className="flex items-start gap-2 pt-2 border-t border-white/10">
              <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
              <div>
                <p className="text-[9px] font-headline uppercase tracking-[0.3em] text-muted-foreground mb-1">Recommended Action</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{diagnosis.recommendation}</p>
              </div>
            </div>
          </div>

          {/* Live Sensor Snapshot */}
          <div className="glass-card border-white/5 bg-black/20 p-4 space-y-2 rounded-xl">
            <p className="text-[9px] font-headline uppercase tracking-[0.3em] text-muted-foreground">Live Sensor Snapshot</p>
            {[
              { label: "Temperature", val: `${roller.temperature[roller.temperature.length - 1].toFixed(1)}°C`, icon: Thermometer, warn: roller.temperature[roller.temperature.length - 1] > 470 },
              { label: "Vibration",   val: `${roller.vibration[roller.vibration.length - 1].toFixed(3)} mm/s`, icon: Activity, warn: roller.vibration[roller.vibration.length - 1] > 0.35 },
              { label: "Speed",       val: `${roller.speed[roller.speed.length - 1].toFixed(0)} RPM`,           icon: Settings, warn: false },
              { label: "Live RUL",    val: `${roller.remaining_life_live.toFixed(1)}h`,                         icon: Cpu, warn: roller.remaining_life_live < 100 },
            ].map(({ label, val, icon: Icon, warn }) => (
              <div key={label} className="flex justify-between items-center text-[10px] font-mono">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Icon className="w-3 h-3" />
                  {label}
                </span>
                <span className={warn ? "text-red-400 font-bold" : "text-white"}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 top-14 z-40 bg-black/40 backdrop-blur-sm sm:hidden"
      />
    </AnimatePresence>
  );
}
