"use client";

import { useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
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
          <span className="text-xs font-mono font-bold text-white">{Number(entry.value).toFixed(4)} mm/s</span>
        </div>
      ))}
    </div>
  );
};

export function VibrationTrendChart({ rollers }: Props) {
  const data = useMemo(() => {
    const maxLen = Math.max(...rollers.map(r => r.vibration.length));
    return Array.from({ length: maxLen }, (_, i) => {
      const point: Record<string, any> = { time: `T-${(maxLen - 1 - i) * 3}s` };
      rollers.forEach(r => {
        point[r.id] = r.vibration[i] ?? null;
      });
      return point;
    });
  }, [rollers]);

  return (
    <Card className="glass-card border-white/5 bg-black/40">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-xs uppercase tracking-[0.2em] font-headline text-yellow-400">
          〰 Vibration Trend
        </CardTitle>
        <span className="text-[10px] font-mono text-muted-foreground">mm/s</span>
      </CardHeader>
      <CardContent className="h-[260px] p-0 pb-4 pr-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
            <XAxis dataKey="time" stroke="#ffffff40" fontSize={9} tickMargin={6} />
            <YAxis domain={[0, 1.1]} stroke="#ffffff40" fontSize={9} width={38} />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: "9px", fontFamily: "Rajdhani", textTransform: "uppercase", letterSpacing: "0.1em", paddingTop: "8px" }}
            />
            <ReferenceLine y={0.6} stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1} label={{ value: "Anomaly", fill: "#ef4444", fontSize: 9 }} />
            <ReferenceLine y={0.35} stroke="#eab308" strokeDasharray="3 3" strokeWidth={1} label={{ value: "Warning", fill: "#eab308", fontSize: 9 }} />
            {rollers.map(r => (
              <Line
                key={r.id}
                type="stepAfter"
                dataKey={r.id}
                name={r.id}
                stroke={ROLLER_COLORS[r.id] ?? "#888"}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={true}
                animationDuration={400}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
