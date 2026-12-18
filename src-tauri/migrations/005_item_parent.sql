ALTER TABLE items
ADD COLUMN parent_id INTEGER REFERENCES items (id) ON DELETE SET NULL;

CREATE INDEX items_parent_id ON items (parent_id);

CREATE TRIGGER validate_item_parent_insert
BEFORE INSERT ON items WHEN NEW.parent_id IS NOT NULL
BEGIN
SELECT
  CASE
    WHEN (
      SELECT
        CASE item_type
          WHEN 'Goal' THEN 0
          WHEN 'Area' THEN 1
          WHEN 'Project' THEN 2
          WHEN 'Initiative' THEN 3
          WHEN 'Task' THEN 4
        END
      FROM
        items
      WHERE
        id = NEW.parent_id
    ) >= (
      CASE NEW.item_type
        WHEN 'Goal' THEN 0
        WHEN 'Area' THEN 1
        WHEN 'Project' THEN 2
        WHEN 'Initiative' THEN 3
        WHEN 'Task' THEN 4
      END
    ) THEN RAISE (
      ABORT,
      'Parent must have a superior item type.'
    )
  END;

END;

CREATE TRIGGER validate_item_parent_update
BEFORE UPDATE OF parent_id,
item_type ON items WHEN NEW.parent_id IS NOT NULL
BEGIN
SELECT
  CASE
    WHEN NEW.parent_id = NEW.id THEN RAISE (
      ABORT,
      'An item cannot be its own parent.'
    )
  END;

SELECT
  CASE
    WHEN (
      SELECT
        CASE item_type
          WHEN 'Goal' THEN 0
          WHEN 'Area' THEN 1
          WHEN 'Project' THEN 2
          WHEN 'Initiative' THEN 3
          WHEN 'Task' THEN 4
        END
      FROM
        items
      WHERE
        id = NEW.parent_id
    ) >= (
      CASE NEW.item_type
        WHEN 'Goal' THEN 0
        WHEN 'Area' THEN 1
        WHEN 'Project' THEN 2
        WHEN 'Initiative' THEN 3
        WHEN 'Task' THEN 4
      END
    ) THEN RAISE (
      ABORT,
      'Parent must have a superior item type.'
    )
  END;

SELECT
  CASE
    WHEN EXISTS (
      WITH RECURSIVE
        descendants (id) AS (
          SELECT
            id
          FROM
            items
          WHERE
            parent_id = NEW.id
          UNION ALL
          SELECT
            items.id
          FROM
            items
            JOIN descendants ON items.parent_id = descendants.id
        )
      SELECT
        1
      FROM
        descendants
      WHERE
        id = NEW.parent_id
    ) THEN RAISE (
      ABORT,
      'Parent relation cannot form a cycle.'
    )
  END;

END;

PRAGMA user_version = 5;
