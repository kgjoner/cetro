INSERT INTO items (
    item_type, title, status, description, start_date, due_date, target_date,
    created_at, updated_at, completed_at, priority, color, parent_id
)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13);
