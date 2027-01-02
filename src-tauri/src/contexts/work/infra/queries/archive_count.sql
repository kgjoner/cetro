SELECT COUNT(*)
FROM items
WHERE status IN ('Done', 'Canceled')
  AND (?1 = '' OR status = ?1)
  AND (?2 = '' OR item_type = ?2)
  AND (?3 = '' OR LOWER(title) LIKE '%' || LOWER(?3) || '%');
