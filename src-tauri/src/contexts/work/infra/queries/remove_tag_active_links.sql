DELETE FROM work_item_tags
WHERE tag_id = ?1
  AND work_item_id IN (
      SELECT id FROM items WHERE status NOT IN ('Done', 'Canceled')
  );
