SELECT t.id, t.name, t.color, t.removed_at, t.created_at, t.updated_at,
       (SELECT COUNT(*)
        FROM work_item_tags wit
        JOIN items i ON i.id = wit.work_item_id
        WHERE wit.tag_id = t.id
          AND i.status NOT IN ('Done', 'Canceled')),
       (SELECT COUNT(*)
        FROM work_item_tags wit
        JOIN items i ON i.id = wit.work_item_id
        WHERE wit.tag_id = t.id
          AND i.status IN ('Done', 'Canceled'))
FROM tags t
WHERE t.id = ?1;
