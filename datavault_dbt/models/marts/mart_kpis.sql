SELECT
    COUNT(*)                     AS total_trips,
    COUNT(DISTINCT card_id)      AS unique_riders,
    SUM(pay_amount)              AS total_revenue,
    COUNT(DISTINCT corridor_id)  AS active_corridors
FROM {{ ref('int_trips_enriched') }}
