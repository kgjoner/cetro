UPDATE tags
SET removed_at = NULL, updated_at = ?1
WHERE id = ?2;
