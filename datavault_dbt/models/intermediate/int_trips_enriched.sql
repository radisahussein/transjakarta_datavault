WITH trips AS (
    SELECT * FROM {{ ref('stg_transactions') }}
),

stops AS (
    SELECT stop_id, lat, lon FROM {{ ref('stg_stops') }}
),

corridors AS (
    SELECT corridor_id, corridor_name FROM {{ ref('stg_corridors') }}
),

joined AS (
    SELECT
        t.* EXCLUDE (tap_in_stop_id, corridor_name),
        c.corridor_name,
        COALESCE(t.tap_in_stop_id, s.stop_id) AS tap_in_stop_id
    FROM trips t
    LEFT JOIN stops s ON t.tap_in_lat = s.lat AND t.tap_in_lon = s.lon
    LEFT JOIN corridors c ON t.corridor_id = c.corridor_id
),

enriched AS (
    SELECT
        transaction_id,
        card_id,
        card_bank,
        card_sex,
        birth_year,
        age_years,
        corridor_id,
        corridor_name,
        direction,
        tap_in_stop_id,
        tap_in_stop_name,
        tap_in_lat,
        tap_in_lon,
        tap_in_seq,
        tap_in_time,
        tap_out_stop_id,
        tap_out_stop_name,
        tap_out_lat,
        tap_out_lon,
        tap_out_seq,
        tap_out_time,
        pay_amount,
        has_tap_out,

        -- temporal features
        CAST(tap_in_time AS DATE)                                           AS trip_date,
        EXTRACT(HOUR FROM tap_in_time)                                      AS hour_of_day,
        ISODOW(tap_in_time)                                                 AS day_of_week,

        -- NULL tap-out inputs give NULL duration and distance
        ROUND(DATE_DIFF('second', tap_in_time, tap_out_time) / 60.0, 1)      AS duration_min,

        ROUND(
            2 * 6371 * ASIN(SQRT(
                POWER(SIN(RADIANS(tap_out_lat - tap_in_lat) / 2), 2) +
                COS(RADIANS(tap_in_lat)) * COS(RADIANS(tap_out_lat)) *
                POWER(SIN(RADIANS(tap_out_lon - tap_in_lon) / 2), 2)
            )), 3)                                                          AS distance_km

    FROM joined
)

SELECT * FROM enriched
