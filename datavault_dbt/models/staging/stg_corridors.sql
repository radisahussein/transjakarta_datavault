SELECT
    corridor_id,
    corridor_name
FROM {{ ref('corridors') }}
