"use client";

import { useState, useCallback } from "react";
import { useRollers } from "@/contexts/RollersContext";
import { predictRollerHealth, SensorData, PredictionResponse } from "@/lib/api/predict";
import { Roller } from "@/lib/mock-api";
import { SnapshotLoader } from "@/components/dashboard/SnapshotLoader";
import { motion, AnimatePresence } from "framer-motion";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";
import {
  FlaskConical, Play, Loader2, AlertTriangle, CheckCircle2,
  Thermometer, Activity, Gauge, Clock
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────
interface SimInputs {
  speedMultiplier: number;   // RPM × multiplier (0.5 – 2.0)
  loadFactor: number;        // 0 – 1
  coolingEfficiency: number; // 0 – 100%
  maintenanceDelay: number;  // hours 0 – 72
}

interface SimResult {
  rollerId: string;
  predictedRUL: number;
  healthScore: number;
  status: string;
  simTemp: number;
  simVib: number;
  simWear: number;
}

const ROLLER_COLORS: Record<string, string> = {
  "RLR-001": "#ff6b6b",
  "RLR-002": "#4dabf7",
  "RLR-003": "#51cf66",
  "RLR-004": "#ffd43b",
  "RLR-005": "#845ef7",
};

// ─── Risk Indicator ──────────────────────────────────────────
function RiskBadge({ results }: { results: SimResult[] }) {
  const critCount = results.filter(r => r.status === "critical").length;
  const warnCount = results.filter(r => r.status === "warning").length;
  if (critCount >= 2) return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/20 border border-red-500/40 neon-glow-red">
      <AlertTriangle className="w-4 h-4 text-red-500" />
      <span className="text-xs font-headline uppercase tracking-widest text-red-400 font-bold">HIGH RISK — {critCount} Critical Rollers</span>
    </div>
  );
  if (warnCount + critCount >= 2) return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-500/20 border border-yellow-500/40">
      <AlertTriangle className="w-4 h-4 text-yellow-500" />
      <span className="text-xs font-headline uppercase tracking-widest text-yellow-400 font-bold">MEDIUM RISK — Monitor {warnCount + critCount} Rollers</span>
    </div>
  );
  return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/20 border border-green-500/40">
      <CheckCircle2 className="w-4 h-4 text-green-500" />
      <span className="text-xs font-headline uppercase tracking-widest text-green-400 font-bold">LOW RISK — System Stable</span>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#020617]/95 border border-white/10 p-3 rounded-lg backdrop-blur-md shadow-xl">
      <p className="text-[9px] text-muted-foreground font-mono mb-2">{label}</p>
      {payload.map((e: any) => (
        <div key={e.name} className="flex justify-between gap-4 mb-1">
          <span className="text-[10px] font-headline uppercase" style={{ color: e.color }}>{e.name}</span>
          <span className="text-xs font-mono font-bold text-white">{Number(e.value).toFixed(1)} h</span>
        </div>
      ))}
    </div>
  );
};

