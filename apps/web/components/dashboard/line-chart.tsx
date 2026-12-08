"use client";

import {
  CartesianGrid,
  Line,
  LineChart as RLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS, CHART_GRID, CHART_TEXT } from "./chart-colors";

type LineDef = { dataKey: string; name?: string; color?: string };

type DashboardLineChartProps = {
  data: Record<string, unknown>[];
  xKey: string;
  lines: LineDef[];
  height?: number;
  yDomain?: [number, number];
};

export function DashboardLineChart({ data, xKey, lines, height = 260, yDomain }: DashboardLineChartProps) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RLineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={CHART_GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fill: CHART_TEXT, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: CHART_TEXT, fontSize: 12 }} axisLine={false} tickLine={false} domain={yDomain} />
          <Tooltip
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: "0.75rem",
              color: "var(--color-text)",
            }}
          />
          {lines.map((line, i) => (
            <Line
              key={line.dataKey}
              type="monotone"
              dataKey={line.dataKey}
              name={line.name ?? line.dataKey}
              stroke={line.color ?? CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth={2.5}
              dot={{ r: 3, fill: "var(--color-surface)", strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />
          ))}
        </RLineChart>
      </ResponsiveContainer>
    </div>
  );
}
