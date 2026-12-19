WITH trips AS (
    SELECT * FROM {{ ref('int_trips_enriched') }}
)

SELECT
    corridor_id,
    corridor_name,
    MAX(pay_amount)                                         AS fare_idr,
    COUNT(*)                                                AS total_trips,
    COUNT(*) FILTER (WHERE has_tap_out)                     AS complete_trips,
    ROUND(
        100.0 * COUNT(*) FILTER (WHERE has_tap_out)
        / COUNT(*), 2)                           AS completion_rate_pct,
    COUNT(DISTINCT card_id)                                 AS unique_riders,
    SUM(pay_amount)                                         AS total_revenue,
    ROUND(AVG(distance_km), 3) AS avg_distance_km,
    ROUND(AVG(duration_min), 1) AS avg_duration_min
FROM trips
GROUP BY corridor_id, corridor_name
ORDER BY total_trips DESC
