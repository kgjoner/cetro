use rusqlite::{params, Connection, OptionalExtension};

use crate::{AppError, ChangedParent, Item, ItemInput, ItemStatus, ItemType};

pub(crate) struct Repository {
    connection: Connection,
}

impl Repository {
    pub(crate) fn snapshot(&self, path: &std::path::Path) -> Result<(), AppError> {
        let path = path
            .to_str()
            .ok_or_else(|| AppError::Invalid("The path must be valid Unicode.".into()))?;
        self.connection.execute("VACUUM INTO ?1", [path])?;
        Ok(())
    }

    pub(crate) fn initialize(connection: Connection) -> Result<Self, AppError> {
        let version: i64 = connection.pragma_query_value(None, "user_version", |row| row.get(0))?;
        if version < 1 {
            connection.execute_batch(include_str!("../migrations/001_create_items.sql"))?;
        }
        if version < 2 {
            connection.execute_batch(include_str!(
                "../migrations/002_completed_items_and_preferences.sql"
            ))?;
        }
        if version < 3 {
            connection.execute_batch(include_str!("../migrations/003_item_priority.sql"))?;
        }
        if version < 4 {
            connection.execute_batch(include_str!("../migrations/004_item_color.sql"))?;
        }
        if version < 5 {
            connection.execute_batch(include_str!("../migrations/005_item_parent.sql"))?;
        }
        Ok(Self { connection })
    }

    pub(crate) fn list_items(&self, item_type: ItemType) -> Result<Vec<Item>, AppError> {
        let mut statement = self.connection.prepare(
            "SELECT id, item_type, title, status, description, start_date, due_date, target_date, created_at, updated_at, completed_at, priority, color, parent_id
             FROM items WHERE item_type = ?1 ORDER BY created_at ASC, id ASC",
        )?;
        let rows = statement.query_map([item_type.as_str()], row_to_item)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
    }

    pub(crate) fn create_item(
        &self,
        input: &ItemInput,
        title: &str,
        timestamp: &str,
    ) -> Result<Item, AppError> {
        let input = with_execution_dates(input);
        let transaction = self.connection.unchecked_transaction()?;
        self.validate_hierarchy(None, &input)?;
        self.connection.execute(
            "INSERT INTO items (item_type, title, status, description, start_date, due_date, target_date, created_at, updated_at, completed_at, priority, color, parent_id)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, CASE WHEN ?3 IN ('Done', 'Canceled') THEN ?8 ELSE NULL END, ?9, ?10, ?11)",
            params![
                input.item_type.as_str(), title, input.status.as_str(), input.description,
                input.start_date, input.due_date, input.target_date, timestamp, input.priority.map(|p| p.as_str()), input.color, input.parent_id,
            ],
        )?;
        let id = self.connection.last_insert_rowid();
        let changes = self.promote_ancestors(&input, timestamp)?;
        let mut item = self.get_item(id)?.ok_or_else(|| {
            AppError::Initialization("The created item could not be read back.".into())
        })?;
        item.auto_changed_parents = changes;
        transaction.commit()?;
        Ok(item)
    }

