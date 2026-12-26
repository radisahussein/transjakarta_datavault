import { ForwardOldLinks } from "@/components/ForwardOldLinks";
import { loadMarts } from "@/lib/data";
import { modelCounts, stack } from "@/lib/stack";
import { fmt } from "@/lib/stats";

const REPO = "https://github.com/radisahussein/transjakarta_datavault";

export default async function Home() {
  const { kpis, stops } = await loadMarts();
  const { staging, intermediate, marts } = modelCounts;

  const steps = [
    ["Kaggle CSV", "189,500 rows"], ["Staging", `${staging} models`], ["Intermediate", `${intermediate} model`],
    ["Marts", `${marts} tables`], ["DuckDB file", "built once"], ["Next.js site", "static export"],
  ];
  const w = 118, gap = 20;

  return (
    <>
      <ForwardOldLinks />
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="font-serif text-base font-bold">TransJakarta</span>
          <a href="/dashboard" className="text-sm font-semibold text-accent underline">Open the dashboard</a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="pt-12">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-accent uppercase">Analytics engineering project</p>
          <h1 className="mt-2 max-w-[22ch] font-serif text-4xl leading-tight font-semibold sm:text-5xl">TransJakarta ridership, April 2023</h1>
          <p className="mt-4 max-w-[64ch] text-muted">
            A dbt and DuckDB pipeline that turns a month of simulated TransJakarta tap-in and tap-out records, on the
            system&apos;s real routes and stops, into a small dashboard of ridership, fares, stops and peak hours.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            <a href="/dashboard" className="bg-ink px-4 py-2 font-semibold text-bg">Open the dashboard</a>
            <a href={REPO} className="border border-rule px-4 py-2 hover:border-ink">Source code</a>
            <a href="https://radisahussein.github.io/transjakarta_datavault/" className="border border-rule px-4 py-2 hover:border-ink">dbt docs and lineage</a>
          </div>
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
            {[
              ["Trips", fmt(kpis.totalTrips)], ["Unique riders", fmt(kpis.uniqueRiders)],
              ["Revenue", `Rp ${(kpis.totalRevenue / 1e6).toFixed(1)}M`], ["Corridors", fmt(kpis.activeCorridors)],
              ["Stops", fmt(stops.length)],
            ].map(([k, v]) => (
              <div key={k} className="border-t-2 border-ink pt-2">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="num font-serif text-3xl font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-[64ch] text-sm text-muted">
            The data is a Kaggle dataset (CC0) whose trips were generated with Python&apos;s Faker library, so read the
            patterns as a demonstration of the pipeline, not as real travel.
          </p>
        </div>

        <section className="mt-12 border-t border-rule pt-8">
          <h2 className="font-serif text-2xl font-semibold">The dashboard</h2>
          <p className="mt-2 max-w-[62ch] text-muted">Four sections: daily trips, fares by corridor, a map of stops and a heatmap of peak hours.</p>
          <a href="/dashboard" className="mt-5 block border border-rule">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dashboard-preview.png" alt="Top of the dashboard: four headline numbers and a bar chart of daily trips" className="block w-full" />
          </a>
        </section>

        <section className="mt-12 border-t border-rule pt-8">
          <h2 className="font-serif text-2xl font-semibold">How it is built</h2>
          <p className="mt-2 max-w-[62ch] text-muted">
            dbt cleans and models the raw rows inside DuckDB. The site reads the finished tables once, when it is built,
            so the live page needs no database.
          </p>
          <figure className="mt-6">
            <svg viewBox="0 0 800 110" width="100%" role="img"
              aria-label={`Pipeline: ${steps.map(([a, b]) => `${a} (${b})`).join(", then ")}`}>
              {steps.map(([name, note], i) => {
                const x = 2 + i * (w + gap);
                return (
                  <g key={name}>
                    <rect x={x} y={25} width={w} height={60} fill="var(--partial)" stroke={i === 3 ? "var(--accent)" : "var(--rule)"} strokeWidth={i === 3 ? 2 : 1} />
                    <text x={x + w / 2} y={52} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">{name}</text>
                    <text x={x + w / 2} y={72} textAnchor="middle" fontSize="12" fill="var(--muted)">{note}</text>
                    {i < steps.length - 1 && <path d={`M${x + w + 3} 55 h${gap - 6} m-5 -4 l5 4 l-5 4`} fill="none" stroke="var(--muted)" strokeWidth="1.5" />}
                  </g>
                );
              })}
            </svg>
          </figure>
        </section>

        <section className="mt-12 border-t border-rule pt-8">
          <h2 className="font-serif text-2xl font-semibold">Stack</h2>
          <p className="mt-2 text-muted">Versions are read from the lockfiles when the site is built.</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {stack.map(({ group, tools }) => (
              <div key={group} className="border-t-2 border-ink pt-2">
                <h3 className="font-semibold">{group}</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {tools.map(([name, version]) => (
                    <li key={name} className="flex justify-between gap-3"><span>{name}</span><span className="num text-muted">{version}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">Hosted on Vercel; the code is checked by GitHub Actions on every push.</p>
        </section>
      </main>

      <footer className="border-t border-rule py-6 text-center text-sm text-muted">
        <p>
          © 2026 Radisa Rachmadi ·{" "}
          <a className="underline hover:text-accent" href="mailto:radisahrachmadi@gmail.com">Email</a> ·{" "}
          <a className="underline hover:text-accent" href="https://github.com/radisahussein">GitHub</a> ·{" "}
          <a className="underline hover:text-accent" href="https://www.linkedin.com/in/radisarachmadi">LinkedIn</a>
        </p>
      </footer>
    </>
  );
}
