import { DuckDBInstance } from "@duckdb/node-api";
import path from "node:path";

const DB_PATH = path.join(process.cwd(), "..", "datavault.duckdb");

export type Kpis = { totalTrips: number; uniqueRiders: number; totalRevenue: number; activeCorridors: number };
export type Day = { date: string; trips: number; weekend: boolean };
export type Corridor = {
  id: string; name: string; fare: number | null; trips: number; completionPct: number;
  riders: number; avgKm: number; avgMin: number; revenue: number | null;
};
export type Stop = { name: string; lat: number; lon: number; boardings: number; corridors: number };
export type Surge = { hours: number[]; byCorridor: Record<string, number[]> };
export type Marts = { kpis: Kpis; daily: Day[]; corridors: Corridor[]; stops: Stop[]; surge: Surge };

async function rows(sql: string) {
  const instance = await DuckDBInstance.create(DB_PATH, { access_mode: "READ_ONLY" });
  const con = await instance.connect();
  const result = await con.runAndReadAll(sql);
  const out = result.getRowObjectsJson() as Record<string, string | number | null>[];
  con.closeSync();
  instance.closeSync();
  return out;
}

const num = (v: unknown) => (v === null ? null : Number(v));

export async function loadMarts(): Promise<Marts> {
  const [k] = await rows("SELECT * FROM main_marts.mart_kpis");
  const daily = await rows(`
    SELECT strftime(trip_date, '%Y-%m-%d') AS d, SUM(total_trips) AS trips, ISODOW(trip_date) >= 6 AS weekend
    FROM main_marts.mart_daily_ridership GROUP BY trip_date ORDER BY trip_date`);
  const corridors = await rows("SELECT * FROM main_marts.mart_corridor_stats ORDER BY total_trips DESC");
  const stops = await rows("SELECT * FROM main_marts.mart_stop_performance ORDER BY total_boardings DESC");
  const surge = await rows(`
    SELECT corridor_id, day_of_week, hour_of_day, trip_count FROM main_marts.mart_surge_analysis`);

  const hours = [...new Set(surge.map((r) => Number(r.hour_of_day)))].sort((a, b) => a - b);
  // One flat 7 x hours grid of trip counts per corridor, Monday first
  const byCorridor: Record<string, number[]> = {};
  for (const r of surge) {
    const id = String(r.corridor_id);
    const grid = (byCorridor[id] ??= new Array(7 * hours.length).fill(0));
    grid[(Number(r.day_of_week) - 1) * hours.length + hours.indexOf(Number(r.hour_of_day))] += Number(r.trip_count);
  }

  return {
    kpis: {
      totalTrips: Number(k.total_trips), uniqueRiders: Number(k.unique_riders),
      totalRevenue: Number(k.total_revenue), activeCorridors: Number(k.active_corridors),
    },
    daily: daily.map((r) => ({ date: String(r.d), trips: Number(r.trips), weekend: Boolean(r.weekend) })),
    corridors: corridors.map((r) => ({
      id: String(r.corridor_id), name: String(r.corridor_name), fare: num(r.fare_idr), trips: Number(r.total_trips),
      completionPct: Number(r.completion_rate_pct), riders: Number(r.unique_riders),
      avgKm: Number(r.avg_distance_km), avgMin: Number(r.avg_duration_min), revenue: num(r.total_revenue),
    })),
    stops: stops.map((r) => ({
      name: String(r.stop_name), lat: Number(r.lat), lon: Number(r.lon),
      boardings: Number(r.total_boardings), corridors: Number(r.corridors_served),
    })),
    surge: { hours, byCorridor },
  };
}
