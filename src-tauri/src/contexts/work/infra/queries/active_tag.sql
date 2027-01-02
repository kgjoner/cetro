SELECT EXISTS(
    SELECT 1
    FROM tags
    WHERE id = ?1 AND removed_at IS NULL
);
