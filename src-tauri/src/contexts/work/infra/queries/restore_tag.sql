UPDATE tags
SET removed_at = NULL,
    color = CASE WHEN ?1 THEN ?2 ELSE color END,
    updated_at = ?3
WHERE id = ?4;
