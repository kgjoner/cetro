INSERT INTO preferences (key, value)
VALUES ('done_retention_period', ?1)
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
