WITH trips AS (
    SELECT * FROM {{ ref('int_trips_enriched') }}
),

hourly_counts AS (
    SELECT
        corridor_id,
        day_of_week,
        hour_of_day,
        COUNT(*)                AS trip_count
    FROM trips
    GROUP BY corridor_id, day_of_week, hour_of_day
),

corridor_avg AS (
    SELECT
        corridor_id,
        SUM(trip_count) / (SELECT COUNT(DISTINCT (day_of_week, hour_of_day)) FROM trips) AS avg_hourly_trips
    FROM hourly_counts
    GROUP BY 1
),

indexed AS (
    SELECT
        h.corridor_id,
        h.day_of_week,
        h.hour_of_day,
        h.trip_count,
        ROUND(h.trip_count::DOUBLE / c.avg_hourly_trips, 3) AS demand_index
    FROM hourly_counts h
    JOIN corridor_avg c USING (corridor_id)
)

SELECT * FROM indexed
ORDER BY demand_index DESC
