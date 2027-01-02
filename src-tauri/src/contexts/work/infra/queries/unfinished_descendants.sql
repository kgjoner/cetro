WITH RECURSIVE descendants(id, status) AS (
    SELECT id, status FROM items WHERE parent_id = ?1
    UNION ALL
    SELECT i.id, i.status
    FROM items i
    JOIN descendants d ON i.parent_id = d.id
)
SELECT EXISTS(
    SELECT 1
    FROM descendants
    WHERE status NOT IN ('Done', 'Canceled')
);
