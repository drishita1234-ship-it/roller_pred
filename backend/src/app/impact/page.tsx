"use client";

import { useMemo, useState } from "react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, Cell, RadialBarChart, RadialBar,
  PolarAngleAxis,
} from "recharts";
import { TrendingDown, DollarSign, Clock, Zap, Shield, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────
// Simulated Industrial Benchmark Data
// ─────────────────────────────────────────────────────────────
const impactData = {
  downtimeComparison: [
    { category: "Reactive",   hours: 22, fill: "#ef4444" },
    { category: "Predictive", hours: 6,  fill: "#22c55e" },
  ],
  maintenanceCost: [
    { category: "Reactive",   cost: 120, fill: "#ef4444" },
    { category: "Predictive", cost: 45,  fill: "#22c55e" },
  ],
  lifespanComparison: [
    { roller: "RLR-001", reactive: 3.5, predictive: 5.2 },
    { roller: "RLR-002", reactive: 3.2, predictive: 5.0 },
    { roller: "RLR-003", reactive: 3.8, predictive: 5.5 },
    { roller: "RLR-004", reactive: 3.1, predictive: 4.9 },
    { roller: "RLR-005", reactive: 3.6, predictive: 5.3 },
  ],
  failureFrequency: [
    { month: "Jan", reactive: 6, predictive: 3 },
    { month: "Feb", reactive: 5, predictive: 2 },
    { month: "Mar", reactive: 7, predictive: 2 },
    { month: "Apr", reactive: 6, predictive: 1 },
    { month: "May", reactive: 5, predictive: 1 },
  ],
  efficiency: [
    { name: "Reactive",   value: 72,  fill: "#ef4444" },
    { name: "Predictive", value: 93,  fill: "#22c55e" },
  ],
};

// ─────────────────────────────────────────────────────────────
// Shared Custom Tooltip
// ─────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label, unit = "" }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#020617]/95 border border-white/10 p-3 rounded-lg backdrop-blur-md shadow-xl min-w-[140px]">
      {label && <p className="text-[9px] text-muted-foreground font-mono mb-2 uppercase tracking-widest">{label}</p>}
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 mb-1">
          <span className="text-[10px] font-headline uppercase tracking-wider" style={{ color: entry.color ?? entry.fill }}>
            {entry.name}:
          </span>
          <span className="text-xs font-mono font-bold text-white">
            {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}{unit}
          </span>
        </div>
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// Stat Callout Card
// ─────────────────────────────────────────────────────────────
function StatCallout({
  label, reactive, predictive, unit, icon: Icon, improvement,
}: {
  label: string; reactive: string; predictive: string; unit?: string;
  icon: any; improvement: string;
}) {
  return (
    <Card className="glass-card border-white/5 bg-black/30 flex flex-col gap-3 p-5">
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-lg bg-primary/10">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <p className="text-[10px] font-headline uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-center">
          <p className="text-[9px] font-headline uppercase tracking-widest text-red-400 mb-1">Reactive</p>
          <p className="text-xl font-mono font-bold text-red-400">{reactive}<span className="text-xs ml-0.5 text-red-500/70">{unit}</span></p>
        </div>
        <div className="rounded-lg bg-green-500/10 border border-green-500/20 p-3 text-center">
          <p className="text-[9px] font-headline uppercase tracking-widest text-green-400 mb-1">Predictive</p>
          <p className="text-xl font-mono font-bold text-green-400">{predictive}<span className="text-xs ml-0.5 text-green-500/70">{unit}</span></p>
        </div>
      </div>
      <div className="flex items-center justify-center gap-1.5 text-[10px] font-headline uppercase tracking-widest text-primary bg-primary/10 rounded-full px-3 py-1">
        <TrendingDown className="w-3 h-3" />
        {improvement}
      </div>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────
// Efficiency Gauge (Radial)
// ─────────────────────────────────────────────────────────────
function EfficiencyGauge({ value, label, color }: { value: number; label: string; color: string }) {
  const data = [{ value, fill: color }];
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-32 h-32">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            innerRadius="65%"
            outerRadius="100%"
            startAngle={180}
            endAngle={0}
            data={data}
            barSize={12}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
            <RadialBar dataKey="value" cornerRadius={6} background={{ fill: "#ffffff08" }} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center mt-4">
          <span className="text-2xl font-mono font-bold" style={{ color }}>{value}%</span>
        </div>
      </div>
      <p className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground text-center">{label}</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────
export default function ImpactPage() {
  return (
    <main className="container mx-auto p-4 md:p-6 pb-10 space-y-8">

      {/* ── Page Header ── */}
      <div className="text-center space-y-2 pt-2">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 mb-2">
          <BarChart3 className="w-3.5 h-3.5 text-primary" />
          <span className="text-[10px] font-headline uppercase tracking-[0.3em] text-primary">Analytics Report</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-headline font-bold tracking-[0.2em] text-white uppercase">
          Industrial Impact Analysis
        </h1>
        <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
          How AI-driven predictive maintenance improves glass manufacturing operations.
        </p>
      </div>

      {/* ── Stat Callouts Row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCallout
          label="Monthly Downtime"
          reactive="22"
          predictive="6"
          unit="hrs"
          icon={Clock}
          improvement="73% reduction"
        />
        <StatCallout
          label="Yearly Maintenance Cost"
          reactive="$120k"
          predictive="$45k"
          unit=""
          icon={DollarSign}
          improvement="62% savings"
        />
        <StatCallout
          label="Avg Roller Lifespan"
          reactive="3.5"
          predictive="5.2"
          unit="yrs"
          icon={Shield}
          improvement="49% longer"
        />
      </div>

      {/* ── Charts Grid Row 1 ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* 1. Downtime Comparison */}
        <Card className="glass-card border-white/5 bg-black/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-orange-400">
              ⏱ Factory Downtime Comparison
            </CardTitle>
            <p className="text-[10px] text-muted-foreground font-mono">Hours of unplanned downtime per month</p>
          </CardHeader>
          <CardContent className="h-[240px] p-0 pb-4 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactData.downtimeComparison} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barCategoryGap="40%">
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="category" stroke="#ffffff40" fontSize={10} tickMargin={8} fontFamily="Rajdhani" />
                <YAxis stroke="#ffffff40" fontSize={9} width={36} unit="h" />
                <Tooltip content={<CustomTooltip unit=" hrs" />} />
                <Bar dataKey="hours" name="Downtime" radius={[6, 6, 0, 0]} isAnimationActive>
                  {impactData.downtimeComparison.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* 2. Maintenance Cost */}
        <Card className="glass-card border-white/5 bg-black/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-green-400">
              💰 Maintenance Cost Reduction
            </CardTitle>
            <p className="text-[10px] text-muted-foreground font-mono">Yearly maintenance expenditure (thousands USD)</p>
          </CardHeader>
          <CardContent className="h-[240px] p-0 pb-4 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactData.maintenanceCost} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barCategoryGap="40%">
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="category" stroke="#ffffff40" fontSize={10} tickMargin={8} fontFamily="Rajdhani" />
                <YAxis stroke="#ffffff40" fontSize={9} width={36} unit="k" />
                <Tooltip content={<CustomTooltip unit="k USD" />} />
                <Bar dataKey="cost" name="Cost" radius={[6, 6, 0, 0]} isAnimationActive>
                  {impactData.maintenanceCost.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Charts Grid Row 2 ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* 3. Equipment Lifespan */}
        <Card className="glass-card border-white/5 bg-black/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-blue-400">
              🔧 Equipment Lifespan Improvement
            </CardTitle>
            <p className="text-[10px] text-muted-foreground font-mono">Average roller lifespan per unit (years)</p>
          </CardHeader>
          <CardContent className="h-[240px] p-0 pb-4 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={impactData.lifespanComparison} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="roller" stroke="#ffffff40" fontSize={9} tickMargin={6} fontFamily="Rajdhani" />
                <YAxis domain={[0, 7]} stroke="#ffffff40" fontSize={9} width={32} unit="yr" />
                <Tooltip content={<CustomTooltip unit=" yrs" />} />
                <Legend wrapperStyle={{ fontSize: "9px", fontFamily: "Rajdhani", textTransform: "uppercase", letterSpacing: "0.1em", paddingTop: "8px" }} />
                <Line type="monotone" dataKey="reactive" name="Reactive" stroke="#ef4444" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4, fill: "#ef4444" }} isAnimationActive />
                <Line type="monotone" dataKey="predictive" name="Predictive" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 4, fill: "#22c55e" }} isAnimationActive />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* 4. Failure Frequency */}
        <Card className="glass-card border-white/5 bg-black/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-yellow-400">
              ⚠ Failure Frequency Reduction
            </CardTitle>
            <p className="text-[10px] text-muted-foreground font-mono">Number of unplanned failures per month</p>
          </CardHeader>
          <CardContent className="h-[240px] p-0 pb-4 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={impactData.failureFrequency} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="month" stroke="#ffffff40" fontSize={10} tickMargin={6} fontFamily="Rajdhani" />
                <YAxis domain={[0, 9]} stroke="#ffffff40" fontSize={9} width={24} />
                <Tooltip content={<CustomTooltip unit=" failures" />} />
                <Legend wrapperStyle={{ fontSize: "9px", fontFamily: "Rajdhani", textTransform: "uppercase", letterSpacing: "0.1em", paddingTop: "8px" }} />
                <Line type="monotone" dataKey="reactive" name="Reactive" stroke="#ef4444" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4, fill: "#ef4444" }} isAnimationActive />
                <Line type="monotone" dataKey="predictive" name="Predictive" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 4, fill: "#22c55e" }} isAnimationActive />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Section 5: Efficiency Gauges ── */}
      <Card className="glass-card border-white/5 bg-black/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-purple-400">
            ⚡ Operational Efficiency
          </CardTitle>
          <p className="text-[10px] text-muted-foreground font-mono">Overall factory operational efficiency score</p>
        </CardHeader>
        <CardContent className="py-6">
          <div className="flex flex-col sm:flex-row items-center justify-around gap-8">
            <EfficiencyGauge value={72}  label="Reactive Maintenance"   color="#ef4444" />

            {/* Middle delta */}
            <div className="flex flex-col items-center gap-1">
              <div className="text-3xl font-mono font-bold text-primary">+21%</div>
              <p className="text-[9px] font-headline uppercase tracking-[0.2em] text-muted-foreground text-center">Efficiency<br/>Gain</p>
              <div className="flex items-center gap-1 mt-1">
                <Zap className="w-4 h-4 text-primary" />
                <span className="text-[10px] text-primary font-headline uppercase tracking-widest">AI-Powered</span>
              </div>
            </div>

            <EfficiencyGauge value={93} label="Predictive Maintenance" color="#22c55e" />
          </div>

          {/* Progress bars comparison */}
          <div className="mt-8 space-y-4 max-w-lg mx-auto">
            {[
              { label: "Uptime Rate",         reactive: 78, predictive: 97 },
              { label: "Planned vs Unplanned", reactive: 40, predictive: 88 },
              { label: "MTTR Improvement",     reactive: 55, predictive: 91 },
              { label: "OEE Score",            reactive: 72, predictive: 93 },
            ].map(({ label, reactive, predictive }) => (
              <div key={label} className="space-y-1.5">
                <div className="flex justify-between text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
                  <span>{label}</span>
                  <span className="text-green-400">+{predictive - reactive}%</span>
                </div>
                <div className="relative h-5 rounded-full bg-white/5 overflow-hidden border border-white/5">
                  <div
                    className="absolute top-0 left-0 h-full rounded-full bg-red-500/40 transition-all duration-700"
                    style={{ width: `${reactive}%` }}
                  />
                  <div
                    className="absolute top-0 left-0 h-full rounded-full bg-green-500/70 transition-all duration-700"
                    style={{ width: `${predictive}%`, opacity: 0.75 }}
                  />
                  <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[9px] font-mono">
                    <span className="text-red-300">{reactive}%</span>
                    <span className="text-green-300">{predictive}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ── Bottom Summary Banner ── */}
      <div className="glass-card border-primary/20 bg-primary/5 p-6 rounded-xl text-center space-y-2">
        <p className="text-[10px] font-headline uppercase tracking-[0.3em] text-primary">System Impact Summary</p>
        <p className="text-lg font-headline font-bold text-white">
          GlassForge Sentinel delivers <span className="text-green-400">73% less downtime</span>, <span className="text-green-400">62% cost reduction</span>, and <span className="text-green-400">21% higher efficiency</span>.
        </p>
        <p className="text-xs text-muted-foreground">
          Based on simulated industry benchmarks comparing reactive vs. AI-driven predictive maintenance strategies.
        </p>
      </div>

    </main>
  );
}