// ─── Slider Row ───────────────────────────────────────────────
function SliderRow({
  label, icon: Icon, value, min, max, step, display, onChange,
}: {
  label: string; icon: any; value: number; min: number; max: number;
  step: number; display: string; onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
        <span className="flex items-center gap-1.5"><Icon className="w-3 h-3" />{label}</span>
        <span className="text-white font-mono">{display}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(+e.target.value)}
        className="w-full accent-primary h-1 bg-white/10 rounded-full cursor-pointer"
      />
      <div className="flex justify-between text-[9px] font-mono text-muted-foreground/50">
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────
export default function SimulatorPage() {
  const { rollers } = useRollers();
  const { applySnapshotPredictions, snapshotActive } = useRollers();

  const [inputs, setInputs] = useState<SimInputs>({
    speedMultiplier: 1.0,
    loadFactor: 0.5,
    coolingEfficiency: 75,
    maintenanceDelay: 12,
  });
  const [results, setResults] = useState<SimResult[]>([]);
  const [loading, setLoading]   = useState(false);
  const [ran, setRan]           = useState(false);
  const [error, setError]       = useState<string | null>(null);

  // Build chart data: simulated RUL trend over time-steps
  const chartData = results.length > 0
    ? Array.from({ length: 8 }, (_, i) => {
        const pt: Record<string, any> = { time: `T+${i * 3}h` };
        results.forEach(r => {
          // Degradation rate increases with delay
          pt[r.rollerId] = Math.max(
            0,
            r.predictedRUL - (i * (inputs.maintenanceDelay / 10 + 0.5) * (r.status === "critical" ? 3 : 1))
          ).toFixed(1);
        });
        return pt;
      })
    : [];

  const runSimulation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const simResults = await Promise.all(
        rollers.map(async (r: Roller) => {
          const latestTemp = r.temperature[r.temperature.length - 1];
          const latestVib  = r.vibration[r.vibration.length - 1];
          const latestSpd  = r.speed[r.speed.length - 1];

          // Apply simulation parameters
          const simTemp = Math.min(515,
            latestTemp + inputs.loadFactor * 20 + (inputs.speedMultiplier - 1) * 15
              - ((inputs.coolingEfficiency / 100) * 10)
          );
          const simVib  = Math.min(0.95, latestVib + (inputs.speedMultiplier - 1) / 5);
          const simWear = Math.min(0.98,
            (500 - r.remaining_life_predicted) / 500 + (inputs.maintenanceDelay * 0.005)
          );
          const simLoad       = Math.min(0.9, inputs.loadFactor);
          const simThermal    = Math.max(0, Math.min(1, (simTemp - 420) / 100));
          const simVibSpike   = simVib > 0.7 ? 1 : 0;

          const sensorData: SensorData = {
            roller_id: r.id,
            temperature: parseFloat(simTemp.toFixed(2)),
            vibration:   parseFloat(simVib.toFixed(4)),
            rpm:         parseFloat((latestSpd * inputs.speedMultiplier).toFixed(2)),
            load:        parseFloat(simLoad.toFixed(4)),
            wear:        parseFloat(simWear.toFixed(4)),
            thermal_stress: parseFloat(simThermal.toFixed(4)),
            vibration_spike: simVibSpike,
          };

          const pred: PredictionResponse = await predictRollerHealth(sensorData);

          return {
            rollerId: r.id,
            predictedRUL: pred.remaining_life,
            healthScore: pred.health_score,
            status: pred.status,
            simTemp,
            simVib,
            simWear,
          } as SimResult;
        })
      );

      setResults(simResults);
      setRan(true);
    } catch (err) {
      setError("Backend API unavailable. Showing estimated projections based on sensor drift.");
      // Fallback: compute locally without API
      const fallback = rollers.map(r => {
        const latestTemp = r.temperature[r.temperature.length - 1];
        const latestVib  = r.vibration[r.vibration.length - 1];
        const simTemp = latestTemp + inputs.loadFactor * 20 + (inputs.speedMultiplier - 1) * 15;
        const simVib  = Math.min(0.95, latestVib + (inputs.speedMultiplier - 1) / 5);
        const simWear = Math.min(0.98, (500 - r.remaining_life_predicted) / 500 + inputs.maintenanceDelay * 0.005);
        const rul = Math.max(0, r.remaining_life_predicted * (1 - simWear * 0.3) * (inputs.coolingEfficiency / 100));
        const status = rul < 100 ? "critical" : rul < 300 ? "warning" : "healthy";
        return { rollerId: r.id, predictedRUL: rul, healthScore: Math.min(100, (rul / 500) * 100), status, simTemp, simVib, simWear };
      });
      setResults(fallback);
      setRan(true);
    } finally {
      setLoading(false);
    }
  }, [rollers, inputs]);

  const statusColor: Record<string, string> = {
    critical: "text-red-400 border-red-500/30 bg-red-500/10",
    warning:  "text-yellow-400 border-yellow-500/30 bg-yellow-500/10",
    healthy:  "text-green-400 border-green-500/30 bg-green-500/10",
    "propagated risk": "text-orange-400 border-orange-500/30 bg-orange-500/10",
  };

  return (
    <main className="container mx-auto p-4 md:p-6 pb-10 space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20">
          <FlaskConical className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="text-sm font-headline font-bold uppercase tracking-[0.3em] text-white">
            What-If Simulator
          </h1>
          <p className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
            Predict the impact of operational changes on roller health
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* ─── LEFT: Controls ─── */}
        <Card className="lg:col-span-2 glass-card border-white/5 bg-black/30">
          <CardHeader className="pb-3 border-b border-white/10">
            <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-purple-400">
              Simulation Parameters
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-6">

            <SliderRow
              label="Conveyor Speed" icon={Gauge}
              value={inputs.speedMultiplier} min={0.5} max={2.0} step={0.05}
              display={`${(inputs.speedMultiplier * 100).toFixed(0)}% RPM`}
              onChange={v => setInputs(p => ({ ...p, speedMultiplier: v }))}
            />
            <SliderRow
              label="Load Factor" icon={Activity}
              value={inputs.loadFactor} min={0} max={1} step={0.05}
              display={`${(inputs.loadFactor * 100).toFixed(0)}%`}
              onChange={v => setInputs(p => ({ ...p, loadFactor: v }))}
            />
            <SliderRow
              label="Cooling Efficiency" icon={Thermometer}
              value={inputs.coolingEfficiency} min={0} max={100} step={5}
              display={`${inputs.coolingEfficiency}%`}
              onChange={v => setInputs(p => ({ ...p, coolingEfficiency: v }))}
            />
            <SliderRow
              label="Maintenance Delay" icon={Clock}
              value={inputs.maintenanceDelay} min={0} max={72} step={2}
              display={`${inputs.maintenanceDelay}h`}
              onChange={v => setInputs(p => ({ ...p, maintenanceDelay: v }))}
            />

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={runSimulation}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-purple-600 text-white font-headline font-bold uppercase tracking-[0.2em] text-xs hover:bg-purple-500 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" />Running...</>
                : <><Play className="w-4 h-4" />Run Simulation</>}
            </motion.button>

            {error && (
              <p className="text-[10px] text-yellow-400 font-mono text-center leading-relaxed bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
                ⚠ {error}
              </p>
            )}

            {/* ── Snapshot Mode divider ── */}
            <div className="pt-3 border-t border-white/10">
              <SnapshotLoader
                onSnapshotLoaded={(rollers, ts) => applySnapshotPredictions(rollers, ts)}
                snapshotActive={snapshotActive}
              />
            </div>
          </CardContent>
        </Card>

        {/* ─── RIGHT: Results ─── */}
        <div className="lg:col-span-3 space-y-4">
          {!ran ? (
            <div className="h-full glass-card border-white/5 bg-black/20 rounded-xl flex flex-col items-center justify-center gap-4 min-h-[400px]">
              <div className="p-4 rounded-full bg-purple-500/10 border border-purple-500/20">
                <FlaskConical className="w-8 h-8 text-purple-400/50" />
              </div>
              <p className="text-xs font-headline uppercase tracking-widest text-muted-foreground text-center max-w-xs">
                Adjust operational parameters and click <span className="text-purple-400">Run Simulation</span> to predict outcomes
              </p>
            </div>
          ) : (
            <AnimatePresence>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

                {/* Risk badge */}
                <div className="flex justify-center">
                  <RiskBadge results={results} />
                </div>

                {/* Roller result cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {results.map((r, i) => (
                    <motion.div key={r.rollerId} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                      <Card className={cn("glass-card border transition-all", statusColor[r.status]?.split(" ").slice(1).join(" ") || "border-white/10")}>
                        <CardContent className="p-4 space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-headline font-bold text-white">{r.rollerId}</span>
                            <span className={cn("text-[9px] font-headline font-bold uppercase px-2 py-0.5 rounded border", statusColor[r.status])}>
                              {r.status}
                            </span>
                          </div>
                          <div className="space-y-1.5 text-[10px] font-mono">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Predicted RUL</span>
                              <span className={cn("font-bold", r.predictedRUL < 100 ? "text-red-400" : r.predictedRUL < 300 ? "text-yellow-400" : "text-green-400")}>
                                {r.predictedRUL.toFixed(1)}h
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Health Score</span>
                              <span className="text-white">{r.healthScore.toFixed(1)}%</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Sim Temp</span>
                              <span className="text-orange-300">{r.simTemp.toFixed(1)}°C</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Sim Vib</span>
                              <span className="text-yellow-300">{r.simVib.toFixed(3)} mm/s</span>
                            </div>
                          </div>
                          {/* Health bar */}
                          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${r.healthScore}%` }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              className={cn("h-full rounded-full", r.status === "critical" ? "bg-red-500" : r.status === "warning" ? "bg-yellow-500" : "bg-green-500")}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>

                {/* RUL projection chart */}
                <Card className="glass-card border-white/5 bg-black/40">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-purple-400">
                      Predicted RUL Degradation Timeline
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="h-[220px] p-0 pb-4 pr-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                          {results.map(r => (
                            <linearGradient key={r.rollerId} id={`simgrad-${r.rollerId}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor={ROLLER_COLORS[r.rollerId]} stopOpacity={0.2} />
                              <stop offset="95%" stopColor={ROLLER_COLORS[r.rollerId]} stopOpacity={0} />
                            </linearGradient>
                          ))}
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                        <XAxis dataKey="time" stroke="#ffffff40" fontSize={9} tickMargin={6} />
                        <YAxis stroke="#ffffff40" fontSize={9} width={38} unit="h" />
                        <Tooltip content={<CustomTooltip />} />
                        <Legend wrapperStyle={{ fontSize: "9px", fontFamily: "Rajdhani", textTransform: "uppercase", letterSpacing: "0.1em", paddingTop: "8px" }} />
                        {results.map(r => (
                          <Area
                            key={r.rollerId} type="monotone" dataKey={r.rollerId}
                            stroke={ROLLER_COLORS[r.rollerId]} fill={`url(#simgrad-${r.rollerId})`}
                            strokeWidth={2} dot={false} isAnimationActive animationDuration={600}
                          />
                        ))}
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </main>
  );
}
