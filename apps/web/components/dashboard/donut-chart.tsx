"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { CHART_COLORS } from "./chart-colors";

export type DonutDatum = {
  name: string;
  value: number;
  color?: string;
};

type DonutChartProps = {
  data: DonutDatum[];
  centerLabel?: string;
  centerValue?: string | number;
  height?: number;
};

export function DonutChart({ data, centerLabel, centerValue, height = 280 }: DonutChartProps) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="var(--color-surface)"
            strokeWidth={2}
          >
            {data.map((entry, i) => (
              <Cell key={entry.name} fill={entry.color ?? CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: "0.75rem",
              color: "var(--color-text)",
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      {(centerLabel !== undefined || centerValue !== undefined) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {centerValue !== undefined ? (
            <span className="text-heading font-extrabold text-text">{centerValue ?? total}</span>
          ) : null}
          {centerLabel ? <span className="text-caption text-text-muted">{centerLabel}</span> : null}
        </div>
      )}
    </div>
  );
}
