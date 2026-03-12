"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GitFork, AlertTriangle, ArrowRight, Loader2, X, ChevronRight, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { predictCascade } from "@/lib/api/simulation";
import type { CascadeResponse, CascadeAffected } from "@/lib/api/simulation";
import { Roller } from "@/lib/mock-api";

// ── Constants ─────────────────────────────────────────────────────────────────

const ROLLER_IDS = ["RLR-001", "RLR-002", "RLR-003", "RLR-004", "RLR-005"];

const SEV_PALETTE = {
  HIGH:   { bg: "bg-red-500/20",    border: "border-red-500/60",    glow: "shadow-[0_0_20px_rgba(239,68,68,0.5)]",    text: "text-red-400",    ring: "#ef4444" },
  MEDIUM: { bg: "bg-amber-500/20",  border: "border-amber-500/60",  glow: "shadow-[0_0_16px_rgba(245,158,11,0.4)]",  text: "text-amber-400",  ring: "#f59e0b" },
  LOW:    { bg: "bg-green-500/10",  border: "border-green-500/40",  glow: "",                                          text: "text-green-400",  ring: "#22c55e" },
};

// ── Node colour helpers ───────────────────────────────────────────────────────

function nodeColour(id: string, result: CascadeResponse | null): string {
  if (!result) return "#334155";
  if (id === result.root_failure) return "#ef4444";
  const entry = result.affected.find((a) => a.roller === id);
  if (!entry) return "#1e293b";
  if (entry.risk_increase >= 0.18) return "#f97316";   // orange – high risk
  if (entry.risk_increase >= 0.09) return "#eab308";   // yellow – medium risk
  return "#3b82f6";                                      // blue – low risk
}

function nodeGlow(id: string, result: CascadeResponse | null): string {
  if (!result) return "";
  if (id === result.root_failure) return "drop-shadow(0 0 8px #ef4444)";
  const entry = result.affected.find((a) => a.roller === id);
  if (!entry) return "";
  if (entry.risk_increase >= 0.18) return "drop-shadow(0 0 6px #f97316)";
  if (entry.risk_increase >= 0.09) return "drop-shadow(0 0 4px #eab308)";
  return "drop-shadow(0 0 4px #3b82f6)";
}

function nodeBorderClass(id: string, result: CascadeResponse | null): string {
  if (!result) return "border-white/10";
  if (id === result.root_failure) return "border-red-500/80";
  const entry = result.affected.find((a) => a.roller === id);
  if (!entry) return "border-white/10";
  if (entry.risk_increase >= 0.18) return "border-orange-500/70";
  if (entry.risk_increase >= 0.09) return "border-yellow-500/60";
  return "border-blue-500/50";
}

function riskLabel(id: string, result: CascadeResponse | null): string | null {
  if (!result || id === result.root_failure) return null;
  const entry = result.affected.find((a) => a.roller === id);
  if (!entry) return null;
  return `+${(entry.risk_increase * 100).toFixed(0)}%`;
}

// ── Arrow component ───────────────────────────────────────────────────────────

