"use client";

import {
  Bar,
  BarChart as RBarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS, CHART_GRID, CHART_TEXT } from "./chart-colors";

type BarDef = { dataKey: string; name?: string; color?: string; stackId?: string };

type DashboardBarChartProps = {
  data: Record<string, unknown>[];
  xKey: string;
  bars: BarDef[];
  height?: number;
  yDomain?: [number, number];
};

export function DashboardBarChart({ data, xKey, bars, height = 280, yDomain }: DashboardBarChartProps) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fill: CHART_TEXT, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: CHART_TEXT, fontSize: 12 }} axisLine={false} tickLine={false} domain={yDomain} />
          <Tooltip
            cursor={{ fill: "var(--color-secondary)" }}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: "0.75rem",
              color: "var(--color-text)",
            }}
          />
          {bars.map((bar, i) => (
            <Bar
              key={bar.dataKey}
              dataKey={bar.dataKey}
              name={bar.name ?? bar.dataKey}
              fill={bar.color ?? CHART_COLORS[i % CHART_COLORS.length]}
              stackId={bar.stackId}
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
            />
          ))}
        </RBarChart>
      </ResponsiveContainer>
    </div>
  );
}
