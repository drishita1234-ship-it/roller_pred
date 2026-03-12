"use client";

import { useRollers } from "@/contexts/RollersContext";
import { TemperatureTrendChart } from "@/components/graphs/TemperatureTrendChart";
import { VibrationTrendChart } from "@/components/graphs/VibrationTrendChart";
import { RULDegradationChart } from "@/components/graphs/RULDegradationChart";
import { HealthScoreChart } from "@/components/graphs/HealthScoreChart";
import { Loader2, BarChart3, Cpu, Wifi } from "lucide-react";

export default function GraphsPage() {
  const { rollers, isError } = useRollers();

  if (!rollers || rollers.length === 0) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin mr-3" />
        <p className="font-headline tracking-widest text-primary animate-pulse text-sm uppercase">Loading Analytics...</p>
      </div>
    );
  }

  return (
    <main className="container mx-auto p-4 md:p-6 space-y-6 pb-10">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="w-5 h-5 text-primary" />
            <h1 className="text-sm font-headline font-bold uppercase tracking-[0.3em] text-white">
              Advanced Analytics
            </h1>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-headline">
            Multi-roller time-series telemetry — live sensor stream
          </p>
        </div>

        <div className="flex items-center gap-4 text-[10px] font-headline uppercase tracking-widest text-muted-foreground bg-white/5 px-4 py-2 rounded-full border border-white/10">
          <span className="flex items-center gap-1.5">
            <Cpu className="w-3 h-3 text-primary" />
            {rollers.length} Rollers Active
          </span>
          <div className="w-[1px] h-3 bg-white/20" />
          <span className="flex items-center gap-1.5">
            <Wifi className={`w-3 h-3 ${isError ? "text-red-500" : "text-green-500"}`} />
            {isError ? "Disconnected" : "Live Stream"}
          </span>
        </div>
      </div>

      {/* Charts Grid — Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <TemperatureTrendChart rollers={rollers} />
        <VibrationTrendChart rollers={rollers} />
      </div>

      {/* Charts Grid — Row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <RULDegradationChart rollers={rollers} />
        <HealthScoreChart rollers={rollers} />
      </div>

      {/* Legend Footer */}
      <div className="glass-card border-white/5 p-4 flex flex-wrap items-center gap-6 justify-center">
        {rollers.map((roller, i) => {
          const colors = ["#ff6b6b", "#4dabf7", "#51cf66", "#ffd43b", "#845ef7"];
          return (
            <div key={roller.id} className="flex items-center gap-2 text-[11px] font-headline uppercase tracking-widest">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: colors[i] }} />
              <span className="text-muted-foreground">{roller.id}</span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                roller.status === 'critical' ? 'bg-red-500/20 text-red-400' :
                roller.status === 'warning' ? 'bg-yellow-500/20 text-yellow-400' :
                roller.status === 'propagated risk' ? 'bg-orange-500/20 text-orange-400' :
                'bg-green-500/20 text-green-400'
              }`}>
                {roller.status}
              </span>
            </div>
          );
        })}
      </div>
    </main>
  );
}
