"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { interchanges } from "@/lib/stats";
import { fmt } from "@/lib/stats";

export function InterchangeChart({ groups }: { groups: ReturnType<typeof interchanges> }) {
  return (
    <div className="h-72 w-full" role="img" aria-label="Average boardings by number of corridors serving a stop">
      <ResponsiveContainer>
        <BarChart data={groups}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="corridors" tickLine={false} axisLine={{ stroke: "var(--rule)" }}
            label={{ value: "Corridors served", position: "insideBottom", offset: -2, fill: "var(--muted)", fontSize: 12 }} height={44} />
          <YAxis tickFormatter={fmt} width={44} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--track)" }}
            formatter={(v, _n, item) => [`${fmt(Number(v))} (${item.payload.stops} stops)`, "Average boardings"]}
            labelFormatter={(c) => `${c} corridor${c === 1 ? "" : "s"}`}
            contentStyle={{ background: "var(--bg)", border: "1px solid var(--rule)", color: "var(--ink)" }} />
          <Bar isAnimationActive={false} dataKey="avg" fill="var(--weekday)" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
