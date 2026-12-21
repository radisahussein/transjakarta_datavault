import type { Corridor } from "@/lib/data";
import { fmt } from "@/lib/stats";

export function CorridorBars({ corridors }: { corridors: Corridor[] }) {
  const max = corridors[0].trips;
  return (
    <ol className="grid gap-3">
      {corridors.map((c) => (
        <li key={c.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1">
          <span className="row-span-2 self-center justify-self-start border-[1.5px] border-ink px-1.5 whitespace-nowrap py-0.5 text-center text-sm font-bold">{c.id}</span>
          <span className="truncate text-sm">{c.name}</span>
          <span className="num font-serif text-sm font-semibold">{fmt(c.trips)}</span>
          <span className="col-span-2 h-1.5 bg-track">
            <span className="block h-full" style={{ width: `${(c.trips / max) * 100}%`, background: "var(--weekday)" }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
