"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { fareShares } from "@/lib/stats";
import { pct } from "@/lib/stats";

export function FareChart({ shares }: { shares: ReturnType<typeof fareShares> }) {
  return (
    <div className="h-80 w-full" role="img" aria-label="Share of trips and share of revenue by fare tier">
      <ResponsiveContainer>
        <BarChart data={shares}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--rule)" }} />
          <YAxis tickFormatter={(v: number) => pct(v, 0)} width={44} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--track)" }} formatter={(v) => pct(Number(v))}
            contentStyle={{ background: "var(--bg)", border: "1px solid var(--rule)", color: "var(--ink)" }} />
          <Legend verticalAlign="top" align="left" height={28} wrapperStyle={{ fontSize: 12, color: "var(--muted)" }} />
          <Bar isAnimationActive={false} dataKey="trips" name="Share of trips" fill="var(--weekday)" radius={[2, 2, 0, 0]} />
          <Bar isAnimationActive={false} dataKey="revenue" name="Share of revenue" fill="var(--accent)" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
