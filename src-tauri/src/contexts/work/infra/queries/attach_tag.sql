INSERT INTO work_item_tags (work_item_id, tag_id)
VALUES (?1, ?2)
ON CONFLICT(work_item_id, tag_id) DO NOTHING;
