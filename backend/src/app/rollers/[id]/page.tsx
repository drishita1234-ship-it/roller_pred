"use client";

import { useRollers } from "@/contexts/RollersContext";
import { HealthCharts } from "@/components/dashboard/HealthCharts";
import { RULPanel } from "@/components/dashboard/RULPanel";
import { AlertFeed } from "@/components/dashboard/AlertFeed";
import { Loader2, Thermometer, Activity, Cpu, Gauge, Settings, AlertTriangle, ChevronLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { motion } from "framer-motion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "@/lib/utils";

interface MetricTileProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  color?: string;
}

function MetricTile({ label, value, icon, color = "text-primary" }: MetricTileProps) {
  return (
    <Card className="glass-card border-white/5 bg-black/30">
      <CardContent className="p-4 flex items-center gap-4">
        <div className={cn("p-2 rounded-lg bg-white/5", color)}>{icon}</div>
        <div>
          <p className="text-[10px] font-headline uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
          <p className={cn("text-lg font-mono font-bold", color)}>{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function RollerDetailPage({ params }: { params: { id: string } }) {
  const { rollers, alerts } = useRollers();
  const rollerId = params.id;

  if (!rollers || rollers.length === 0) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin mr-3" />
        <p className="font-headline tracking-widest text-primary animate-pulse text-sm uppercase">Loading Roller Data...</p>
      </div>
    );
  }

  const roller = rollers.find((r) => r.id === rollerId);
  if (!roller) notFound();

  const rollerAlerts = alerts.filter((a) => a.rollerId === rollerId);

  const statusColors: Record<string, string> = {
    healthy: "text-green-400",
    warning: "text-yellow-400",
    critical: "text-red-400",
    "propagated risk": "text-orange-400",
  };

  const latestTemp = roller.temperature[roller.temperature.length - 1];
  const latestVib = roller.vibration[roller.vibration.length - 1];
  const latestSpeed = roller.speed[roller.speed.length - 1];
  // Estimate wear from trend (not directly exposed in Roller type)
  const estimatedWear = ((500 - roller.remaining_life_predicted) / 500).toFixed(3);

  return (
    <main className="container mx-auto p-4 md:p-6 space-y-6 pb-10">
      {/* Back + Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-1 text-xs font-headline uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Dashboard
        </Link>
        <div className="h-4 w-[1px] bg-white/20" />
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ opacity: roller.status === "critical" ? [1, 0.3, 1] : 1 }}
            transition={{ duration: 1, repeat: roller.status === "critical" ? Infinity : 0 }}
            className={cn("w-3 h-3 rounded-full", {
              "bg-green-500 neon-glow-green": roller.status === "healthy",
              "bg-yellow-500 neon-glow-yellow": roller.status === "warning",
              "bg-red-500 neon-glow-red": roller.status === "critical",
              "bg-orange-500": roller.status === "propagated risk",
            })}
          />
          <div>
            <h1 className="text-lg font-headline font-bold tracking-[0.2em] text-white">{roller.id}</h1>
            <p className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">{roller.name}</p>
          </div>
          <span className={cn("ml-2 px-3 py-1 rounded text-[10px] font-headline font-bold uppercase tracking-widest bg-white/5 border border-white/10", statusColors[roller.status])}>
            {roller.status}
          </span>
        </div>
      </div>

      {/* Sensor Metrics Grid */}
      <div>
        <h2 className="text-xs font-headline uppercase tracking-[0.25em] text-muted-foreground mb-3">Live Sensor Metrics</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricTile
            label="Temperature"
            value={`${latestTemp.toFixed(1)}°C`}
            icon={<Thermometer className="w-4 h-4" />}
            color={latestTemp > 480 ? "text-red-400" : latestTemp > 460 ? "text-orange-400" : "text-orange-300"}
          />
          <MetricTile
            label="Vibration"
            value={`${latestVib.toFixed(3)} mm/s`}
            icon={<Activity className="w-4 h-4" />}
            color={latestVib > 0.6 ? "text-red-400" : latestVib > 0.35 ? "text-yellow-400" : "text-green-400"}
          />
          <MetricTile
            label="Rotational Speed"
            value={`${latestSpeed.toFixed(0)} RPM`}
            icon={<Gauge className="w-4 h-4" />}
            color="text-primary"
          />
          <MetricTile
            label="Est. Wear"
            value={estimatedWear}
            icon={<Settings className="w-4 h-4" />}
            color={parseFloat(estimatedWear) > 0.5 ? "text-red-400" : "text-muted-foreground"}
          />
        </div>
      </div>

      {/* Charts + RUL */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8">
          <h2 className="text-xs font-headline uppercase tracking-[0.25em] text-muted-foreground mb-3">Sensor History</h2>
          <HealthCharts roller={roller} />
        </div>
        <div className="md:col-span-4">
          <h2 className="text-xs font-headline uppercase tracking-[0.25em] text-muted-foreground mb-3">Remaining Useful Life</h2>
          <RULPanel rulValue={roller.remaining_life_live} predictedValue={roller.remaining_life_predicted} />
        </div>
      </div>

      {/* Roller-specific Alert History */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 text-yellow-500" />
          <h2 className="text-xs font-headline uppercase tracking-[0.25em] text-muted-foreground">
            Alert History — {rollerId}
          </h2>
          {rollerAlerts.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 text-[10px] font-bold font-mono">
              {rollerAlerts.length}
            </span>
          )}
        </div>
        <div className="max-h-[300px] overflow-hidden rounded-xl">
          <AlertFeed alerts={rollerAlerts} />
        </div>
      </div>

      {/* Navigation to other rollers */}
      <div>
        <h2 className="text-xs font-headline uppercase tracking-[0.25em] text-muted-foreground mb-3">Other Rollers</h2>
        <div className="flex flex-wrap gap-3">
          {rollers.filter(r => r.id !== rollerId).map(r => (
            <Link
              key={r.id}
              href={`/rollers/${r.id}`}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-headline uppercase tracking-widest border transition-all hover:scale-105",
                r.status === 'critical' ? "border-red-500/40 text-red-400 hover:bg-red-500/10" :
                r.status === 'warning' ? "border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10" :
                "border-white/10 text-muted-foreground hover:bg-white/5 hover:text-white"
              )}
            >
              {r.id}
              <span className={cn("ml-2 text-[9px]", statusColors[r.status])}>({r.status})</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
