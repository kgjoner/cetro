ALTER TABLE items ADD COLUMN completed_at TEXT;
UPDATE items SET completed_at = updated_at WHERE status IN ('Done', 'Canceled');

CREATE TABLE preferences (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
INSERT INTO preferences (key, value) VALUES ('done_retention_period', 'week');

PRAGMA user_version = 2;
