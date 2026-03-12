"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  Blocks,
  RefreshCw,
  AlertTriangle,
  Activity,
  Hash,
  Clock,
  CheckCircle2,
  WifiOff,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface BlockchainEvent {
  roller_id: string;
  event_type: string;
  predicted_rul: number;
  timestamp: number;
  tx_hash?: string | null;
}

interface ApiResponse {
  status: string;
  blockchain_connected: boolean;
  total: number;
  events: BlockchainEvent[];
  error?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const EVENT_COLORS: Record<string, string> = {
  CRITICAL_WARNING:  "text-red-400 bg-red-500/10 border-red-500/30",
  ANOMALY_DETECTED:  "text-amber-400 bg-amber-500/10 border-amber-500/30",
  ANOMALY_CRITICAL:  "text-rose-400 bg-rose-500/10 border-rose-500/30",
};

const EVENT_ICONS: Record<string, React.FC<{ className?: string }>> = {
  CRITICAL_WARNING: ({ className }) => <AlertTriangle className={className} />,
  ANOMALY_DETECTED: ({ className }) => <Activity className={className} />,
  ANOMALY_CRITICAL: ({ className }) => <Zap className={className} />,
};

function formatTs(ts: number): string {
  return new Date(ts * 1000).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function truncateTx(hash: string | null | undefined): string {
  if (!hash) return "—";
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

function RULBar({ rul }: { rul: number }) {
  const pct = Math.min(100, (rul / 500) * 100);
  const color = rul < 50 ? "bg-red-500" : rul < 150 ? "bg-amber-500" : "bg-green-500";
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-sm text-white">{rul}h</span>
      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden w-16">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className={cn("h-full rounded-full", color)}
        />
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function BlockchainPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

  const fetchEvents = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/blockchain/events`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: ApiResponse = await res.json();
        // Newest first
        json.events = [...json.events].reverse();
        setData(json);
        setLastRefresh(new Date());
      } catch (err) {
        console.error("Failed to fetch blockchain events:", err);
        setData({
          status: "error",
          blockchain_connected: false,
          total: 0,
          events: [],
          error: String(err),
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [API_BASE]
  );

  // Initial load + auto-refresh every 15 s
  useEffect(() => {
    fetchEvents();
    const id = setInterval(() => fetchEvents(), 15_000);
    return () => clearInterval(id);
  }, [fetchEvents]);

  const isConnected = data?.blockchain_connected ?? false;

  return (
    <main className="flex-1 container mx-auto p-4 md:p-6 space-y-6 pb-20">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-500/40 flex items-center justify-center neon-glow-blue">
            <Blocks className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <h1 className="font-headline text-lg font-bold uppercase tracking-[0.25em] text-white">
              Blockchain Event Ledger
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">
              Immutable on-chain maintenance history · Ethereum / Hardhat
            </p>
          </div>
        </div>

        {/* Status + Refresh */}
        <div className="flex items-center gap-3">
          {/* Connection pill */}
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-headline uppercase tracking-widest",
              isConnected
                ? "bg-green-500/10 border-green-500/30 text-green-400"
                : "bg-red-500/10 border-red-500/30 text-red-400"
            )}
          >
            {isConnected ? (
              <motion.div
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-2 h-2 rounded-full bg-green-500"
              />
            ) : (
              <WifiOff className="w-3 h-3" />
            )}
            {isConnected ? "Node Connected" : "Node Offline"}
          </div>

          {/* Refresh button */}
          <button
            id="blockchain-refresh-btn"
            onClick={() => fetchEvents(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-violet-500/10 border border-violet-500/30 text-violet-400 text-[10px] font-headline uppercase tracking-widest hover:bg-violet-500/20 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn("w-3 h-3", refreshing && "animate-spin")} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Stats Bar ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Total Events",
            value: data?.total ?? 0,
            icon: Blocks,
            color: "text-violet-400",
          },
          {
            label: "Critical Warnings",
            value: data?.events.filter((e) => e.event_type === "CRITICAL_WARNING").length ?? 0,
            icon: AlertTriangle,
            color: "text-red-400",
          },
          {
            label: "Anomalies",
            value:
              (data?.events.filter((e) => e.event_type === "ANOMALY_DETECTED").length ?? 0) +
              (data?.events.filter((e) => e.event_type === "ANOMALY_CRITICAL").length ?? 0),
            icon: Activity,
            color: "text-amber-400",
          },
          {
            label: "Avg RUL",
            value:
              data && data.events.length > 0
                ? `${Math.round(
                    data.events.reduce((s, e) => s + e.predicted_rul, 0) / data.events.length
                  )}h`
                : "—",
            icon: Clock,
            color: "text-cyan-400",
          },
        ].map(({ label, value, icon: Icon, color }) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/[0.03] border border-white/10 rounded-xl p-4 flex items-center gap-3"
          >
            <div className={cn("w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center", color)}>
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{label}</p>
              <p className={cn("text-xl font-headline font-bold", color)}>{value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Blockchain node offline notice ── */}
      {!isConnected && !loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3"
        >
          <WifiOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-300">
            <span className="font-bold font-headline uppercase tracking-widest block mb-1">
              Blockchain Node Offline
            </span>
            The local Hardhat node is not reachable. To enable on-chain logging:
            <ol className="mt-2 ml-4 list-decimal space-y-1 text-amber-200/80 text-xs">
              <li>
                <code className="font-mono bg-black/30 px-1 rounded">cd blockchain &amp;&amp; npm install</code>
              </li>
              <li>
                <code className="font-mono bg-black/30 px-1 rounded">npm run node</code> (keep this terminal open)
              </li>
              <li>
                <code className="font-mono bg-black/30 px-1 rounded">npm run deploy:local</code> (in a second terminal)
              </li>
            </ol>
          </div>
        </motion.div>
      )}

      {/* ── Event Table ── */}
      <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-12 gap-2 px-6 py-3 border-b border-white/10 bg-white/[0.02]">
          {[
            { label: "Roller ID",    cols: "col-span-2" },
            { label: "Event Type",   cols: "col-span-3" },
            { label: "Predicted RUL",cols: "col-span-2" },
            { label: "Timestamp",    cols: "col-span-3" },
            { label: "Tx Hash",      cols: "col-span-2" },
          ].map(({ label, cols }) => (
            <span
              key={label}
              className={cn(
                "text-[9px] font-headline uppercase tracking-[0.2em] text-muted-foreground",
                cols
              )}
            >
              {label}
            </span>
          ))}
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="divide-y divide-white/5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 px-6 py-4 animate-pulse">
                {[2, 3, 2, 3, 2].map((cols, j) => (
                  <div
                    key={j}
                    className={cn(`col-span-${cols}`, "h-4 bg-white/10 rounded")}
                  />
                ))}
              </div>
            ))}
          </div>
        )}

        {/* No events */}
        {!loading && (!data?.events || data.events.length === 0) && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <ShieldCheck className="w-12 h-12 text-green-500/50" />
            <p className="font-headline uppercase tracking-widest text-sm">No Critical Events Logged</p>
            <p className="text-xs">Events are recorded when anomalies are detected or RUL &lt; 50h</p>
          </div>
        )}

        {/* Event rows */}
        {!loading && data?.events && data.events.length > 0 && (
          <AnimatePresence>
            <div className="divide-y divide-white/5">
              {data.events.map((evt, idx) => {
                const colorClass = EVENT_COLORS[evt.event_type] ?? "text-gray-400 bg-gray-500/10 border-gray-500/30";
                const EventIcon = EVENT_ICONS[evt.event_type] ?? Activity;
                return (
                  <motion.div
                    key={`${evt.roller_id}-${evt.timestamp}-${idx}`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="grid grid-cols-12 gap-2 px-6 py-4 items-center hover:bg-white/[0.02] transition-colors group"
                  >
                    {/* Roller ID */}
                    <div className="col-span-2">
                      <span className="font-mono text-sm text-cyan-400 font-bold">
                        {evt.roller_id}
                      </span>
                    </div>

                    {/* Event Type badge */}
                    <div className="col-span-3 flex items-center gap-2">
                      <span
                        className={cn(
                          "flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-headline uppercase tracking-[0.1em] font-semibold",
                          colorClass
                        )}
                      >
                        <EventIcon className="w-3 h-3" />
                        {evt.event_type.replace(/_/g, " ")}
                      </span>
                    </div>

                    {/* Predicted RUL */}
                    <div className="col-span-2">
                      <RULBar rul={evt.predicted_rul} />
                    </div>

                    {/* Timestamp */}
                    <div className="col-span-3">
                      <span className="text-xs text-muted-foreground font-mono">
                        <Clock className="w-3 h-3 inline mr-1 opacity-60" />
                        {formatTs(evt.timestamp)}
                      </span>
                    </div>

                    {/* Tx Hash + Verified badge */}
                    <div className="col-span-2 flex flex-col gap-1">
                      {evt.tx_hash ? (
                        <>
                          <span
                            className="font-mono text-[10px] text-violet-400/80 flex items-center gap-1"
                            title={evt.tx_hash}
                          >
                            <Hash className="w-3 h-3 shrink-0" />
                            {truncateTx(evt.tx_hash)}
                          </span>
                          <span className="flex items-center gap-1 text-[9px] font-headline uppercase tracking-widest text-green-400">
                            <CheckCircle2 className="w-3 h-3" />
                            Blockchain Verified
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] text-muted-foreground font-mono">—</span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </AnimatePresence>
        )}
      </div>

      {/* ── Footer info ── */}
      {lastRefresh && (
        <p className="text-center text-[9px] text-muted-foreground uppercase tracking-widest">
          Last synced: {lastRefresh.toLocaleTimeString()} · Auto-refreshes every 15 s
        </p>
      )}

      {/* ── Architecture note ── */}
      <div className="bg-violet-500/5 border border-violet-500/20 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-violet-400">
          <ShieldCheck className="w-4 h-4" />
          <span className="font-headline text-xs uppercase tracking-[0.2em] font-semibold">
            Why Blockchain?
          </span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Traditional databases can be altered, overwritten, or selectively deleted — leaving
          maintenance logs open to tampering. By recording every critical event as an
          on-chain transaction, the{" "}
          <span className="text-white font-semibold">MaintenanceLedger</span> contract
          creates an <span className="text-white font-semibold">immutable audit trail</span>:
          once written, no party can change or erase the record. Every entry carries a
          cryptographic transaction hash that can be independently verified, making the
          history trustworthy for safety inspections, warranty claims, and regulatory audits.
        </p>
        <div className="flex flex-wrap gap-2 text-[9px] font-headline uppercase tracking-widest">
          {[
            "Sensor Data",
            "→",
            "ML Prediction",
            "→",
            "FastAPI Backend",
            "→",
            "Blockchain Ledger",
            "→",
            "This Dashboard",
          ].map((item, i) => (
            <span
              key={i}
              className={
                item === "→"
                  ? "text-muted-foreground"
                  : "text-violet-300 bg-violet-500/10 border border-violet-500/20 px-2 py-0.5 rounded"
              }
            >
              {item}
            </span>
          ))}
        </div>
      </div>
    </main>
  );
}
