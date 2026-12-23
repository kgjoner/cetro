CREATE TABLE tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK (name = trim(name) AND length(name) > 0),
    color CHAR(7) CHECK (
        color IS NULL
        OR (
            length(color) = 7
            AND color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'
        )
    ),
    removed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX tags_name_unique ON tags (LOWER(TRIM(name)));

CREATE TABLE work_item_tags (
    work_item_id INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    PRIMARY KEY (work_item_id, tag_id)
);

CREATE INDEX work_item_tags_tag ON work_item_tags (tag_id);

PRAGMA user_version = 6;
