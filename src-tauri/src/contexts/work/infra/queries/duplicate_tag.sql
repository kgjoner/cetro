SELECT EXISTS(
    SELECT 1
    FROM tags
    WHERE id <> ?1 AND LOWER(TRIM(name)) = LOWER(TRIM(?2))
);
