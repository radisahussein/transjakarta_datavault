"use client";
import { useMemo, useState } from "react";
import type { Corridor } from "@/lib/data";
import { fmt } from "@/lib/stats";

const COLUMNS: { key: keyof Corridor; label: string; text?: boolean; show: (c: Corridor) => string }[] = [
  { key: "id", label: "ID", text: true, show: (c) => c.id },
  { key: "name", label: "Name", text: true, show: (c) => c.name },
  { key: "fare", label: "Fare (Rp)", show: (c) => (c.fare === null ? "—" : fmt(c.fare)) },
  { key: "trips", label: "Trips", show: (c) => fmt(c.trips) },
  { key: "completionPct", label: "Completion %", show: (c) => c.completionPct.toFixed(1) },
  { key: "riders", label: "Riders", show: (c) => fmt(c.riders) },
  { key: "avgKm", label: "Avg km", show: (c) => c.avgKm.toFixed(1) },
  { key: "avgMin", label: "Avg min", show: (c) => c.avgMin.toFixed(1) },
  { key: "revenue", label: "Revenue (Rp)", show: (c) => (c.revenue === null ? "—" : fmt(c.revenue)) },
];

export function CorridorTable({ corridors }: { corridors: Corridor[] }) {
  const [sort, setSort] = useState<{ key: keyof Corridor; desc: boolean }>({ key: "trips", desc: true });
  const rows = useMemo(() => {
    const dir = sort.desc ? -1 : 1;
    return [...corridors].sort((a, b) => {
      const [x, y] = [a[sort.key], b[sort.key]];
      if (x === y) return 0;
      if (x === null) return 1; // empty fares and revenue sort last in both directions
      if (y === null) return -1;
      return (x < y ? -1 : 1) * dir;
    });
  }, [corridors, sort]);

  return (
    <div className="max-h-[32rem] overflow-auto border border-rule">
      <table className="w-full min-w-[56rem] border-collapse text-sm">
        <thead className="sticky top-0 bg-bg">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} scope="col" className={`border-b border-ink p-0 font-semibold ${c.text ? "text-left" : "text-right"}`}
                aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : "none"}>
                <button className="w-full cursor-pointer px-3 py-2 hover:text-accent"
                  onClick={() => setSort({ key: c.key, desc: sort.key === c.key ? !sort.desc : !c.text })}>
                  {c.label}{sort.key === c.key ? (sort.desc ? " ↓" : " ↑") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-rule">
              {COLUMNS.map((c) => (
                <td key={c.key} className={`px-3 py-1.5 ${c.text ? "" : "num text-right"}`}>{c.show(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
