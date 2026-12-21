"use client";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Day } from "@/lib/data";
import { FIRST_FULL_DAY, fmt } from "@/lib/stats";

export function DailyChart({ daily }: { daily: Day[] }) {
  const lastPartial = daily.filter((d) => d.date < FIRST_FULL_DAY).at(-1)?.date;
  return (
    <div>
      <div className="mb-1 flex gap-4 text-xs text-muted">
        <span><i className="mr-1.5 inline-block size-2.5 rounded-sm" style={{ background: "var(--weekday)" }} />Weekday</span>
        <span><i className="mr-1.5 inline-block size-2.5 rounded-sm" style={{ background: "var(--weekend)" }} />Weekend</span>
      </div>
      <div className="h-72 w-full" role="img" aria-label="Bar chart of daily trips in April 2023, weekdays and weekends">
        <ResponsiveContainer>
          <BarChart data={daily} margin={{ left: 0, right: 0, top: 8 }}>
            <CartesianGrid vertical={false} />
            <ReferenceArea x1={daily[0].date} x2={lastPartial} fill="var(--partial)" fillOpacity={1}
              label={{ value: "Partial data", position: "insideTop", fill: "var(--muted)", fontSize: 11 }} />
            <XAxis dataKey="date" tickFormatter={(d: string) => String(Number(d.slice(8)))} interval={0} tickLine={false}
              axisLine={{ stroke: "var(--rule)" }} />
            <YAxis tickFormatter={fmt} width={44} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "var(--track)" }} formatter={(v) => [fmt(Number(v)), "Trips"]}
              labelFormatter={(d) => `April ${Number(String(d).slice(8))}`}
              contentStyle={{ background: "var(--bg)", border: "1px solid var(--rule)", color: "var(--ink)" }} />
            <Bar isAnimationActive={false} dataKey="trips" radius={[2, 2, 0, 0]}>
              {daily.map((d) => <Cell key={d.date} fill={d.weekend ? "var(--weekend)" : "var(--weekday)"} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-center text-xs text-muted">Day of April 2023</p>
    </div>
  );
}
