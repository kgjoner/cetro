CREATE TABLE items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_type TEXT NOT NULL CHECK (item_type IN ('Goal', 'Area', 'Project', 'Initiative', 'Task')),
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    status TEXT NOT NULL CHECK (
        status IN ('Backlog', 'Done', 'Canceled')
        OR (item_type = 'Task' AND status IN ('To Do', 'Execution', 'Validation'))
        OR (item_type = 'Initiative' AND status IN ('Refinement', 'Execution', 'Validation'))
        OR (item_type IN ('Goal', 'Area', 'Project') AND status IN ('Active', 'Suspended'))
    ),
    description TEXT NOT NULL DEFAULT '',
    start_date TEXT,
    due_date TEXT,
    target_date TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX items_type_creation ON items (item_type, created_at, id);
PRAGMA user_version = 1;
