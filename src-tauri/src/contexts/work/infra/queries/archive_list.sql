SELECT id, item_type, title, status, description, start_date, due_date,
       target_date, created_at, updated_at, completed_at, priority, color, parent_id
FROM items
WHERE status IN ('Done', 'Canceled')
  AND (?1 = '' OR status = ?1)
  AND (?2 = '' OR item_type = ?2)
  AND (?3 = '' OR LOWER(title) LIKE '%' || LOWER(?3) || '%')
ORDER BY updated_at DESC, id DESC
LIMIT ?4 OFFSET ?5;
