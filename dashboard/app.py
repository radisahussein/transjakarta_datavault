from pathlib import Path

import duckdb
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

REPO_ROOT = Path(__file__).parent.parent
DB_PATH = REPO_ROOT / "datavault.duckdb"

DAY_LABELS = {1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun"}
FARE_TIERS = {0: "Free", 3500: "Rp 3,500", 20000: "Rp 20,000"}
FIRST_FULL_DAY = pd.Timestamp("2023-04-03")
ALL_CORRIDORS = "All corridors"


@st.cache_data
def query(sql):
    with duckdb.connect(str(DB_PATH), read_only=True) as con:
        return con.sql(sql).df()


def fmt_idr(v):
    b = v / 1_000_000_000
    if b >= 1:
        return f"Rp {b:.2f}B"
    m = v / 1_000_000
    return f"Rp {m:.1f}M"


def chart(fig, height):
    fig.update_layout(
        height=height,
        margin=dict(l=0, r=0, t=10, b=0),
        legend=dict(title_text="", orientation="h", yanchor="bottom", y=1, x=0),
    )
    # Plotly's toolbar sits over the top of the plot, covering the tallest bar or, on a phone, the legend
    st.plotly_chart(fig, config={"displayModeBar": False})


def table_height(rows):
    # st.dataframe draws 35 px rows plus a header row; set explicitly to show every row unscrolled
    return 35 * (rows + 1) + 3


st.set_page_config(
    page_title="TransJakarta ridership",
    page_icon=":material/directions_bus:",
    layout="wide",
)

st.title("TransJakarta ridership, April 2023")
st.caption(
    "Simulated tap-in and tap-out records on TransJakarta's real routes and stops, "
    "modelled with dbt and DuckDB. "
    "[Source code](https://github.com/radisahussein/transjakarta_datavault) · "
    "[dbt docs and lineage](https://radisahussein.github.io/transjakarta_datavault/)"
)

kpis = query("SELECT * FROM main_marts.mart_kpis").iloc[0]
daily = query("""
    SELECT
        trip_date,
        SUM(total_trips) AS total_trips,
        CASE WHEN ISODOW(trip_date) >= 6 THEN 'Weekend' ELSE 'Weekday' END AS day_type
    FROM main_marts.mart_daily_ridership
    GROUP BY trip_date
    ORDER BY trip_date
""")
corridors = query("SELECT * FROM main_marts.mart_corridor_stats ORDER BY total_trips DESC")
corridors["label"] = corridors["corridor_id"] + " · " + corridors["corridor_name"]
stops = query("SELECT * FROM main_marts.mart_stop_performance ORDER BY total_boardings DESC")
surge = query("SELECT * FROM main_marts.mart_surge_analysis")

k1, k2, k3, k4 = st.columns(4)
k1.metric("Trips", f"{kpis['total_trips']:,.0f}")
k2.metric("Unique riders", f"{kpis['unique_riders']:,.0f}")
k3.metric("Revenue", fmt_idr(kpis["total_revenue"]))
k4.metric("Corridors", f"{kpis['active_corridors']:,.0f}")

with st.expander("About the data"):
    st.markdown(
        """
Source: [Transjakarta - Public Transportation Transaction](https://www.kaggle.com/datasets/dikisahkan/transjakarta-transportation-transaction)
on Kaggle (CC0), April 1–30, 2023. Its routes and stops come from TransJakarta's public GTFS feed;
the trips were generated with Python's Faker library, so read the patterns as a demonstration
of the pipeline, not as real travel.

- 6,980 of 189,500 raw rows have no corridor ID and are dropped.
- Trips without a tap-out time count as incomplete.
- Fares are flat per corridor: free, Rp 3,500 or Rp 20,000. 5 corridors (3,602 trips) have no fare recorded.
- April 1 and 2 are partial days, with 48 and 57 trips.
- 28 trips have no tap-in stop ID even after matching stop coordinates, so the Stops tab leaves them out.
"""
    )

ridership_tab, fares_tab, stops_tab, peaks_tab = st.tabs(
    ["Ridership", "Fares and corridors", "Stops", "Peak hours"]
)

with ridership_tab:
    st.subheader("Daily trips")
    fig = px.bar(
        daily,
        x="trip_date",
        y="total_trips",
        color="day_type",
        category_orders={"day_type": ["Weekday", "Weekend"]},
        labels={"trip_date": "Date", "total_trips": "Trips", "day_type": "Day"},
    )
    fig.add_vrect(
        x0=daily["trip_date"].min() - pd.Timedelta(hours=12),
        x1=FIRST_FULL_DAY - pd.Timedelta(hours=12),
        fillcolor="gray",
        opacity=0.15,
        line_width=0,
        annotation_text="Partial data",
        annotation_position="top left",
    )
    fig.update_yaxes(tickformat=",")
    chart(fig, 320)
    full_days = daily[daily["trip_date"] >= FIRST_FULL_DAY].groupby("day_type")["total_trips"].mean()
    st.caption(
        f"Weekdays average {full_days['Weekday']:,.0f} trips and weekends {full_days['Weekend']:,.0f}, "
        f"counting full days from {FIRST_FULL_DAY:%B} {FIRST_FULL_DAY.day}."
    )

    st.subheader("Top 10 corridors by trips")
    fig = px.bar(
        corridors.head(10),
        x="total_trips",
        y="label",
        orientation="h",
        labels={"total_trips": "Trips", "label": "Corridor"},
    )
    fig.update_yaxes(type="category", autorange="reversed", title=None)
    fig.update_xaxes(tickformat=",")
    chart(fig, 400)
    completion = corridors["completion_rate_pct"]
    st.caption(
        f"Every corridor records a tap-out on {completion.min():.1f}–{completion.max():.1f}% of trips."
    )

with fares_tab:
    col_a, col_b = st.columns(2)
    with col_a:
        st.subheader("Who pays")
        tier = corridors["fare_idr"].map(FARE_TIERS).fillna("Not recorded").rename("Fare")
        pays = corridors.groupby(tier)[["total_trips", "total_revenue"]].sum(min_count=1)
        pays = (pays / pays.sum()).reindex([*FARE_TIERS.values(), "Not recorded"])
        pays.columns = ["Share of trips", "Share of revenue"]
        fig = px.bar(pays, barmode="group")
        fig.update_traces(hovertemplate="%{x}: %{y:.1%}")
        fig.update_yaxes(tickformat=".0%", title=None)
        chart(fig, 400)
        st.caption(
            f"{pays.loc['Free', 'Share of trips']:.0%} of trips are free; "
            f"Rp 20,000 routes carry {pays.loc['Rp 20,000', 'Share of trips']:.1%} of trips "
            f"and {pays.loc['Rp 20,000', 'Share of revenue']:.1%} of revenue."
        )

    with col_b:
        st.subheader("Top 15 corridors by revenue")
        fig = px.bar(
            corridors.nlargest(15, "total_revenue"),
            x="corridor_id",
            y="total_revenue",
            hover_name="corridor_name",
            labels={"corridor_id": "Corridor", "total_revenue": "Revenue"},
        )
        fig.update_xaxes(type="category")
        fig.update_yaxes(tickprefix="Rp ", tickformat="~s", hoverformat=",.0f", title=None)
        chart(fig, 400)

    st.subheader("All corridors")
    st.dataframe(
        corridors,
        column_order=[
            "corridor_id", "corridor_name", "fare_idr", "total_trips", "completion_rate_pct",
            "unique_riders", "avg_distance_km", "avg_duration_min", "total_revenue",
        ],
        column_config={
            "corridor_id": "ID",
            "corridor_name": "Name",
            "fare_idr": st.column_config.NumberColumn("Fare (Rp)", format="localized"),
            "total_trips": st.column_config.NumberColumn("Trips", format="localized"),
            "completion_rate_pct": st.column_config.NumberColumn("Completion %", format="%.1f"),
            "unique_riders": st.column_config.NumberColumn("Riders", format="localized"),
            "avg_distance_km": st.column_config.NumberColumn("Avg km", format="%.1f"),
            "avg_duration_min": st.column_config.NumberColumn("Avg min", format="%.1f"),
            "total_revenue": st.column_config.NumberColumn("Revenue (Rp)", format="localized"),
        },
        hide_index=True,
    )

with stops_tab:
    st.subheader("Where riders board")
    fig = px.scatter_map(
        stops,
        lat="lat",
        lon="lon",
        size="total_boardings",
        color="corridors_served",
        hover_name="stop_name",
        hover_data={"lat": False, "lon": False},
        labels={"total_boardings": "Boardings", "corridors_served": "Corridors served"},
        # The Carto basemap stays light in both themes; the theme's ramp would fade its low or high end into it
        color_continuous_scale=["#60b4ff", "#004280"],
        zoom=10,
        center={"lat": -6.21, "lon": 106.85},
        map_style="carto-positron",
    )
    chart(fig, 520)
    st.caption(
        f"Each circle is one of {len(stops):,} stops, sized by boardings "
        "and coloured by how many corridors serve it."
    )

    busiest = stops.head(20)
    col_a, col_b = st.columns(2)
    with col_a:
        st.subheader("Interchanges draw riders")
        by_corridors = stops.groupby("corridors_served")["total_boardings"].agg(["mean", "size"])
        fig = px.bar(
            by_corridors,
            y="mean",
            hover_data={"size": True},
            labels={
                "corridors_served": "Corridors served",
                "mean": "Average boardings",
                "size": "Stops",
            },
        )
        fig.update_xaxes(dtick=1)
        fig.update_yaxes(hoverformat=",.0f")
        chart(fig, table_height(len(busiest)))
        avg = by_corridors["mean"]
        st.caption(
            f"Stops served by {avg.idxmax()} corridors average {avg.max():,.0f} boardings, "
            f"{avg.max() / avg.loc[1]:.0f} times a stop on a single corridor."
        )

    with col_b:
        st.subheader("Busiest stops")
        st.dataframe(
            busiest,
            column_order=["stop_name", "total_boardings", "corridors_served"],
            column_config={
                "stop_name": "Stop",
                "total_boardings": st.column_config.NumberColumn("Boardings", format="localized"),
                "corridors_served": "Corridors served",
            },
            hide_index=True,
            height=table_height(len(busiest)),
        )

with peaks_tab:
    names = dict(zip(corridors["corridor_id"], corridors["label"]))
    selected = st.selectbox(
        "Corridor",
        [ALL_CORRIDORS, *sorted(surge["corridor_id"].unique())],
        format_func=lambda c: names.get(c, c),
        width=420,
    )
    slots = surge if selected == ALL_CORRIDORS else surge[surge["corridor_id"] == selected]
    trips = (
        slots.pivot_table(index="day_of_week", columns="hour_of_day", values="trip_count", aggfunc="sum")
        .reindex(index=list(DAY_LABELS), columns=sorted(surge["hour_of_day"].unique()))
        .fillna(0)
        .astype(int)
        .rename(index=DAY_LABELS, columns=lambda h: f"{h:02d}:00")
    )
    # Same baseline as mart_surge_analysis: the mean over every day-hour slot, empty ones included
    demand = trips / trips.to_numpy().mean()

    st.subheader("Demand by day and hour")
    fig = go.Figure(
        go.Heatmap(
            z=demand.to_numpy(),
            x=demand.columns,
            y=demand.index,
            colorbar_title_text="Demand index",
            hovertemplate="%{y} %{x}<br>Demand index %{z:.2f}<extra></extra>",
        )
    )
    fig.update_yaxes(autorange="reversed")
    chart(fig, 360)
    st.caption("A demand index of 1.0 is an average operating hour for this selection; 2.0 is twice as busy.")

    # Wider chart column so all 17 hour labels fit unrotated
    col_a, col_b = st.columns([3, 2])
    with col_a:
        st.subheader("Trips by hour")
        hourly = trips.sum()
        fig = px.bar(x=hourly.index, y=hourly.to_numpy(), labels={"x": "Hour", "y": "Trips"})
        fig.update_xaxes(tickangle=0)
        fig.update_yaxes(tickformat=",")
        chart(fig, table_height(10))
        busiest_hours = hourly.nlargest(2)
        st.caption(
            f"{' and '.join(sorted(busiest_hours.index))} carry "
            f"{busiest_hours.sum() / hourly.sum():.1%} of trips."
        )

    with col_b:
        st.subheader("Top 10 peak slots")
        peak = (
            pd.DataFrame({"Trips": trips.stack(), "Demand index": demand.stack()})
            .rename_axis(["Day", "Hour"])
            .nlargest(10, "Trips")
            .reset_index()
        )
        st.dataframe(
            peak,
            column_config={
                "Trips": st.column_config.NumberColumn(format="localized"),
                "Demand index": st.column_config.NumberColumn(format="%.2f"),
            },
            hide_index=True,
            height=table_height(10),
        )
