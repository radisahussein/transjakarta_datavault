SELECT
    trip_date,
    corridor_id,
    COUNT(*)            AS total_trips,
    SUM(pay_amount)     AS total_revenue
FROM {{ ref('int_trips_enriched') }}
GROUP BY 1, 2
ORDER BY 1, 2
