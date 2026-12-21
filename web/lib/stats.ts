import type { Corridor, Day, Stop } from "./data";

export const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const FIRST_FULL_DAY = "2023-04-03";
export const FARE_TIERS = [
  { fare: 0, label: "Free" },
  { fare: 3500, label: "Rp 3,500" },
  { fare: 20000, label: "Rp 20,000" },
] as const;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;

export function dayAverages(daily: Day[]) {
  const full = daily.filter((d) => d.date >= FIRST_FULL_DAY);
  const avg = (weekend: boolean) => mean(full.filter((d) => d.weekend === weekend).map((d) => d.trips));
  return { weekday: avg(false), weekend: avg(true) };
}

export function fareShares(corridors: Corridor[]) {
  const total = (key: "trips" | "revenue") => sum(corridors.map((c) => c[key] ?? 0));
  const [allTrips, allRevenue] = [total("trips"), total("revenue")];
  const row = (label: string, rows: Corridor[]) => ({
    label,
    trips: sum(rows.map((c) => c.trips)) / allTrips,
    revenue: sum(rows.map((c) => c.revenue ?? 0)) / allRevenue,
  });
  return [
    ...FARE_TIERS.map((t) => row(t.label, corridors.filter((c) => c.fare === t.fare))),
    row("Not recorded", corridors.filter((c) => c.fare === null)),
  ];
}

export function interchanges(stops: Stop[]) {
  const groups = new Map<number, number[]>();
  for (const s of stops) groups.set(s.corridors, [...(groups.get(s.corridors) ?? []), s.boardings]);
  return [...groups]
    .sort((a, b) => a[0] - b[0])
    .map(([corridors, b]) => ({ corridors, avg: mean(b), stops: b.length }));
}

// Same baseline as mart_surge_analysis: the mean over every day-hour slot, empty ones included
export function peaks(grid: number[], hours: number[]) {
  const baseline = mean(grid);
  const byHour = hours.map((_, h) => sum(DAY_LABELS.map((_, d) => grid[d * hours.length + h])));
  const slots = grid
    .map((trips, i) => ({
      day: DAY_LABELS[Math.floor(i / hours.length)],
      hour: hours[i % hours.length],
      trips,
      index: trips / baseline,
    }))
    .sort((a, b) => b.trips - a.trips)
    .slice(0, 10);
  return { baseline, byHour, slots };
}

export function totalGrid(byCorridor: Record<string, number[]>, size: number) {
  const total = new Array<number>(size).fill(0);
  for (const g of Object.values(byCorridor)) g.forEach((v, i) => (total[i] += v));
  return total;
}

export function topHours(byHour: number[], hours: number[]) {
  const ranked = hours.map((h, i) => ({ h, trips: byHour[i] })).sort((a, b) => b.trips - a.trips).slice(0, 2);
  return { hours: ranked.map((r) => r.h).sort((a, b) => a - b), share: sum(ranked.map((r) => r.trips)) / sum(byHour) };
}

export const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
