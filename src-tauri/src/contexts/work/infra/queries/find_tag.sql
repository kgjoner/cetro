SELECT id, removed_at
FROM tags
WHERE LOWER(TRIM(name)) = LOWER(TRIM(?1));
