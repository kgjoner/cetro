SELECT wit.work_item_id, t.id, t.name, t.color, t.removed_at,
       t.created_at, t.updated_at,
       COALESCE((
           SELECT COUNT(*)
           FROM work_item_tags wit2
           JOIN items i2 ON i2.id = wit2.work_item_id
           WHERE wit2.tag_id = t.id
             AND i2.status NOT IN ('Done', 'Canceled')
       ), 0),
       COALESCE((
           SELECT COUNT(*)
           FROM work_item_tags wit3
           JOIN items i3 ON i3.id = wit3.work_item_id
           WHERE wit3.tag_id = t.id
             AND i3.status IN ('Done', 'Canceled')
       ), 0)
FROM tags t
JOIN work_item_tags wit ON wit.tag_id = t.id
WHERE wit.work_item_id IN ({placeholders})
ORDER BY wit.work_item_id, LOWER(TRIM(t.name)), t.id;
