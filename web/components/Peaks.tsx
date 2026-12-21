"use client";
import { useId, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Corridor, Surge } from "@/lib/data";
import { DAY_LABELS, fmt, hourLabel, pct, peaks } from "@/lib/stats";
import { Block } from "./Section";

const ALL = "All corridors";

export function Peaks({ surge, corridors }: { surge: Surge; corridors: Corridor[] }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const labels = useMemo(() => new Map(corridors.map((c) => [`${c.id} · ${c.name}`, c.id])), [corridors]);
  const selected = labels.get(query) ?? null; // anything that is not a full corridor label means all corridors
  const { hours } = surge;

  const grid = useMemo(() => {
    if (selected) return surge.byCorridor[selected] ?? new Array(7 * hours.length).fill(0);
    const total = new Array(7 * hours.length).fill(0);
    for (const g of Object.values(surge.byCorridor)) g.forEach((v, i) => (total[i] += v));
    return total;
  }, [selected, surge, hours]);
  const { baseline, byHour, slots } = useMemo(() => peaks(grid, hours), [grid, hours]);
  const hourly = hours.map((h, i) => ({ hour: hourLabel(h), trips: byHour[i] }));
  const top2 = [...hourly].sort((a, b) => b.trips - a.trips).slice(0, 2);
  const topShare = top2.reduce((s, h) => s + h.trips, 0) / byHour.reduce((s, t) => s + t, 0);
  const max = Math.max(...grid) / baseline;

  return (
    <div className="space-y-10">
      <div>
        <label htmlFor={listId + "-in"} className="mb-1 block text-sm font-semibold">Corridor</label>
        <input id={listId + "-in"} list={listId} value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={`${ALL} — type to search ${corridors.length} corridors`}
          className="w-full max-w-md border border-ink bg-transparent px-3 py-2" />
        <datalist id={listId}>{[...labels.keys()].sort().map((l) => <option key={l} value={l} />)}</datalist>
        <p className="mt-1 text-sm text-muted">Showing {selected ? query : ALL}.</p>
      </div>

      <Block title="Demand by day and hour"
        note="A demand index of 1.0 is an average operating hour for this selection; 2.0 is twice as busy.">
        <Heatmap grid={grid} hours={hours} baseline={baseline} max={max} />
      </Block>

      <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
        <Block title="Trips by hour"
          note={`${top2.map((h) => h.hour).sort().join(" and ")} carry ${pct(topShare)} of trips.`}>
          <div className="h-72 w-full" role="img" aria-label="Trips by hour of day">
            <ResponsiveContainer>
              <BarChart data={hourly}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="hour" tickFormatter={(h: string) => h.slice(0, 2)} interval={0} tickLine={false} axisLine={{ stroke: "var(--rule)" }} />
                <YAxis tickFormatter={fmt} width={44} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "var(--track)" }} formatter={(v) => [fmt(Number(v)), "Trips"]}
                  contentStyle={{ background: "var(--bg)", border: "1px solid var(--rule)", color: "var(--ink)" }} />
                <Bar dataKey="trips" fill="var(--weekday)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Block>
        <Block title="Top 10 peak slots">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink text-left">
                <th className="py-1.5">Day</th><th>Hour</th><th className="text-right">Trips</th><th className="text-right">Index</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => (
                <tr key={s.day + s.hour} className="border-b border-rule">
                  <td className="py-1.5">{s.day}</td><td>{hourLabel(s.hour)}</td>
                  <td className="num text-right">{fmt(s.trips)}</td><td className="num text-right">{s.index.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>
      </div>
    </div>
  );
}

function Heatmap({ grid, hours, baseline, max }: { grid: number[]; hours: number[]; baseline: number; max: number }) {
  const [cw, ch, left, top] = [40, 30, 36, 4];
  const width = left + cw * hours.length;
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${top + ch * 7 + 22}`} className="min-w-[40rem]" role="img"
        aria-label="Heatmap of demand index by day of week and hour">
        {DAY_LABELS.map((d, r) => (
          <g key={d}>
            <text x={left - 6} y={top + r * ch + ch / 2 + 4} textAnchor="end" className="fill-muted text-[11px]">{d}</text>
            {hours.map((h, c) => {
              const trips = grid[r * hours.length + c];
              const idx = trips / baseline;
              const level = max === 0 ? 0 : Math.min(8, Math.round((idx / max) * 8));
              return (
                <rect key={h} x={left + c * cw + 1} y={top + r * ch + 1} width={cw - 2} height={ch - 2}
                  style={{ fill: `var(--h${level})` }}>
                  <title>{`${d} ${hourLabel(h)} — demand index ${idx.toFixed(2)} (${fmt(trips)} trips)`}</title>
                </rect>
              );
            })}
          </g>
        ))}
        {hours.map((h, c) => (
          <text key={h} x={left + c * cw + cw / 2} y={top + ch * 7 + 15} textAnchor="middle" className="fill-muted text-[11px]">
            {String(h).padStart(2, "0")}
          </text>
        ))}
      </svg>
    </div>
  );
}
