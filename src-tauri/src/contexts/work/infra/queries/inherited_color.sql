WITH RECURSIVE ancestors(id, parent_id, color) AS (
    SELECT id, parent_id, color
    FROM items
    WHERE id = (SELECT parent_id FROM items WHERE id = ?1)
    UNION ALL
    SELECT i.id, i.parent_id, i.color
    FROM items i
    JOIN ancestors a ON i.id = a.parent_id
)
SELECT color
FROM ancestors
WHERE color IS NOT NULL
LIMIT 1;
