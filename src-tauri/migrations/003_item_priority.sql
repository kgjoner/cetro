ALTER TABLE items
ADD COLUMN priority TEXT CHECK (
  priority IS NULL
  OR priority IN ('highest', 'high', 'medium', 'low', 'lowest')
);

PRAGMA user_version = 3;
