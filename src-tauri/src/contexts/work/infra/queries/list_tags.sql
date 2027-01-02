SELECT t.id, t.name, t.color, t.removed_at, t.created_at, t.updated_at,
       COALESCE(SUM(CASE WHEN i.status NOT IN ('Done', 'Canceled') THEN 1 ELSE 0 END), 0),
       COALESCE(SUM(CASE WHEN i.status IN ('Done', 'Canceled') THEN 1 ELSE 0 END), 0)
FROM tags t
LEFT JOIN work_item_tags wit ON wit.tag_id = t.id
LEFT JOIN items i ON i.id = wit.work_item_id
GROUP BY t.id
ORDER BY LOWER(TRIM(t.name)), t.id;
