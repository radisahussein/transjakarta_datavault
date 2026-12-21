import { expect, test } from "vitest";
import { dayAverages, fareShares, peaks } from "./stats";

// Intent: the Streamlit page's numbers carry over (TRD-13, "same numbers as today")
test("full-day averages skip the two partial April days", () => {
  const daily = [
    { date: "2023-04-01", trips: 48, weekend: true },
    { date: "2023-04-03", trips: 100, weekend: false },
    { date: "2023-04-04", trips: 200, weekend: false },
    { date: "2023-04-08", trips: 30, weekend: true },
  ];
  expect(dayAverages(daily)).toEqual({ weekday: 150, weekend: 30 });
});

test("peak slots rank by trips and index against the mean of every slot", () => {
  const { slots, byHour } = peaks([2, 0, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [5, 6]);
  expect(slots[0]).toMatchObject({ day: "Tue", hour: 5, trips: 6, index: 6 / (8 / 14) });
  expect(slots[1]).toMatchObject({ day: "Mon", hour: 5, trips: 2 });
  expect(byHour).toEqual([8, 0]);
});

test("fare shares split trips and revenue, unrecorded fares included", () => {
  const c = (fare: number | null, trips: number, revenue: number | null) =>
    ({ id: "x", name: "x", fare, trips, revenue, completionPct: 0, riders: 0, avgKm: 0, avgMin: 0 });
  const shares = fareShares([c(0, 50, 0), c(3500, 30, 100), c(20000, 10, 300), c(null, 10, null)]);
  expect(shares.map((s) => [s.label, s.trips, s.revenue])).toEqual([
    ["Free", 0.5, 0], ["Rp 3,500", 0.3, 0.25], ["Rp 20,000", 0.1, 0.75], ["Not recorded", 0.1, 0],
  ]);
});
