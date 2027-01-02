SELECT id, item_type, title, status, description, start_date, due_date,
       target_date, created_at, updated_at, completed_at, priority, color, parent_id
FROM items
WHERE (?1 = '' OR LOWER(title) LIKE '%' || LOWER(?1) || '%')
  AND (?2 = '' OR item_type = ?2)
ORDER BY updated_at DESC, id DESC
LIMIT ?3;