    pub(crate) fn update_item(
        &self,
        id: i64,
        input: &ItemInput,
        title: &str,
        timestamp: &str,
    ) -> Result<Item, AppError> {
        let transaction = self.connection.unchecked_transaction()?;
        let original = self
            .get_item(id)?
            .ok_or_else(|| AppError::Invalid("This item no longer exists.".into()))?;
        let input = if original.status != input.status || original.item_type != input.item_type {
            with_execution_dates(input)
        } else {
            input.clone()
        };
        self.validate_hierarchy(Some(id), &input)?;
        if input.status != original.status && input.status.is_terminal() {
            let unfinished: bool = self.connection.query_row(
                "WITH RECURSIVE descendants(id, status) AS (
                    SELECT id, status FROM items WHERE parent_id = ?1
                    UNION ALL
                    SELECT i.id, i.status FROM items i JOIN descendants d ON i.parent_id = d.id
                ) SELECT EXISTS(SELECT 1 FROM descendants WHERE status NOT IN ('Done', 'Canceled'))",
                [id], |row| row.get(0),
            )?;
            if unfinished {
                return Err(AppError::Invalid(
                    "Finish or cancel all child items before marking this item Done or Canceled."
                        .into(),
                ));
            }
        }
        let changed = self.connection.execute(
            "UPDATE items SET item_type = ?1, title = ?2, status = ?3, description = ?4,
                start_date = ?5, due_date = ?6, target_date = ?7, updated_at = ?8, priority = ?9, color = ?10, parent_id = ?11,
                completed_at = CASE WHEN ?3 IN ('Done', 'Canceled') THEN
                    CASE WHEN status = ?3 THEN completed_at ELSE ?8 END ELSE NULL END WHERE id = ?12",
            params![
                input.item_type.as_str(),
                title,
                input.status.as_str(),
                input.description,
                input.start_date,
                input.due_date,
                input.target_date,
                timestamp,
                input.priority.map(|p| p.as_str()), input.color, input.parent_id, id,
            ],
        )?;
        if changed == 0 {
            return Err(AppError::Invalid("This item no longer exists.".into()));
        }
        let changes = if original.status != input.status || original.parent_id != input.parent_id {
            self.promote_ancestors(&input, timestamp)?
        } else {
            Vec::new()
        };
        let mut item = self.get_item(id)?.ok_or_else(|| {
            AppError::Initialization("The updated item could not be read back.".into())
        })?;
        item.auto_changed_parents = changes;
        transaction.commit()?;
        Ok(item)
    }

    fn promote_ancestors(
        &self,
        input: &ItemInput,
        timestamp: &str,
    ) -> Result<Vec<ChangedParent>, AppError> {
        let mut changes = Vec::new();
        if input.status == ItemStatus::Backlog || input.status.is_terminal() {
            return Ok(changes);
        }
        let mut parent_id = input.parent_id;
        while let Some(id) = parent_id {
            let parent = self
                .get_item(id)?
                .ok_or_else(|| AppError::Invalid("The parent item does not exist.".into()))?;
            if parent.status == ItemStatus::Backlog || parent.status.is_terminal() {
                let status = match parent.item_type {
                    ItemType::Initiative => ItemStatus::Refinement,
                    ItemType::Goal | ItemType::Area | ItemType::Project => ItemStatus::Active,
                    ItemType::Task => {
                        return Err(AppError::Invalid("A task cannot be a parent.".into()))
                    }
                };
                self.connection.execute(
                    "UPDATE items SET status = ?1, updated_at = ?2, completed_at = NULL WHERE id = ?3",
                    params![status.as_str(), timestamp, id],
                )?;
                changes.push(ChangedParent {
                    id,
                    title: parent.title,
                    status,
                });
            }
            parent_id = parent.parent_id;
        }
        Ok(changes)
    }

    fn validate_hierarchy(&self, id: Option<i64>, input: &ItemInput) -> Result<(), AppError> {
        if let Some(parent_id) = input.parent_id {
            if Some(parent_id) == id {
                return Err(AppError::Invalid(
                    "An item cannot be its own parent.".into(),
                ));
            }
            let parent = self
                .get_item(parent_id)?
                .ok_or_else(|| AppError::Invalid("The parent item does not exist.".into()))?;
            if parent.item_type.rank() >= input.item_type.rank() {
                return Err(AppError::Invalid(
                    "The parent must have a higher item type.".into(),
                ));
            }
        }
        if let Some(id) = id {
            let mut statement = self
                .connection
                .prepare("SELECT item_type FROM items WHERE parent_id = ?1")?;
            let children = statement.query_map([id], |row| row.get::<_, String>(0))?;
            for child in children {
                let child_type = child?.parse::<ItemType>()?;
                if input.item_type.rank() >= child_type.rank() {
                    return Err(AppError::Invalid(
                        "The item type must be higher than its children's types.".into(),
                    ));
                }
            }
        }
        Ok(())
    }

    fn get_item(&self, id: i64) -> Result<Option<Item>, AppError> {
        self.connection.query_row(
            "SELECT id, item_type, title, status, description, start_date, due_date, target_date, created_at, updated_at, completed_at, priority, color, parent_id
             FROM items WHERE id = ?1",
            [id],
            row_to_item,
        ).optional().map_err(AppError::from)
    }

    pub(crate) fn retention_period(&self) -> Result<String, AppError> {
        self.connection
            .query_row(
                "SELECT value FROM preferences WHERE key = 'done_retention_period'",
                [],
                |row| row.get(0),
            )
            .map_err(AppError::from)
    }

    pub(crate) fn set_retention_period(&self, period: &str) -> Result<(), AppError> {
        if !["day", "week", "twoWeeks", "month", "quarter"].contains(&period) {
            return Err(AppError::Invalid("Unknown done retention period.".into()));
        }
        self.connection.execute(
            "INSERT INTO preferences (key, value) VALUES ('done_retention_period', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [period],
        )?;
        Ok(())
    }
}

fn row_to_item(row: &rusqlite::Row<'_>) -> rusqlite::Result<Item> {
    let item_type: String = row.get(1)?;
    let status: String = row.get(3)?;
    Ok(Item {
        id: row.get(0)?,
        item_type: item_type.parse::<ItemType>().map_err(to_sql_error)?,
        title: row.get(2)?,
        status: status.parse::<ItemStatus>().map_err(to_sql_error)?,
        description: row.get(4)?,
        start_date: row.get(5)?,
        due_date: row.get(6)?,
        target_date: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
        completed_at: row.get(10)?,
        priority: row
            .get::<_, Option<String>>(11)?
            .map(|v| v.parse::<crate::ItemPriority>())
            .transpose()
            .map_err(to_sql_error)?,
        color: row.get(12)?,
        parent_id: row.get(13)?,
        auto_changed_parents: Vec::new(),
    })
}

