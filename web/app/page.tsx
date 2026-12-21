import { Block, Section } from "@/components/Section";
import { CorridorBars } from "@/components/CorridorBars";
import { CorridorTable } from "@/components/CorridorTable";
import { DailyChart } from "@/components/DailyChart";
import { FareChart } from "@/components/FareChart";
import { InterchangeChart } from "@/components/InterchangeChart";
import { Peaks } from "@/components/Peaks";
import { RevenueChart } from "@/components/RevenueChart";
import { StopMap } from "@/components/StopMap";
import { loadMarts } from "@/lib/data";
import { dayAverages, fareShares, fmt, hourLabel, interchanges, pct, peaks, topHours, totalGrid } from "@/lib/stats";

const SECTIONS = [
  ["ridership", "Ridership"], ["fares", "Fares and corridors"], ["stops", "Stops"], ["peaks", "Peak hours"],
];

export default async function Page() {
  const { kpis, daily, corridors, stops, surge } = await loadMarts();

  const avg = dayAverages(daily);
  const shares = fareShares(corridors);
  const groups = interchanges(stops);
  const bestGroup = groups.reduce((a, b) => (b.avg > a.avg ? b : a));
  const single = groups.find((g) => g.corridors === 1)!;
  const busiest = topHours(peaks(totalGrid(surge.byCorridor, 7 * surge.hours.length), surge.hours).byHour, surge.hours);
  const completion = corridors.map((c) => c.completionPct);
  const free = shares[0], premium = shares[2];

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-rule bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="font-serif text-base font-bold whitespace-nowrap">TransJakarta <span className="hidden font-normal text-muted sm:inline">· April 2023</span></span>
          <nav aria-label="Sections" className="-mr-2 flex gap-1 overflow-x-auto text-sm [scrollbar-width:none]">
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="px-2.5 py-1 whitespace-nowrap text-muted hover:text-ink hover:shadow-[inset_0_-2px_0_var(--accent)]">{label}</a>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="pt-10">
          <h1 className="max-w-[24ch] font-serif text-4xl leading-tight font-semibold sm:text-5xl">TransJakarta ridership, April 2023</h1>
          <p className="mt-3 max-w-[64ch] text-muted">
            Simulated tap-in and tap-out records on TransJakarta&apos;s real routes and stops, modelled with dbt and DuckDB.{" "}
            <a className="underline hover:text-accent" href="https://github.com/radisahussein/transjakarta_datavault">Source code</a>
            {" · "}
            <a className="underline hover:text-accent" href="https://radisahussein.github.io/transjakarta_datavault/">dbt docs and lineage</a>
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
            {[
              ["Trips", fmt(kpis.totalTrips)], ["Unique riders", fmt(kpis.uniqueRiders)],
              ["Revenue", `Rp ${(kpis.totalRevenue / 1e6).toFixed(1)}M`], ["Corridors", fmt(kpis.activeCorridors)],
            ].map(([k, v]) => (
              <div key={k} className="border-t-2 border-ink pt-2">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="num font-serif text-3xl font-semibold sm:text-4xl">{v}</dd>
              </div>
            ))}
          </dl>
          <details className="mt-6 border-y border-rule py-3">
            <summary className="cursor-pointer font-semibold">About the data</summary>
            <div className="mt-3 max-w-[70ch] space-y-2 text-sm text-muted">
              <p>
                Source:{" "}
                <a className="underline" href="https://www.kaggle.com/datasets/dikisahkan/transjakarta-transportation-transaction">
                  Transjakarta - Public Transportation Transaction</a>{" "}
                on Kaggle (CC0), April 1–30, 2023. Its routes and stops come from TransJakarta&apos;s public GTFS feed; the trips were
                generated with Python&apos;s Faker library, so read the patterns as a demonstration of the pipeline, not as real travel.
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>6,980 of 189,500 raw rows have no corridor ID and are dropped.</li>
                <li>Trips without a tap-out time count as incomplete.</li>
                <li>Fares are flat per corridor: free, Rp 3,500 or Rp 20,000. 5 corridors (3,602 trips) have no fare recorded.</li>
                <li>April 1 and 2 are partial days, with 48 and 57 trips.</li>
                <li>28 trips have no tap-in stop ID even after matching stop coordinates, so the Stops section leaves them out.</li>
              </ul>
            </div>
          </details>
        </div>

        <Section id="ridership" eyebrow="Ridership"
          title={`Weekdays carry ${(avg.weekday / avg.weekend).toFixed(1)} times the trips of a weekend day`}
          lede={`Weekdays average ${fmt(avg.weekday)} trips and weekend days ${fmt(avg.weekend)}, counting full days from April 3.`}>
          <Block title="Daily trips"><DailyChart daily={daily} /></Block>
          <Block title="Busiest corridors"
            note={`Every corridor records a tap-out on ${Math.min(...completion).toFixed(1)}–${Math.max(...completion).toFixed(1)}% of trips.`}>
            <CorridorBars corridors={corridors.slice(0, 10)} />
          </Block>
        </Section>

        <Section id="fares" eyebrow="Fares and corridors"
          title={`${pct(free.trips, 0)} of trips are free, and Rp 20,000 routes earn ${pct(premium.revenue)} of revenue`}
          lede={`Rp 20,000 routes carry ${pct(premium.trips)} of trips. Fares are flat per corridor.`}>
          <div className="grid gap-10 lg:grid-cols-2">
            <Block title="Who pays"><FareChart shares={shares} /></Block>
            <Block title="Top 15 corridors by revenue">
              <RevenueChart corridors={corridors.filter((c) => c.revenue !== null).sort((a, b) => b.revenue! - a.revenue!).slice(0, 15)} />
            </Block>
          </div>
          <Block title={`All ${corridors.length} corridors`}><CorridorTable corridors={corridors} /></Block>
        </Section>

        <Section id="stops" eyebrow="Stops"
          title={`Stops on ${bestGroup.corridors} corridors average ${(bestGroup.avg / single.avg).toFixed(0)} times the boardings of a single-corridor stop`}
          lede={`Each circle is one of ${fmt(stops.length)} stops, sized by boardings and coloured by how many corridors serve it.`}>
          <StopMap stops={stops} />
          <div className="grid gap-10 lg:grid-cols-2">
            <Block title="Interchanges draw riders"
              note={`Stops served by ${bestGroup.corridors} corridors average ${fmt(bestGroup.avg)} boardings.`}>
              <InterchangeChart groups={groups} />
            </Block>
            <Block title="Busiest stops">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ink text-left"><th className="py-1.5">Stop</th><th className="text-right">Boardings</th><th className="text-right">Corridors</th></tr>
                </thead>
                <tbody>
                  {stops.slice(0, 20).map((s) => (
                    <tr key={s.name} className="border-b border-rule">
                      <td className="py-1.5 pr-2">{s.name}</td>
                      <td className="num text-right">{fmt(s.boardings)}</td><td className="num text-right">{s.corridors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Block>
          </div>
        </Section>

        <Section id="peaks" eyebrow="Peak hours"
          title={`${busiest.hours.map(hourLabel).join(" and ")} carry ${pct(busiest.share)} of all trips`}
          lede="Pick a corridor to see its own rhythm of the week.">
          <Peaks surge={surge} corridors={corridors} />
        </Section>
      </main>

      <footer className="border-t border-rule py-6 text-center text-sm text-muted">
        <p>
          Built with dbt, DuckDB and Next.js ·{" "}
          <a className="underline hover:text-accent" href="https://github.com/radisahussein/transjakarta_datavault">Source</a>
        </p>
        <p className="mt-2">
          © 2026 Radisa Rachmadi ·{" "}
          <a className="underline hover:text-accent" href="mailto:radisahrachmadi@gmail.com">Email</a> ·{" "}
          <a className="underline hover:text-accent" href="https://github.com/radisahussein">GitHub</a> ·{" "}
          <a className="underline hover:text-accent" href="https://www.linkedin.com/in/radisarachmadi">LinkedIn</a>
        </p>
      </footer>
    </>
  );
}
