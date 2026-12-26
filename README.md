# DataVault

TransJakarta tap-in/tap-out records (April 2023) modelled with dbt and DuckDB, shown on a Next.js site at [transjakarta.radisa.cc](https://transjakarta.radisa.cc): a project page at the root and the dashboard at [/dashboard](https://transjakarta.radisa.cc/dashboard).

![Site: headline numbers and daily trips](docs/images/site-ridership.png)

[dbt docs with lineage](https://radisahussein.github.io/transjakarta_datavault/) ·
[Data source on Kaggle](https://www.kaggle.com/datasets/dikisahkan/transjakarta-transportation-transaction) (CC0; simulated trips on real TransJakarta routes and stops)

---

## Key Numbers (April 2023)

| Metric | Value |
|--------|-------|
| Trips | 182,520 |
| Unique riders | 9,943 |
| Complete trips (tap-in and tap-out) | 176,053 (96.5%) |
| Revenue | Rp 478.1M |
| Corridors | 221 |
| Stops with boardings | 5,221 (of 5,250 in the stops seed) |
| Peak demand index | 5.75× an average operating hour |
| Avg distance, complete trips | 2.72 km |
| Avg duration, complete trips | ~72 min |
| Date range | 2023-04-01 → 2023-04-30 |

The busiest hours are 06:00 and 17:00 on weekdays.

---

## Data quality decisions

Raw data: 189,500 rows. Each decision below is visible in a model or a dbt test.

| Finding | Decision |
|---------|----------|
| 6,980 rows have no corridor ID | Dropped in `stg_transactions`; 182,520 trips remain |
| 5,431 trips have a tap-out time but a blank tap-out stop ID | Counted as complete: the tap-out time proves the trip ended |
| 6,989 trips (3.8%) have a blank tap-in stop ID | 6,961 are recovered from the tap-in coordinates in `int_trips_enriched`; 28 remain and raise a dbt warning |
| 3,602 trips on 5 corridors have no fare recorded | Counted as trips but add no revenue; they are not treated as free |
| 7,821 trips have no corridor name | Names come from the corridor seed |
| April 1 and 2 hold only 48 and 57 trips | Kept and marked as partial data on the site |

---

## Architecture

```
data/raw/transjakarta.csv
        │
        ▼ scripts/load_raw.py
DuckDB view: raw_transjakarta
        │
        ▼ dbt staging (views)
stg_transactions    — cast, clean, drop rows without a corridor ID
stg_stops           — 5,250 stops from the stops seed
stg_corridors       — 221 corridors from the corridor seed
        │
        ▼ dbt intermediate (view)
int_trips_enriched  — recovers stop IDs, adds trip date, hour, weekday, duration and distance
        │
        ▼ dbt marts (tables)
mart_kpis               — one row of headline totals
mart_daily_ridership    — trips and revenue by date and corridor
mart_corridor_stats     — per-corridor trips, completion, riders, revenue, distance, duration
mart_stop_performance   — boardings and corridors served per stop
mart_surge_analysis     — trips and demand index by corridor, weekday and hour
        │
        ▼ web/ (Next.js static export, reads the marts at build time)
One page, 4 sections
```

### Layer details

**`stg_transactions`** — 182,520 rows. Casts columns, lowercases `card_bank`, adds `has_tap_out`, and drops rows without `corridorID`.

**`int_trips_enriched`** — 182,520 rows.
- Fills a blank `tap_in_stop_id` from the stops seed (28 stay blank) and takes corridor names from the corridor seed
- Adds `trip_date`, `hour_of_day` (0–23) and `day_of_week` (1 = Monday, 7 = Sunday)
- `duration_min` and `distance_km` (Haversine) are set only when the trip has a tap-out; max 180 min and 22.65 km

**`mart_kpis`** — 1 row: trips, unique riders (distinct cards), revenue, active corridors.

**`mart_daily_ridership`** — 6,282 rows (date × corridor): `total_trips`, `total_revenue`.

**`mart_corridor_stats`** — 221 rows: fare, trips, completion rate, unique riders, revenue, average distance and duration.

**`mart_stop_performance`** — 5,221 rows: boardings and corridors served per stop.

**`mart_surge_analysis`** — 21,462 rows (corridor × weekday × hour). `demand_index` is a slot's trips divided by that corridor's average over every operating slot; range 0.095–5.754.

---

## Site

One page with four sections; each headline states its finding. It follows the light or dark theme and works at phone width.

| Section | Key visuals |
|-----|-------------|
| **Ridership** | Daily trips (weekday vs weekend, partial days shaded), top 10 corridors by trips |
| **Fares and corridors** | Share of trips and revenue by fare, top 15 corridors by revenue, table of all corridors |
| **Stops** | MapLibre map of boardings on OpenFreeMap tiles, interchange stops, busiest stops |
| **Peak hours** | Searchable corridor picker, demand heatmap (weekday × hour), trips by hour, top 10 peak slots |

![Fares and corridors section](docs/images/site-fares.png)
![Peak hours section: corridor picker and demand heatmap](docs/images/site-peak-hours.png)

**Deploy (Vercel):** the Vercel project builds `web/` (root directory `web`) and bakes the marts from the committed `datavault.duckdb` into static pages, so nothing runs when someone visits. A push that touches neither `web/` nor `datavault.duckdb` skips the build. After changing a model or seed, run the commands under Setup and commit the rebuilt file. CI fails when the committed marts differ from a fresh build.

---

## Project structure

```
transjakarta_datavault/
├── .github/workflows/
│   ├── ci.yml              # dbt build + pytest + committed database check; site build
│   └── docs.yml            # main push → dbt docs → GitHub Pages
├── data/raw/transjakarta.csv
├── datavault_dbt/
│   ├── models/
│   │   ├── staging/        # stg_* models + YAML tests
│   │   ├── intermediate/   # int_trips_enriched
│   │   └── marts/          # mart_* models + YAML tests
│   ├── seeds/              # stops.csv, corridors.csv (from the raw CSV)
│   ├── dbt_project.yml
│   └── packages.yml
├── docs/images/            # README screenshots
├── scripts/
│   ├── download_data.py    # Kaggle download
│   ├── generate_seeds.py   # stops + corridors from the raw CSV
│   ├── load_raw.py         # DuckDB view over the CSV
│   ├── compare_marts.py    # CI: committed marts vs fresh build
│   └── go_live.py          # one-off: move the domain to the Vercel project
├── tests/                  # pytest
├── web/                    # Next.js site (static export)
├── .python-version         # 3.11
├── datavault.duckdb        # built database read by the site's build
├── profiles.yml            # dbt profile
├── pyproject.toml          # uv-managed deps
├── uv.lock
└── progress.md             # phase-by-phase build log
```

---

## Tech stack

| Layer | Tool | Version |
|-------|------|---------|
| Package manager | uv | latest |
| Database | DuckDB | 1.5.2 |
| Transform | dbt-core + dbt-duckdb | 1.11.10 / 1.10.1 |
| dbt packages | dbt-utils | 1.x |
| Site | Next.js (static export), React, Tailwind CSS | 16.5 / 19 / 4 |
| Charts and map | Recharts, MapLibre GL | — |
| Hosting | Vercel | — |
| Seed script | pandas | 3.0.3 |
| Tests | pytest | 9.2.0 |
| CI | GitHub Actions | — |
| Docs deploy | GitHub Pages | — |

---

## Setup

Requires [uv](https://docs.astral.sh/uv/); it installs Python 3.11 from `.python-version`.

```bash
git clone https://github.com/radisahussein/transjakarta_datavault.git
cd transjakarta_datavault

uv sync
uv run python scripts/load_raw.py
uv run dbt deps --project-dir datavault_dbt --profiles-dir .
uv run dbt build --project-dir datavault_dbt --profiles-dir .
uv run pytest tests/ -v


cd web && pnpm install && pnpm build && pnpm test   # needs Node 22; pnpm dev serves http://localhost:3000
```

The raw CSV is committed. To download it again, put a Kaggle token in `~/.kaggle/access_token` and run `uv run python scripts/download_data.py`.

dbt docs: `uv run dbt docs generate --project-dir datavault_dbt --profiles-dir .`, then `uv run dbt docs serve --project-dir datavault_dbt --profiles-dir .`.

---

## Tests

| Suite | Count | What it covers |
|-------|-------|----------------|
| `dbt build` data tests | 44 (43 pass, 1 warn) | not_null, unique, accepted_values, unique combinations and ranges on every layer |
| `test_phase1.py` | 7 | raw CSV, seeds and config files |
| `test_phase2.py` | 2 | stop and corridor counts |
| `test_phase3.py` | 4 | trip, complete-trip and corridor counts; daily total equals trip count |
| `test_go_live.py` | 7 | the go-live script against stand-in Vercel and Cloudflare APIs: order of writes, and that it stops before any write when a check fails |
| `web` (vitest) | 4 | the built page shows Unique riders equal to the distinct cards with all four sections; day averages, fare shares and peak slots |

Known warning: `not_null_int_trips_enriched_tap_in_stop_id` — 28 trips whose stop cannot be recovered from coordinates.

**CI** (`ci.yml`, every push and PRs to `main` and `stage`): `uv sync --locked` → load raw → `dbt deps` → `dbt build` → `pytest` → compare every mart with the committed `datavault.duckdb`. A second job installs and builds `web/` and runs its tests, so a mart change that breaks the site fails the checks.
**Docs** (`docs.yml`, push to `main`): same build, then `dbt docs generate` and deploy to GitHub Pages.

---

## Future improvements

- Incremental models for multi-month data, keyed on `trip_date`
- A date range filter on the site
- SQLFluff linting in CI
- A source column contract, so a renamed upstream column fails the build instead of being dropped
- `dbt source freshness` once ingestion is scheduled