fn with_execution_dates(input: &ItemInput) -> ItemInput {
    let mut input = input.clone();
    if input.item_type == ItemType::Task && input.status == ItemStatus::Execution {
        let today = chrono::Local::now()
            .date_naive()
            .format("%Y-%m-%d")
            .to_string();
        input.start_date.get_or_insert_with(|| today.clone());
        let due = input.due_date.get_or_insert(today).clone();
        input.target_date.get_or_insert(due);
    }
    input
}

fn to_sql_error(error: AppError) -> rusqlite::Error {
    rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(error))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn repository() -> Repository {
        Repository::initialize(Connection::open_in_memory().unwrap()).unwrap()
    }

    fn input(item_type: ItemType, title: &str, status: ItemStatus) -> ItemInput {
        ItemInput {
            item_type,
            title: title.into(),
            status,
            priority: None,
            color: None,
            parent_id: None,
            description: "A **Markdown** description".into(),
            start_date: Some("2026-12-01".into()),
            due_date: Some("2026-12-10".into()),
            target_date: Some("2026-12-15".into()),
        }
    }

    #[test]
    fn creates_and_lists_items_by_level_in_creation_order() {
        let repository = repository();
        let task = input(ItemType::Task, "First task", ItemStatus::Backlog);
        let created = repository
            .create_item(&task, "First task", "2026-12-13T12:00:00Z")
            .unwrap();
        let later = input(ItemType::Task, "Second task", ItemStatus::Execution);
        repository
            .create_item(&later, "Second task", "2026-12-14T12:00:00Z")
            .unwrap();
        let goal = input(ItemType::Goal, "A goal", ItemStatus::Active);
        repository
            .create_item(&goal, "A goal", "2026-12-14T12:00:00Z")
            .unwrap();

        let tasks = repository.list_items(ItemType::Task).unwrap();
        assert_eq!(tasks.len(), 2);
        assert_eq!(tasks[0].id, created.id);
        assert_eq!(tasks[0].title, "First task");
        assert_eq!(tasks[0].description, "A **Markdown** description");
        assert_eq!(tasks[0].start_date.as_deref(), Some("2026-12-01"));
        assert_eq!(tasks[0].due_date.as_deref(), Some("2026-12-10"));
        assert_eq!(tasks[0].target_date.as_deref(), Some("2026-12-15"));
        assert_eq!(tasks[0].created_at, "2026-12-13T12:00:00Z");
        assert_eq!(tasks[0].updated_at, tasks[0].created_at);
        assert_eq!(repository.list_items(ItemType::Goal).unwrap().len(), 1);
    }

    #[test]
    fn updates_fields_and_timestamp_without_changing_creation_time() {
        let repository = repository();
        let original = input(ItemType::Project, "Prototype", ItemStatus::Backlog);
        let created = repository
            .create_item(&original, "Prototype", "2026-12-13T12:00:00Z")
            .unwrap();
        let mut changed = input(ItemType::Project, "First release", ItemStatus::Active);
        changed.description = "Ready to validate".into();
        changed.due_date = None;

        let updated = repository
            .update_item(
                created.id,
                &changed,
                "First release",
                "2026-12-15T09:30:00Z",
            )
            .unwrap();
        assert_eq!(updated.title, "First release");
        assert_eq!(updated.status, ItemStatus::Active);
        assert_eq!(updated.description, "Ready to validate");
        assert_eq!(updated.due_date, None);
        assert_eq!(updated.created_at, "2026-12-13T12:00:00Z");
        assert_eq!(updated.updated_at, "2026-12-15T09:30:00Z");
    }

    #[test]
    fn enforces_parent_and_child_types_when_changing_type() {
        let repository = repository();
        let parent = input(ItemType::Area, "Area", ItemStatus::Backlog);
        let parent = repository.create_item(&parent, "Area", "now").unwrap();
        let mut middle = input(ItemType::Project, "Project", ItemStatus::Backlog);
        middle.parent_id = Some(parent.id);
        let middle_item = repository.create_item(&middle, "Project", "now").unwrap();
        let mut child = input(ItemType::Task, "Task", ItemStatus::Backlog);
        child.parent_id = Some(middle_item.id);
        repository.create_item(&child, "Task", "now").unwrap();
        middle.item_type = ItemType::Area;
        assert!(repository
            .update_item(middle_item.id, &middle, "Project", "later")
            .is_err());
        middle.item_type = ItemType::Task;
        assert!(repository
            .update_item(middle_item.id, &middle, "Project", "later")
            .is_err());
        middle.item_type = ItemType::Initiative;
        assert_eq!(
            repository
                .update_item(middle_item.id, &middle, "Project", "later")
                .unwrap()
                .item_type,
            ItemType::Initiative
        );
    }

    #[test]
    fn update_of_missing_item_returns_a_recoverable_error() {
        let repository = repository();
        let missing = input(ItemType::Task, "Missing", ItemStatus::Backlog);
        assert!(repository
            .update_item(42, &missing, "Missing", "2026-12-15T09:30:00Z")
            .is_err());
    }

    #[test]
    fn promotes_all_ancestors_and_reopens_terminal_parents() {
        let repository = repository();
        let goal = repository
            .create_item(
                &input(ItemType::Goal, "Goal", ItemStatus::Done),
                "Goal",
                "first",
            )
            .unwrap();
        let mut project = input(ItemType::Project, "Project", ItemStatus::Backlog);
        project.parent_id = Some(goal.id);
        let project = repository
            .create_item(&project, "Project", "second")
            .unwrap();
        let mut initiative = input(ItemType::Initiative, "Initiative", ItemStatus::Canceled);
        initiative.parent_id = Some(project.id);
        let initiative = repository
            .create_item(&initiative, "Initiative", "third")
            .unwrap();
        let mut task = input(ItemType::Task, "Task", ItemStatus::Backlog);
        task.parent_id = Some(initiative.id);
        let task_item = repository.create_item(&task, "Task", "fourth").unwrap();
        task.status = ItemStatus::ToDo;
        let updated = repository
            .update_item(task_item.id, &task, "Task", "fifth")
            .unwrap();
        assert_eq!(updated.auto_changed_parents.len(), 3);
        for (id, status) in [
            (goal.id, ItemStatus::Active),
            (project.id, ItemStatus::Active),
            (initiative.id, ItemStatus::Refinement),
        ] {
            let parent = repository.get_item(id).unwrap().unwrap();
            assert_eq!(parent.status, status);
            assert_eq!(parent.completed_at, None);
            assert_eq!(parent.updated_at, "fifth");
        }
        assert!(repository
            .update_item(task_item.id, &task, "Task", "sixth")
            .unwrap()
            .auto_changed_parents
            .is_empty());
    }

    #[test]
    fn blocks_terminal_status_until_all_descendants_are_terminal() {
        let repository = repository();
        let mut goal = input(ItemType::Goal, "Goal", ItemStatus::Active);
        let goal_item = repository.create_item(&goal, "Goal", "first").unwrap();
        let mut project = input(ItemType::Project, "Project", ItemStatus::Done);
        project.parent_id = Some(goal_item.id);
        let project = repository
            .create_item(&project, "Project", "second")
            .unwrap();
        let mut task = input(ItemType::Task, "Task", ItemStatus::Backlog);
        task.parent_id = Some(project.id);
        let task_item = repository.create_item(&task, "Task", "third").unwrap();
        for status in [ItemStatus::Done, ItemStatus::Canceled] {
            goal.status = status;
            assert!(repository
                .update_item(goal_item.id, &goal, "Goal", "fourth")
                .is_err());
            assert_eq!(
                repository.get_item(goal_item.id).unwrap().unwrap().status,
                ItemStatus::Active
            );
        }
        task.status = ItemStatus::Canceled;
        repository
            .update_item(task_item.id, &task, "Task", "fifth")
            .unwrap();
        assert_eq!(
            repository
                .update_item(goal_item.id, &goal, "Goal", "sixth")
                .unwrap()
                .status,
            ItemStatus::Canceled
        );
    }

    #[test]
    fn execution_fills_only_missing_task_dates() {
        let repository = repository();
        let mut task = input(ItemType::Task, "Task", ItemStatus::Backlog);
        task.start_date = None;
        task.due_date = Some("2030-01-02".into());
        task.target_date = None;
        let item = repository.create_item(&task, "Task", "first").unwrap();
        task.status = ItemStatus::Execution;
        let item = repository
            .update_item(item.id, &task, "Task", "second")
            .unwrap();
        assert_eq!(
            item.start_date.as_deref(),
            Some(chrono::Local::now().date_naive().to_string().as_str())
        );
        assert_eq!(item.due_date.as_deref(), Some("2030-01-02"));
        assert_eq!(item.target_date, item.due_date);
        task.due_date = None;
        task.target_date = Some("2031-01-01".into());
        let created = repository.create_item(&task, "Task", "third").unwrap();
        assert_eq!(created.start_date, created.due_date);
        assert_eq!(created.target_date.as_deref(), Some("2031-01-01"));
    }
}
