"use client";

import { useState, useMemo } from "react";
import { useRollers } from "@/contexts/RollersContext";
import { Alert } from "@/lib/mock-api";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, AlertTriangle, Info, Bell, Filter, Search } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type SeverityFilter = "all" | "critical" | "warning" | "info";

const SEVERITY_ICON: Record<string, React.ReactNode> = {
  critical: <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />,
  warning:  <AlertTriangle className="w-4 h-4 text-yellow-500 shrink-0" />,
  info:     <Info className="w-4 h-4 text-primary shrink-0" />,
};

const SEVERITY_BADGE: Record<string, string> = {
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
  warning:  "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  info:     "bg-primary/20 text-primary border-primary/30",
};

const ROW_BG: Record<string, string> = {
  critical: "border-red-500/30 bg-red-500/5 hover:bg-red-500/10",
  warning:  "border-yellow-500/20 bg-yellow-500/5 hover:bg-yellow-500/10",
  info:     "border-white/10 bg-white/5 hover:bg-white/10",
};

function formatTs(ts: string): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return ts;
  }
}

export default function AlertsPage() {
  const { alerts, rollers } = useRollers();
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [rollerFilter, setRollerFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const rollerIds = useMemo(() => ["all", ...rollers.map(r => r.id)], [rollers]);

  const filtered = useMemo<Alert[]>(() => {
    return alerts.filter(a => {
      const matchSev = severityFilter === "all" || a.severity === severityFilter;
      const matchRoller = rollerFilter === "all" || a.rollerId === rollerFilter;
      const matchSearch = !search || a.message.toLowerCase().includes(search.toLowerCase()) || a.rollerId.toLowerCase().includes(search.toLowerCase());
      return matchSev && matchRoller && matchSearch;
    });
  }, [alerts, severityFilter, rollerFilter, search]);

  const criticalCount = alerts.filter(a => a.severity === "critical").length;
  const warningCount = alerts.filter(a => a.severity === "warning").length;

  return (
    <main className="container mx-auto p-4 md:p-6 space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Bell className="w-5 h-5 text-yellow-500" />
            <h1 className="text-sm font-headline font-bold uppercase tracking-[0.3em] text-white">
              Neural Alert Feed
            </h1>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-headline">
            Centralized anomaly &amp; failure alert log
          </p>
        </div>
        <div className="flex items-center gap-3">
          {criticalCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/20 border border-red-500/30 text-[10px] font-headline font-bold uppercase text-red-400">
              <AlertCircle className="w-3 h-3" />
              {criticalCount} Critical
            </div>
          )}
          {warningCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-yellow-500/20 border border-yellow-500/30 text-[10px] font-headline font-bold uppercase text-yellow-400">
              <AlertTriangle className="w-3 h-3" />
              {warningCount} Warning
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card border-white/5 p-4 flex flex-col md:flex-row gap-4 items-start md:items-center">
        <div className="flex items-center gap-2 text-xs font-headline uppercase tracking-widest text-muted-foreground shrink-0">
          <Filter className="w-3.5 h-3.5" />
          Filters:
        </div>

        {/* Severity Filter */}
        <div className="flex flex-wrap gap-2">
          {(["all", "critical", "warning", "info"] as SeverityFilter[]).map(sev => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={cn(
                "px-3 py-1 rounded-full text-[10px] font-headline uppercase tracking-widest border transition-all",
                severityFilter === sev
                  ? sev === "critical" ? "bg-red-500/20 border-red-500/50 text-red-400"
                  : sev === "warning" ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-400"
                  : sev === "info" ? "bg-primary/20 border-primary/50 text-primary"
                  : "bg-white/10 border-white/20 text-white"
                  : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-white"
              )}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="h-4 w-[1px] bg-white/10 hidden md:block" />

        {/* Roller Filter */}
        <div className="flex flex-wrap gap-2">
          {rollerIds.map(id => (
            <button
              key={id}
              onClick={() => setRollerFilter(id)}
              className={cn(
                "px-3 py-1 rounded-full text-[10px] font-headline uppercase tracking-widest border transition-all",
                rollerFilter === id
                  ? "bg-primary/20 border-primary/50 text-primary"
                  : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-white"
              )}
            >
              {id}
            </button>
          ))}
        </div>

        <div className="h-4 w-[1px] bg-white/10 hidden md:block" />

        {/* Search */}
        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 flex-1 min-w-[160px]">
          <Search className="w-3 h-3 text-muted-foreground shrink-0" />
          <input
            type="text"
            placeholder="Search alerts..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="bg-transparent text-[11px] text-white placeholder:text-muted-foreground/50 outline-none w-full font-mono"
          />
        </div>
      </div>

      {/* Summary Stats */}
      <div className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
        Showing <span className="text-white font-bold">{filtered.length}</span> of <span className="text-white">{alerts.length}</span> alerts
      </div>

      {/* Alerts Table */}
      <div className="glass-card border-white/5 overflow-hidden">
        {/* Table Header */}
        <div className="grid grid-cols-[120px_90px_90px_1fr] gap-4 px-5 py-3 border-b border-white/10 bg-white/5 text-[10px] font-headline uppercase tracking-[0.2em] text-muted-foreground">
          <span>Timestamp</span>
          <span>Roller</span>
          <span>Severity</span>
          <span>Message</span>
        </div>

        <ScrollArea className="h-[520px]">
          <div className="divide-y divide-white/5">
            <AnimatePresence initial={false}>
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
                  <Bell className="w-6 h-6 opacity-30" />
                  <p className="text-xs font-headline uppercase tracking-widest">No alerts match filters</p>
                </div>
              ) : (
                filtered.map((alert) => (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    className={cn(
                      "grid grid-cols-[120px_90px_90px_1fr] gap-4 px-5 py-3.5 border-l-2 transition-colors",
                      ROW_BG[alert.severity]
                    )}
                  >
                    {/* Timestamp */}
                    <div className="flex items-center">
                      <span className="text-[10px] font-mono text-muted-foreground">{formatTs(alert.timestamp)}</span>
                    </div>

                    {/* Roller */}
                    <div className="flex items-center">
                      <span className="text-[10px] font-headline font-bold uppercase text-white/80">{alert.rollerId}</span>
                    </div>

                    {/* Severity Badge */}
                    <div className="flex items-center gap-1.5">
                      {SEVERITY_ICON[alert.severity]}
                      <span className={cn("text-[9px] font-headline font-bold uppercase px-1.5 py-0.5 rounded border", SEVERITY_BADGE[alert.severity])}>
                        {alert.severity}
                      </span>
                    </div>

                    {/* Message */}
                    <div className="flex items-center min-w-0">
                      <p className="text-xs text-muted-foreground leading-tight truncate">{alert.message}</p>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </ScrollArea>
      </div>
    </main>
  );
}
