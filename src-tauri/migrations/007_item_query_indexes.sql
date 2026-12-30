CREATE INDEX items_status_updated ON items (status, updated_at DESC, id DESC);
CREATE INDEX items_type_status_updated ON items (item_type, status, updated_at DESC, id DESC);
CREATE INDEX items_status_completed ON items (status, completed_at DESC, id DESC);
CREATE INDEX items_type_title_nocase ON items (item_type, title COLLATE NOCASE);

PRAGMA user_version = 7;
