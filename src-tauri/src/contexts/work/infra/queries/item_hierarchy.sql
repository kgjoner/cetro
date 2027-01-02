WITH RECURSIVE hierarchy(id, depth) AS (
    SELECT parent_id, 1
    FROM items
    WHERE id = ?1 AND parent_id IS NOT NULL
    UNION ALL
    SELECT i.parent_id, h.depth + 1
    FROM items i
    JOIN hierarchy h ON i.id = h.id
    WHERE i.parent_id IS NOT NULL
)
SELECT i.id, i.item_type, i.title, i.status, i.description,
       i.start_date, i.due_date, i.target_date, i.created_at,
       i.updated_at, i.completed_at, i.priority, i.color, i.parent_id
FROM hierarchy h
JOIN items i ON i.id = h.id
ORDER BY h.depth DESC, i.id ASC;