function CascadeArrow({
  fromIdx,
  toIdx,
  result,
  totalNodes,
}: {
  fromIdx: number;
  toIdx: number;
  result: CascadeResponse | null;
  totalNodes: number;
}) {
  const segW = 100 / (totalNodes - 1);
  const x1 = fromIdx * segW + "%";
  const x2 = toIdx * segW + "%";
  const y = "50%";

  // Is this connection part of the active cascade?
  const fromId = ROLLER_IDS[fromIdx];
  const toId   = ROLLER_IDS[toIdx];
  let active = false;
  let riskColour = "#475569";

  if (result) {
    const rootIdx = ROLLER_IDS.indexOf(result.root_failure);
    const fromAffected = result.affected.find((a) => a.roller === fromId);
    const toAffected   = result.affected.find((a) => a.roller === toId);

    if (
      fromId === result.root_failure ||
      toId   === result.root_failure ||
      fromAffected || toAffected
    ) {
      active = true;
      const ri = Math.max(
        fromAffected?.risk_increase ?? 0,
        toAffected?.risk_increase   ?? 0,
        fromId === result.root_failure ? 0.25 : 0,
        toId   === result.root_failure ? 0.25 : 0
      );
      riskColour = ri >= 0.18 ? "#f97316" : ri >= 0.09 ? "#eab308" : "#3b82f6";
    }
  }

  return (
    <line
      x1={x1} y1={y}
      x2={x2} y2={y}
      stroke={active ? riskColour : "#334155"}
      strokeWidth={active ? 2.5 : 1.5}
      strokeDasharray={active ? undefined : "4 4"}
      opacity={active ? 1 : 0.4}
      className={active ? "animate-pulse" : ""}
    />
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  rollers: Roller[];
  onClose?: () => void;
}

export function CascadeView({ rollers, onClose }: Props) {
  const [selectedRoot, setSelectedRoot] = useState<string | null>(null);
  const [result, setResult]             = useState<CascadeResponse | null>(null);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState<string | null>(null);

  const runCascade = useCallback(async (rollerId: string) => {
    setSelectedRoot(rollerId);
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await predictCascade(rollerId);
      setResult(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const sevPalette = result ? SEV_PALETTE[result.cascade_severity] : null;

  // Find a critical or warning roller for the auto-select badge
  const suggestedRoot = rollers.find(
    (r) => r.status === "critical" || r.status === "propagated risk"
  ) ?? rollers.find((r) => r.status === "warning");

  const SVG_W = 600;
  const SVG_H = 120;
  const nodeR  = 26;
  const nodeXs = ROLLER_IDS.map((_, i) => 60 + i * (SVG_W - 120) / (ROLLER_IDS.length - 1));
  const nodeY  = SVG_H / 2;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      className="bg-[#020617]/95 border border-white/10 rounded-2xl overflow-hidden backdrop-blur-md"
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-orange-500/20 border border-orange-500/30 flex items-center justify-center">
            <GitFork className="w-4 h-4 text-orange-400" />
          </div>
          <div>
            <p className="text-xs font-headline font-bold uppercase tracking-[0.2em] text-white">
              Cascade Failure Predictor
            </p>
            <p className="text-[9px] text-muted-foreground uppercase tracking-widest">
              Select a roller to model failure propagation
            </p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-muted-foreground hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-5 space-y-5">
        {/* ── Roller selector buttons ── */}
        <div className="flex gap-2 flex-wrap">
          {ROLLER_IDS.map((id) => {
            const roller = rollers.find((r) => r.id === id);
            const isRoot = selectedRoot === id;
            const statusC =
              roller?.status === "critical"       ? "border-red-500/50 text-red-400    bg-red-500/10"
            : roller?.status === "warning"        ? "border-yellow-500/50 text-yellow-400 bg-yellow-500/10"
            : roller?.status === "propagated risk"? "border-orange-500/50 text-orange-400 bg-orange-500/10"
            :                                       "border-white/10 text-muted-foreground bg-white/5";
            return (
              <button
                key={id}
                id={`cascade-btn-${id}`}
                onClick={() => runCascade(id)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-headline uppercase tracking-widest transition-all",
                  isRoot
                    ? "bg-orange-500/30 border-orange-500 text-orange-300 shadow-[0_0_12px_rgba(249,115,22,0.4)]"
                    : statusC,
                  "hover:brightness-110"
                )}
              >
                {id}
                {(roller?.status === "critical" || roller?.status === "propagated risk") && (
                  <Zap className="w-3 h-3" />
                )}
              </button>
            );
          })}

          {suggestedRoot && !selectedRoot && (
            <button
              onClick={() => runCascade(suggestedRoot.id)}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/40 text-primary text-[10px] font-headline uppercase tracking-widest hover:bg-primary/10 transition-colors"
            >
              <ArrowRight className="w-3 h-3" />
              Analyse {suggestedRoot.id}
            </button>
          )}
        </div>

        {/* ── SVG Graph ── */}
        <div className="relative bg-black/40 border border-white/5 rounded-xl overflow-hidden p-2">
          <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} width="100%" height="100%">
            <defs>
              <marker id="arrowhead" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <polygon points="0 0, 7 3.5, 0 7" fill="#475569" />
              </marker>
              {ROLLER_IDS.map((id, i) => (
                <radialGradient key={id} id={`ng-${id}`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%"  stopColor={nodeColour(id, result)} stopOpacity="0.9" />
                  <stop offset="100%" stopColor={nodeColour(id, result)} stopOpacity="0.3" />
                </radialGradient>
              ))}
            </defs>

            {/* Connection lines */}
            {ROLLER_IDS.slice(0, -1).map((_, i) => (
              <CascadeArrow
                key={i}
                fromIdx={i}
                toIdx={i + 1}
                result={result}
                totalNodes={ROLLER_IDS.length}
              />
            ))}

            {/* Nodes */}
            {ROLLER_IDS.map((id, i) => {
              const isRoot      = result?.root_failure === id;
              const affectedEnt = result?.affected.find((a) => a.roller === id);
              const isSelected  = selectedRoot === id;
              const x           = nodeXs[i];

              return (
                <g key={id} style={{ cursor: "pointer" }} onClick={() => runCascade(id)}>
                  {/* Pulse ring for root failure */}
                  {isRoot && (
                    <motion.circle
                      cx={x} cy={nodeY} r={nodeR + 8}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth={1.5}
                      opacity={0.4}
                      animate={{ r: [nodeR + 6, nodeR + 16], opacity: [0.5, 0] }}
                      transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
                    />
                  )}

                  {/* Main node circle */}
                  <motion.circle
                    cx={x} cy={nodeY} r={nodeR}
                    fill={`url(#ng-${id})`}
                    stroke={nodeColour(id, result)}
                    strokeWidth={isRoot ? 2.5 : isSelected ? 2 : 1.5}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    whileHover={{ scale: 1.08 }}
                    style={{ filter: nodeGlow(id, result) }}
                  />

                  {/* Roller ID label */}
                  <text
                    x={x} y={nodeY - 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="white"
                    fontSize="8"
                    fontFamily="Rajdhani, sans-serif"
                    fontWeight="700"
                    letterSpacing="1"
                  >
                    {id}
                  </text>

                  {/* Risk increase label */}
                  {affectedEnt && (
                    <text
                      x={x} y={nodeY + 12}
                      textAnchor="middle"
                      fill={affectedEnt.risk_increase >= 0.18 ? "#f97316" : "#eab308"}
                      fontSize="8"
                      fontFamily="monospace"
                      fontWeight="600"
                    >
                      +{(affectedEnt.risk_increase * 100).toFixed(0)}% risk
                    </text>
                  )}

                  {/* Root label */}
                  {isRoot && (
                    <text
                      x={x} y={nodeY + 12}
                      textAnchor="middle"
                      fill="#ef4444"
                      fontSize="7.5"
                      fontFamily="Rajdhani, sans-serif"
                      fontWeight="700"
                      letterSpacing="0.5"
                    >
                      ROOT FAILURE
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Loading overlay */}
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-xl">
              <div className="flex items-center gap-2 text-orange-400 text-xs font-headline uppercase tracking-widest">
                <Loader2 className="w-4 h-4 animate-spin" />
                Computing cascade...
              </div>
            </div>
          )}
        </div>

        {/* ── Result Panel ── */}
        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-xs text-red-400 font-mono"
            >
              {error}
            </motion.div>
          )}

          {result && !loading && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              {/* Severity badge */}
              <div
                className={cn(
                  "flex items-center justify-between px-4 py-2.5 rounded-xl border",
                  sevPalette?.bg,
                  sevPalette?.border,
                  sevPalette?.glow
                )}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className={cn("w-4 h-4", sevPalette?.text)} />
                  <span className={cn("text-xs font-headline uppercase tracking-[0.2em] font-bold", sevPalette?.text)}>
                    {result.cascade_severity} CASCADE RISK
                  </span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">
                  Root: <span className="text-white font-bold">{result.root_failure}</span>
                </span>
              </div>

              {/* Affected roller cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.affected.map((a: CascadeAffected, i) => {
                  const riskPct = (a.risk_increase * 100).toFixed(0);
                  const barColor = a.risk_increase >= 0.18
                    ? "bg-orange-500"
                    : a.risk_increase >= 0.09 ? "bg-yellow-500" : "bg-blue-500";
                  const textColor = a.risk_increase >= 0.18
                    ? "text-orange-400"
                    : a.risk_increase >= 0.09 ? "text-yellow-400" : "text-blue-400";

                  return (
                    <motion.div
                      key={a.roller}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="flex items-center gap-3 bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3"
                    >
                      <ChevronRight className={cn("w-3 h-3 shrink-0", textColor)} />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className="font-mono text-sm text-white font-bold">{a.roller}</span>
                          <div className="flex items-center gap-1.5">
                            <span className={cn("text-[10px] font-headline uppercase tracking-widest", textColor)}>
                              {a.direction}
                            </span>
                            <span className={cn("text-sm font-mono font-bold", textColor)}>
                              +{riskPct}%
                            </span>
                          </div>
                        </div>
                        {/* Risk bar */}
                        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, a.risk_increase * 500)}%` }}
                            transition={{ duration: 0.5, delay: i * 0.06 }}
                            className={cn("h-full rounded-full", barColor)}
                          />
                        </div>
                        <p className="text-[9px] text-muted-foreground font-mono">
                          distance {a.distance} hop{a.distance > 1 ? "s" : ""} from root
                        </p>
                      </div>
                    </motion.div>
                  );
                })}

                {result.affected.length === 0 && (
                  <div className="col-span-2 text-center py-6 text-xs text-muted-foreground font-headline uppercase tracking-widest">
                    No adjacent rollers affected
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {!selectedRoot && !loading && (
            <motion.p
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center text-[10px] text-muted-foreground font-headline uppercase tracking-widest py-4"
            >
              Select a root roller above to model cascading failure propagation
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
