"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Corridor } from "@/lib/data";
import { fmt } from "@/lib/stats";

export function RevenueChart({ corridors }: { corridors: Corridor[] }) {
  return (
    <div className="h-80 w-full" role="img" aria-label="Revenue of the 15 highest-earning corridors">
      <ResponsiveContainer>
        <BarChart data={corridors}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="id" interval={0} angle={-45} textAnchor="end" height={56} tickLine={false} axisLine={{ stroke: "var(--rule)" }} />
          <YAxis tickFormatter={(v: number) => `Rp ${v / 1e6}M`} width={64} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--track)" }}
            formatter={(v) => [`Rp ${fmt(Number(v))}`, "Revenue"]} labelFormatter={(id) => corridors.find((c) => c.id === id)?.name ?? id}
            contentStyle={{ background: "var(--bg)", border: "1px solid var(--rule)", color: "var(--ink)" }} />
          <Bar isAnimationActive={false} dataKey="revenue" fill="var(--weekday)" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
