UPDATE items
SET item_type = ?1, title = ?2, status = ?3, description = ?4,
    start_date = ?5, due_date = ?6, target_date = ?7, updated_at = ?8,
    priority = ?9, color = ?10, parent_id = ?11, completed_at = ?12
WHERE id = ?13;
