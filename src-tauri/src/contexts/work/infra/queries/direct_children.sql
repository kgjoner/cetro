SELECT id, item_type, title, status, description, start_date, due_date,
       target_date, created_at, updated_at, completed_at, priority, color, parent_id
FROM items
WHERE parent_id = ?1
ORDER BY created_at ASC, id ASC;
