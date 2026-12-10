"use client";

import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDate } from "@/features/health/format";
import { chart } from "@/lib/chart-theme";
import type { WeightChartPoint } from "@/server/services/weight-service";


/**
 * Happy Scale-style: the smoothed trend is the line to read; daily scale weights are faint dots
 * behind it, because day-to-day water swings are noise. `compact` drops the legend for small cards.
 */
export default function WeightChart({
  data,
  targetKg,
  height = 300,
  compact,
}: {
  data: WeightChartPoint[];
  targetKg: number | null;
  height?: number;
  compact?: boolean;
}) {
  return (
    <div style={{ width: "100%", height }} role="img" aria-label="Tren berat (rata-rata 7 hari) dengan penimbangan harian">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={chart.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(d) => fmtDate(String(d))}
            tick={{ fontSize: 11, fill: chart.muted }}
            axisLine={{ stroke: chart.grid }}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={[
              (min: number) => Math.floor(Math.min(min, targetKg ?? min) - 1),
              (max: number) => Math.ceil(Math.max(max, targetKg ?? max) + 1),
            ]}
            tick={{ fontSize: 11, fill: chart.muted }}
            axisLine={false}
            tickLine={false}
            width={52}
            unit=" kg"
          />
          <Tooltip labelFormatter={(d) => fmtDate(String(d), { weekday: "short", month: "short", day: "numeric", year: "numeric" })} formatter={(value) => [`${value} kg`]} />
          {!compact && <Legend verticalAlign="top" height={28} />}
          {targetKg && <ReferenceLine y={targetKg} stroke={chart.muted} strokeDasharray="5 4" label={{ value: `Target ${targetKg} kg`, position: "insideBottomRight", fontSize: 11, fill: chart.muted }} />}
          <Line
            name="Scale"
            dataKey="weightKg"
            stroke={chart.series1}
            strokeOpacity={0}
            dot={{ r: 2.5, fill: chart.series1, fillOpacity: 0.35, stroke: "none" }}
            activeDot={{ r: 4 }}
            legendType="circle"
            isAnimationActive={false}
          />
          <Line name="Tren" legendType="plainline" dataKey="average" stroke={chart.series1} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
