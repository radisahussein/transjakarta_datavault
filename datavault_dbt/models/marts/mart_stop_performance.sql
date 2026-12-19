SELECT
    tap_in_stop_id                  AS stop_id,
    tap_in_stop_name                AS stop_name,
    tap_in_lat                      AS lat,
    tap_in_lon                      AS lon,
    COUNT(*)                        AS total_boardings,
    COUNT(DISTINCT corridor_id)     AS corridors_served
FROM {{ ref('int_trips_enriched') }}
WHERE tap_in_stop_id IS NOT NULL
GROUP BY 1, 2, 3, 4
ORDER BY total_boardings DESC
