"use client";

import { useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine,
} from "recharts";
import { Roller } from "@/lib/mock-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ROLLER_COLORS: Record<string, string> = {
  "RLR-001": "#ff6b6b",
  "RLR-002": "#4dabf7",
  "RLR-003": "#51cf66",
  "RLR-004": "#ffd43b",
  "RLR-005": "#845ef7",
};

interface Props { rollers: Roller[]; }

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#020617]/95 border border-white/10 p-3 rounded-lg backdrop-blur-md shadow-xl">
      <p className="text-[9px] text-muted-foreground font-mono mb-2 uppercase tracking-widest">{label}</p>
      {payload.map((entry: any) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 mb-1">
          <span className="text-[10px] font-headline uppercase tracking-wider" style={{ color: entry.color }}>{entry.name}</span>
          <span className="text-xs font-mono font-bold text-white">{Number(entry.value).toFixed(1)} hrs</span>
        </div>
      ))}
    </div>
  );
};

export function RULDegradationChart({ rollers }: Props) {
  // Build a simulated history for each roller degrading toward current RUL
  const data = useMemo(() => {
    const ticks = 8;
    return Array.from({ length: ticks }, (_, i) => {
      const fraction = i / (ticks - 1); // 0 → 1
      const point: Record<string, any> = { time: `-${(ticks - 1 - i) * 3}s` };
      rollers.forEach(r => {
        // Simulate RUL dropping from +7h more than current, to current value
        const simulated = r.remaining_life_predicted + (ticks - 1 - i) * 5;
        point[r.id] = parseFloat(simulated.toFixed(1));
      });
      return point;
    });
  }, [rollers]);

  return (
    <Card className="glass-card border-white/5 bg-black/40">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-blue-400">
          ⏳ RUL Degradation
        </CardTitle>
        <span className="text-[10px] font-mono text-muted-foreground">Hours</span>
      </CardHeader>
      <CardContent className="h-[260px] p-0 pb-4 pr-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              {rollers.map(r => (
                <linearGradient key={r.id} id={`grad-${r.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={ROLLER_COLORS[r.id]} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={ROLLER_COLORS[r.id]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
            <XAxis dataKey="time" stroke="#ffffff40" fontSize={9} tickMargin={6} />
            <YAxis domain={["auto", "auto"]} stroke="#ffffff40" fontSize={9} width={42} />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: "9px", fontFamily: "Rajdhani", textTransform: "uppercase", letterSpacing: "0.1em", paddingTop: "8px" }}
            />
            <ReferenceLine y={100} stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1} label={{ value: "Critical", fill: "#ef4444", fontSize: 9 }} />
            <ReferenceLine y={300} stroke="#eab308" strokeDasharray="3 3" strokeWidth={1} label={{ value: "Warning", fill: "#eab308", fontSize: 9 }} />
            {rollers.map(r => (
              <Area
                key={r.id}
                type="monotone"
                dataKey={r.id}
                name={r.id}
                stroke={ROLLER_COLORS[r.id] ?? "#888"}
                fill={`url(#grad-${r.id})`}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={true}
                animationDuration={400}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
