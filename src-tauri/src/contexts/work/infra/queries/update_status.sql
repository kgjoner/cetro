UPDATE items
SET status = ?1, updated_at = ?2, completed_at = NULL
WHERE id = ?3;
