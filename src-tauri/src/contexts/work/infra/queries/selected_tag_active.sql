SELECT EXISTS(
    SELECT 1
    FROM tags t
    WHERE t.id = ?1
      AND (
          t.removed_at IS NULL
          OR EXISTS (
              SELECT 1
              FROM work_item_tags wit
              WHERE wit.tag_id = t.id AND wit.work_item_id = ?2
          )
      )
);
