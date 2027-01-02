use rusqlite::{params, params_from_iter, Connection, OptionalExtension};
use std::collections::HashMap;

#[cfg(test)]
use crate::ItemInput;
use crate::{
    contexts::work::{
        domain::{entities::CreateTagResult, error::WorkError, repository::WorkCommandRepository},
        gateway::{
            repository::WorkQueryRepository,
            views::{BoardParent, ItemDetails, ItemPage, ItemView},
        },
    },
    AppError, Item, ItemStatus, ItemType, NewItem, Tag, UpdatedItem,
};

pub(crate) struct Repository {
    connection: Connection,
}

impl From<AppError> for WorkError {
    fn from(error: AppError) -> Self {
        match error {
            AppError::Invalid(message) => Self::Invalid(message),
            AppError::Database(error) => Self::Storage(error.to_string()),
            AppError::Initialization(message) => Self::Initialization(message),
            AppError::Domain(error) => Self::Domain(error),
        }
    }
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
            connection
                .execute_batch(include_str!("../../../../migrations/001_create_items.sql"))?;
        }
        if version < 2 {
            connection.execute_batch(include_str!(
                "../../../../migrations/002_completed_items_and_preferences.sql"
            ))?;
        }
        if version < 3 {
            connection
                .execute_batch(include_str!("../../../../migrations/003_item_priority.sql"))?;
        }
        if version < 4 {
            connection.execute_batch(include_str!("../../../../migrations/004_item_color.sql"))?;
        }
        if version < 5 {
            connection.execute_batch(include_str!("../../../../migrations/005_item_parent.sql"))?;
        }
        if version < 6 {
            connection.execute_batch(include_str!("../../../../migrations/006_tags.sql"))?;
        }
        if version < 7 {
            connection.execute_batch(include_str!(
                "../../../../migrations/007_item_query_indexes.sql"
            ))?;
        }
        Ok(Self { connection })
    }

    pub(crate) fn list_items(&self, item_type: ItemType) -> Result<Vec<ItemView>, AppError> {
        let mut statement =
            self.connection.prepare(include_str!("queries/list_items.sql"))?;
        let rows = statement.query_map([item_type.as_str()], row_to_item)?;
        let mut items = rows.collect::<Result<Vec<_>, _>>()?;
        self.hydrate_tags(&mut items)?;
        items.into_iter().map(|item| self.item_view(item)).collect()
    }

    pub(crate) fn list_archive_items(
        &self,
        status: Option<ItemStatus>,
        item_type: Option<ItemType>,
        query: &str,
        limit: i64,
        offset: i64,
    ) -> Result<ItemPage, AppError> {
        if let Some(status) = status {
            if status != ItemStatus::Done && status != ItemStatus::Canceled {
                return Err(AppError::Invalid(
                    "Archive status must be Done or Canceled.".into(),
                ));
            }
        }
        let status = status.map(|value| value.as_str().to_string()).unwrap_or_default();
        let item_type = item_type.map(|value| value.as_str().to_string()).unwrap_or_default();
        let normalized_query = query.trim().to_lowercase();
        let count_params = [&status[..], &item_type[..], &normalized_query[..]];
        let total = self.connection.query_row(
            include_str!("queries/archive_count.sql"),
            count_params,
            |row| row.get(0),
        )?;
        let list_params = [
            status,
            item_type,
            normalized_query,
            limit.max(1).to_string(),
            offset.max(0).to_string(),
        ];
        let mut statement =
            self.connection.prepare(include_str!("queries/archive_list.sql"))?;
        let rows = statement.query_map(params_from_iter(list_params.iter()), row_to_item)?;
        let mut items = rows.collect::<Result<Vec<_>, _>>()?;
        self.hydrate_tags(&mut items)?;
        let items = items
            .into_iter()
            .map(|item| self.item_view(item))
            .collect::<Result<Vec<_>, _>>()?;
        Ok(ItemPage { items, total })
    }

    pub(crate) fn search_items(
        &self,
        query: &str,
        item_type: Option<ItemType>,
        limit: i64,
    ) -> Result<Vec<ItemView>, AppError> {
        let normalized_query = query.trim().to_lowercase();
        if normalized_query.is_empty() {
            return Ok(Vec::new());
        }
        let item_type = item_type.map(|value| value.as_str().to_string()).unwrap_or_default();
        let params = [
            normalized_query,
            item_type,
            limit.clamp(1, 100).to_string(),
        ];
        let mut statement =
            self.connection.prepare(include_str!("queries/search_items.sql"))?;
        let rows = statement.query_map(params_from_iter(params.iter()), row_to_item)?;
        let mut items = rows.collect::<Result<Vec<_>, _>>()?;
        self.hydrate_tags(&mut items)?;
        items.into_iter().map(|item| self.item_view(item)).collect()
    }

    pub(crate) fn item_details(&self, id: i64) -> Result<Option<ItemDetails>, AppError> {
        let Some(item) = self.get_item(id)? else {
            return Ok(None);
        };
        let inherited_color = self.inherited_color(id)?;
        let nearest_parent = self.nearest_parent(item.parent_id)?;
        let hierarchy = self.item_hierarchy(id)?;
        let children = self
            .direct_children(id)?
            .into_iter()
            .map(|child| self.item_view(child))
            .collect::<Result<Vec<_>, _>>()?;
        let item = self.item_view(item)?;
        Ok(Some(ItemDetails {
            item,
            nearest_parent,
            inherited_color,
            hierarchy,
            children,
        }))
    }

    pub(crate) fn item_hierarchy(&self, id: i64) -> Result<Vec<ItemView>, AppError> {
        let mut statement =
            self.connection.prepare(include_str!("queries/item_hierarchy.sql"))?;
        let rows = statement.query_map([id], row_to_item)?;
        let mut items = rows.collect::<Result<Vec<_>, _>>()?;
        self.hydrate_tags(&mut items)?;
        items.into_iter().map(|item| self.item_view(item)).collect()
    }

    pub(crate) fn direct_children(&self, id: i64) -> Result<Vec<Item>, AppError> {
        let mut statement =
            self.connection.prepare(include_str!("queries/direct_children.sql"))?;
        let rows = statement.query_map([id], row_to_item)?;
        let mut items = rows.collect::<Result<Vec<_>, _>>()?;
        self.hydrate_tags(&mut items)?;
        Ok(items)
    }

    fn nearest_parent(&self, parent_id: Option<i64>) -> Result<Option<BoardParent>, AppError> {
        let Some(parent_id) = parent_id else {
            return Ok(None);
        };
        let mut statement =
            self.connection.prepare(include_str!("queries/nearest_parent.sql"))?;
        let parent = statement
            .query_row([parent_id], |row| {
                let item_type: String = row.get(1)?;
                let status: String = row.get(3)?;
                Ok(BoardParent {
                    id: row.get(0)?,
                    item_type: item_type.parse::<ItemType>().map_err(to_sql_error)?,
                    title: row.get(2)?,
                    status: status.parse::<ItemStatus>().map_err(to_sql_error)?,
                    color: row.get(4)?,
                    parent_id: row.get(5)?,
                })
            })
            .optional()?;
        Ok(parent)
    }

    fn inherited_color(&self, id: i64) -> Result<Option<String>, AppError> {
        self.connection
            .query_row(
                include_str!("queries/inherited_color.sql"),
                [id],
                |row| row.get(0),
            )
            .optional()
            .map_err(AppError::from)
    }

    fn item_view(&self, item: Item) -> Result<ItemView, AppError> {
        let nearest_parent = self.nearest_parent(item.parent_id)?;
        let inherited_color = self.inherited_color(item.id)?;
        Ok(ItemView {
            item,
            auto_changed_parents: Vec::new(),
            nearest_parent,
            inherited_color,
        })
    }

    fn persist_new_item(&self, item: &NewItem) -> Result<Item, AppError> {
        let transaction = self.connection.unchecked_transaction()?;
        self.connection.execute(
            include_str!("queries/insert_item.sql"),
            params![
                item.item_type.as_str(), item.title, item.status.as_str(), item.description,
                item.start_date, item.due_date, item.target_date, item.created_at, item.updated_at,
                item.completed_at, item.priority.map(|p| p.as_str()), item.color, item.parent_id,
            ],
        )?;
        let id = self.connection.last_insert_rowid();
        self.replace_item_tags(id, &item.tag_ids)?;
        let item = self.get_item(id)?.ok_or_else(|| {
            AppError::Initialization("The created item could not be read back.".into())
        })?;
        transaction.commit()?;
        Ok(item)
    }

    fn persist_item_changes(&self, item: &UpdatedItem) -> Result<Item, AppError> {
        let transaction = self.connection.unchecked_transaction()?;
        let changed = self.connection.execute(
            include_str!("queries/update_item.sql"),
            params![
                item.item_type.as_str(),
                item.title,
                item.status.as_str(),
                item.description,
                item.start_date,
                item.due_date,
                item.target_date,
                item.updated_at,
                item.priority.map(|p| p.as_str()),
                item.color,
                item.parent_id,
                item.completed_at,
                item.id,
            ],
        )?;
        if changed == 0 {
            return Err(AppError::Invalid("This item no longer exists.".into()));
        }
        self.replace_item_tags(item.id, &item.tag_ids)?;
        let item = self.get_item(item.id)?.ok_or_else(|| {
            AppError::Initialization("The updated item could not be read back.".into())
        })?;
        transaction.commit()?;
        Ok(item)
    }

    fn get_item(&self, id: i64) -> Result<Option<Item>, AppError> {
        let mut item = self.connection.query_row(
            include_str!("queries/get_item.sql"),
            [id],
            row_to_item,
        ).optional()?;
        if let Some(item) = &mut item {
            item.tags = self.tags_for_item(id)?;
        }
        Ok(item)
    }

    pub(crate) fn list_tags(&self) -> Result<Vec<Tag>, AppError> {
        let mut statement =
            self.connection.prepare(include_str!("queries/list_tags.sql"))?;
        let rows = statement.query_map([], row_to_tag)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
    }

    pub(crate) fn create_tag(
        &self,
        name: &str,
        color: Option<&str>,
        color_provided: bool,
        work_item_id: Option<i64>,
        timestamp: &str,
    ) -> Result<CreateTagResult, AppError> {
        let name = name.trim();
        let normalized_color = color.map(str::to_uppercase);
        let color = normalized_color.as_deref();
        let transaction = self.connection.unchecked_transaction()?;
        let existing = self
            .connection
            .query_row(
                include_str!("queries/find_tag.sql"),
                [name],
                |row| Ok((row.get::<_, i64>(0)?, row.get::<_, Option<String>>(1)?)),
            )
            .optional()?;
        let (id, restored) = if let Some((id, removed_at)) = existing {
            if removed_at.is_some() {
                self.connection.execute(
                    include_str!("queries/restore_tag.sql"),
                    params![color_provided, color, timestamp, id],
                )?;
                (id, true)
            } else {
                (id, false)
            }
        } else {
            self.connection.execute(
                include_str!("queries/insert_tag.sql"),
                params![name, color, timestamp],
            )?;
            (self.connection.last_insert_rowid(), false)
        };
        if let Some(work_item_id) = work_item_id {
            self.ensure_item_exists(work_item_id)?;
            self.connection.execute(
                include_str!("queries/attach_tag.sql"),
                [work_item_id, id],
            )?;
        }
        let tag = self.get_tag(id)?;
        transaction.commit()?;
        Ok(CreateTagResult { tag, restored })
    }

    pub(crate) fn update_tag(
        &self,
        id: i64,
        name: &str,
        color: Option<&str>,
        timestamp: &str,
    ) -> Result<Tag, AppError> {
        let name = name.trim();
        let normalized_color = color.map(str::to_uppercase);
        let color = normalized_color.as_deref();
        let duplicate: bool = self.connection.query_row(
            include_str!("queries/duplicate_tag.sql"),
            params![id, name],
            |row| row.get(0),
        )?;
        if duplicate {
            return Err(AppError::Invalid(
                "A tag with this name already exists.".into(),
            ));
        }
        let changed = self.connection.execute(
            include_str!("queries/update_tag.sql"),
            params![name, color, timestamp, id],
        )?;
        if changed == 0 {
            return Err(AppError::Invalid("This tag no longer exists.".into()));
        }
        self.get_tag(id)
    }

    pub(crate) fn attach_tag(&self, work_item_id: i64, tag_id: i64) -> Result<(), AppError> {
        self.ensure_item_exists(work_item_id)?;
        let active: bool = self.connection.query_row(
            include_str!("queries/active_tag.sql"),
            [tag_id],
            |row| row.get(0),
        )?;
        if !active {
            return Err(AppError::Invalid(
                "This tag is removed or no longer exists.".into(),
            ));
        }
        self.connection.execute(
            include_str!("queries/attach_tag.sql"),
            [work_item_id, tag_id],
        )?;
        Ok(())
    }

    pub(crate) fn detach_tag(&self, work_item_id: i64, tag_id: i64) -> Result<(), AppError> {
        self.connection.execute(
            include_str!("queries/detach_tag.sql"),
            [work_item_id, tag_id],
        )?;
        Ok(())
    }

    pub(crate) fn remove_tag(&self, id: i64, scope: &str, timestamp: &str) -> Result<(), AppError> {
        if !["keep", "active", "canceled"].contains(&scope) {
            return Err(AppError::Invalid("Unknown tag removal scope.".into()));
        }
        let transaction = self.connection.unchecked_transaction()?;
        let changed = self.connection.execute(
            include_str!("queries/remove_tag.sql"),
            params![timestamp, id],
        )?;
        if changed == 0 {
            return Err(AppError::Invalid("This tag no longer exists.".into()));
        }
        if scope == "active" {
            self.connection.execute(
                include_str!("queries/remove_tag_active_links.sql"),
                [id],
            )?;
        } else if scope == "canceled" {
            self.connection.execute(
                include_str!("queries/remove_tag_canceled_links.sql"),
                [id],
            )?;
        }
        transaction.commit()?;
        Ok(())
    }

    pub(crate) fn restore_tag(&self, id: i64, timestamp: &str) -> Result<Tag, AppError> {
        let changed = self.connection.execute(
            include_str!("queries/restore_removed_tag.sql"),
            params![timestamp, id],
        )?;
        if changed == 0 {
            return Err(AppError::Invalid("This tag no longer exists.".into()));
        }
        self.get_tag(id)
    }

    pub(crate) fn has_unfinished_descendants(&self, id: i64) -> Result<bool, AppError> {
        self.connection
            .query_row(
                include_str!("queries/unfinished_descendants.sql"),
                [id],
                |row| row.get(0),
            )
            .map_err(AppError::from)
    }

    pub(crate) fn update_status(
        &self,
        id: i64,
        status: ItemStatus,
        timestamp: &str,
    ) -> Result<(), AppError> {
        let changed = self.connection.execute(
            include_str!("queries/update_status.sql"),
            params![status.as_str(), timestamp, id],
        )?;
        if changed == 0 {
            return Err(AppError::Invalid("This item no longer exists.".into()));
        }
        Ok(())
    }

    fn replace_item_tags(&self, work_item_id: i64, tag_ids: &[i64]) -> Result<(), AppError> {
        for tag_id in tag_ids {
            let active: bool = self.connection.query_row(
                include_str!("queries/selected_tag_active.sql"),
                params![tag_id, work_item_id],
                |row| row.get(0),
            )?;
            if !active {
                return Err(AppError::Invalid(
                    "One of the selected tags is removed or no longer exists.".into(),
                ));
            }
        }
        self.connection.execute(
            include_str!("queries/delete_item_tags.sql"),
            [work_item_id],
        )?;
        for tag_id in tag_ids {
            self.connection.execute(
                include_str!("queries/attach_tag.sql"),
                params![work_item_id, tag_id],
            )?;
        }
        Ok(())
    }

    fn tags_for_item(&self, work_item_id: i64) -> Result<Vec<Tag>, AppError> {
        let mut statement =
            self.connection.prepare(include_str!("queries/tags_for_item.sql"))?;
        let rows = statement.query_map([work_item_id], row_to_tag)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
    }

    fn tags_for_items(&self, item_ids: &[i64]) -> Result<HashMap<i64, Vec<Tag>>, AppError> {
        if item_ids.is_empty() {
            return Ok(HashMap::new());
        }
        let placeholders = item_ids
            .iter()
            .enumerate()
            .map(|(index, _)| format!("?{}", index + 1))
            .collect::<Vec<_>>()
            .join(", ");
        let sql = include_str!("queries/tags_for_items.sql")
            .replace("{placeholders}", &placeholders);
        let mut statement = self.connection.prepare(&sql)?;
        let rows = statement.query_map(params_from_iter(item_ids.iter()), |row| {
            Ok((
                row.get::<_, i64>(0)?,
                Tag {
                    id: row.get(1)?,
                    name: row.get(2)?,
                    color: row.get(3)?,
                    removed_at: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                    open_item_count: row.get(7)?,
                    finished_item_count: row.get(8)?,
                },
            ))
        })?;
        let mut tags_by_item: HashMap<i64, Vec<Tag>> = HashMap::new();
        for row in rows {
            let (item_id, tag) = row?;
            tags_by_item.entry(item_id).or_default().push(tag);
        }
        Ok(tags_by_item)
    }

    fn hydrate_tags(&self, items: &mut [Item]) -> Result<(), AppError> {
        let ids = items.iter().map(|item| item.id).collect::<Vec<_>>();
        let mut tags_by_item = self.tags_for_items(&ids)?;
        for item in items {
            item.tags = tags_by_item.remove(&item.id).unwrap_or_default();
        }
        Ok(())
    }

    fn get_tag(&self, id: i64) -> Result<Tag, AppError> {
        self.connection
            .query_row(
                include_str!("queries/get_tag.sql"),
                [id],
                row_to_tag,
            )
            .map_err(AppError::from)
    }

    fn ensure_item_exists(&self, id: i64) -> Result<(), AppError> {
        let exists: bool = self.connection.query_row(
            include_str!("queries/ensure_item_exists.sql"),
            [id],
            |row| row.get(0),
        )?;
        if exists {
            Ok(())
        } else {
            Err(AppError::Invalid("This item no longer exists.".into()))
        }
    }

    pub(crate) fn retention_period(&self) -> Result<String, AppError> {
        self.connection
            .query_row(
                include_str!("queries/retention_period.sql"),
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
            include_str!("queries/set_retention_period.sql"),
            [period],
        )?;
        Ok(())
    }
}

#[cfg(test)]
fn map_work_error(error: WorkError) -> AppError {
    match error {
        WorkError::Domain(error) => AppError::Domain(error),
        WorkError::Invalid(message) => AppError::Invalid(message),
        WorkError::Storage(message) => AppError::Initialization(message),
        WorkError::Initialization(message) => AppError::Initialization(message),
        WorkError::Lock => {
            AppError::Initialization("The local storage lock could not be acquired.".to_owned())
        }
    }
}

impl WorkCommandRepository for Repository {
    fn get_item(&self, id: i64) -> Result<Option<Item>, WorkError> {
        Repository::get_item(self, id).map_err(WorkError::from)
    }

    fn direct_children(&self, id: i64) -> Result<Vec<Item>, WorkError> {
        Repository::direct_children(self, id).map_err(WorkError::from)
    }

    fn has_unfinished_descendants(&self, id: i64) -> Result<bool, WorkError> {
        Repository::has_unfinished_descendants(self, id).map_err(WorkError::from)
    }

    fn update_status(&self, id: i64, status: ItemStatus, timestamp: &str) -> Result<(), WorkError> {
        Repository::update_status(self, id, status, timestamp).map_err(WorkError::from)
    }

    fn create_item(&self, item: &NewItem) -> Result<Item, WorkError> {
        Repository::persist_new_item(self, item).map_err(WorkError::from)
    }

    fn update_item(&self, item: &UpdatedItem) -> Result<Item, WorkError> {
        Repository::persist_item_changes(self, item).map_err(WorkError::from)
    }

    fn create_tag(
        &self,
        name: &str,
        color: Option<&str>,
        color_provided: bool,
        work_item_id: Option<i64>,
        timestamp: &str,
    ) -> Result<CreateTagResult, WorkError> {
        Repository::create_tag(self, name, color, color_provided, work_item_id, timestamp)
            .map_err(WorkError::from)
    }

    fn update_tag(
        &self,
        id: i64,
        name: &str,
        color: Option<&str>,
        timestamp: &str,
    ) -> Result<Tag, WorkError> {
        Repository::update_tag(self, id, name, color, timestamp).map_err(WorkError::from)
    }

    fn attach_tag(&self, work_item_id: i64, tag_id: i64) -> Result<(), WorkError> {
        Repository::attach_tag(self, work_item_id, tag_id).map_err(WorkError::from)
    }

    fn detach_tag(&self, work_item_id: i64, tag_id: i64) -> Result<(), WorkError> {
        Repository::detach_tag(self, work_item_id, tag_id).map_err(WorkError::from)
    }

    fn remove_tag(&self, id: i64, scope: &str, timestamp: &str) -> Result<(), WorkError> {
        Repository::remove_tag(self, id, scope, timestamp).map_err(WorkError::from)
    }

    fn restore_tag(&self, id: i64, timestamp: &str) -> Result<Tag, WorkError> {
        Repository::restore_tag(self, id, timestamp).map_err(WorkError::from)
    }

    fn set_retention_period(&self, period: &str) -> Result<(), WorkError> {
        Repository::set_retention_period(self, period).map_err(WorkError::from)
    }
}

impl WorkQueryRepository for Repository {
    fn list_items(&self, item_type: ItemType) -> Result<Vec<ItemView>, WorkError> {
        Repository::list_items(self, item_type).map_err(WorkError::from)
    }

    fn item_details(&self, id: i64) -> Result<Option<ItemDetails>, WorkError> {
        Repository::item_details(self, id).map_err(WorkError::from)
    }

    fn item_hierarchy(&self, id: i64) -> Result<Vec<ItemView>, WorkError> {
        Repository::item_hierarchy(self, id).map_err(WorkError::from)
    }

    fn list_archive_items(
        &self,
        status: Option<ItemStatus>,
        item_type: Option<ItemType>,
        query: &str,
        limit: i64,
        offset: i64,
    ) -> Result<ItemPage, WorkError> {
        Repository::list_archive_items(self, status, item_type, query, limit, offset)
            .map_err(WorkError::from)
    }

    fn search_items(
        &self,
        query: &str,
        item_type: Option<ItemType>,
        limit: i64,
    ) -> Result<Vec<ItemView>, WorkError> {
        Repository::search_items(self, query, item_type, limit).map_err(WorkError::from)
    }

    fn list_tags(&self) -> Result<Vec<Tag>, WorkError> {
        Repository::list_tags(self).map_err(WorkError::from)
    }

    fn retention_period(&self) -> Result<String, WorkError> {
        Repository::retention_period(self).map_err(WorkError::from)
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
        tags: Vec::new(),
    })
}

fn row_to_tag(row: &rusqlite::Row<'_>) -> rusqlite::Result<Tag> {
    Ok(Tag {
        id: row.get(0)?,
        name: row.get(1)?,
        color: row.get(2)?,
        removed_at: row.get(3)?,
        created_at: row.get(4)?,
        updated_at: row.get(5)?,
        open_item_count: row.get(6)?,
        finished_item_count: row.get(7)?,
    })
}

fn to_sql_error(error: impl std::error::Error + Send + Sync + 'static) -> rusqlite::Error {
    rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(error))
}

#[cfg(test)]
mod tests {
    use super::{map_work_error, AppError, Item, ItemInput, ItemStatus, ItemType, Repository};
    use crate::contexts::work::application::use_cases as work_use_cases;
    use rusqlite::Connection;

    trait TestRepositoryOps {
        fn create_item(
            &self,
            input: &ItemInput,
            title: &str,
            timestamp: &str,
        ) -> Result<Item, AppError>;
        fn update_item(
            &self,
            id: i64,
            input: &ItemInput,
            title: &str,
            timestamp: &str,
        ) -> Result<Item, AppError>;
    }

    impl TestRepositoryOps for Repository {
        fn create_item(
            &self,
            input: &ItemInput,
            title: &str,
            timestamp: &str,
        ) -> Result<Item, AppError> {
            let mut input = input.clone();
            input.title = title.to_owned();
            work_use_cases::create_item(self, &input, timestamp)
                .map(|mutation| mutation.item)
                .map_err(map_work_error)
        }

        fn update_item(
            &self,
            id: i64,
            input: &ItemInput,
            title: &str,
            timestamp: &str,
        ) -> Result<Item, AppError> {
            let mut input = input.clone();
            input.title = title.to_owned();
            work_use_cases::update_item(self, id, &input, timestamp)
                .map(|mutation| mutation.item)
                .map_err(map_work_error)
        }
    }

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
            tag_ids: Vec::new(),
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
    fn loads_nearest_parent_inherited_color_and_full_ancestor_hierarchy() {
        let repository = repository();
        let mut goal = input(ItemType::Goal, "Goal", ItemStatus::Active);
        goal.color = Some("#123456".into());
        let goal = repository
            .create_item(&goal, "Goal", "2026-12-13T12:00:00Z")
            .unwrap();

        let mut project = input(ItemType::Project, "Project", ItemStatus::Active);
        project.parent_id = Some(goal.id);
        let project = repository
            .create_item(&project, "Project", "2026-12-13T12:01:00Z")
            .unwrap();

        let mut task = input(ItemType::Task, "Task", ItemStatus::Backlog);
        task.parent_id = Some(project.id);
        let task = repository
            .create_item(&task, "Task", "2026-12-13T12:02:00Z")
            .unwrap();

        let details = repository.item_details(task.id).unwrap().unwrap();
        assert_eq!(details.nearest_parent.unwrap().id, project.id);
        assert_eq!(details.inherited_color.as_deref(), Some("#123456"));
        assert_eq!(
            details
                .hierarchy
                .iter()
                .map(|item| item.id)
                .collect::<Vec<_>>(),
            vec![goal.id, project.id]
        );

        let tasks = repository.list_items(ItemType::Task).unwrap();
        let listed_task = tasks.iter().find(|item| item.id == task.id).unwrap();
        assert_eq!(listed_task.nearest_parent.as_ref().unwrap().id, project.id);
        assert_eq!(listed_task.inherited_color.as_deref(), Some("#123456"));
    }

    #[test]
    fn archives_and_searches_in_sql_with_filters() {
        let repository = repository();
        let mut done = input(ItemType::Task, "Ship release", ItemStatus::Done);
        done.description = "Finished work".into();
        repository
            .create_item(&done, "Ship release", "2026-12-13T12:00:00Z")
            .unwrap();
        repository
            .create_item(
                &input(ItemType::Task, "Canceled draft", ItemStatus::Canceled),
                "Canceled draft",
                "2026-12-14T12:00:00Z",
            )
            .unwrap();
        repository
            .create_item(
                &input(ItemType::Project, "Archive project", ItemStatus::Done),
                "Archive project",
                "2026-12-15T12:00:00Z",
            )
            .unwrap();

        let done_page = repository
            .list_archive_items(
                Some(ItemStatus::Done),
                Some(ItemType::Task),
                "release",
                50,
                0,
            )
            .unwrap();
        assert_eq!(done_page.total, 1);
        assert_eq!(done_page.items[0].title, "Ship release");

        let canceled = repository
            .list_archive_items(Some(ItemStatus::Canceled), None, "", 50, 0)
            .unwrap();
        assert_eq!(canceled.total, 1);
        assert_eq!(canceled.items[0].title, "Canceled draft");

        let matches = repository
            .search_items("archive", Some(ItemType::Project), 20)
            .unwrap();
        assert_eq!(matches.len(), 1);
        assert_eq!(matches[0].title, "Archive project");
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
        let updated =
            work_use_cases::update_item(&repository, task_item.id, &task, "fifth").unwrap();
        assert_eq!(updated.promoted_parents.len(), 3);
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
        assert!(
            work_use_cases::update_item(&repository, task_item.id, &task, "sixth")
                .unwrap()
                .promoted_parents
                .is_empty()
        );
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

    #[test]
    fn restores_removed_tags_case_insensitively_and_attaches_them() {
        let repository = repository();
        let item = repository
            .create_item(
                &input(ItemType::Task, "Task", ItemStatus::Backlog),
                "Task",
                "first",
            )
            .unwrap();
        let original = repository
            .create_tag("  Deep Work  ", Some("#aabbcc"), true, None, "second")
            .unwrap();
        repository
            .remove_tag(original.tag.id, "active", "third")
            .unwrap();

        let restored = repository
            .create_tag("deep work", Some("#123456"), false, Some(item.id), "fourth")
            .unwrap();

        assert!(restored.restored);
        assert_eq!(restored.tag.name, "Deep Work");
        assert_eq!(restored.tag.color.as_deref(), Some("#AABBCC"));
        assert!(repository.get_item(item.id).unwrap().unwrap().tags[0]
            .removed_at
            .is_none());
    }

    #[test]
    fn removing_tag_only_detaches_open_items_when_requested() {
        let repository = repository();
        let open = repository
            .create_item(
                &input(ItemType::Task, "Open", ItemStatus::Backlog),
                "Open",
                "first",
            )
            .unwrap();
        let finished = repository
            .create_item(
                &input(ItemType::Task, "Finished", ItemStatus::Done),
                "Finished",
                "second",
            )
            .unwrap();
        let tag = repository
            .create_tag("History", None, false, None, "third")
            .unwrap()
            .tag;
        repository.attach_tag(open.id, tag.id).unwrap();
        repository.attach_tag(finished.id, tag.id).unwrap();

        repository.remove_tag(tag.id, "active", "fourth").unwrap();

        assert!(repository
            .get_item(open.id)
            .unwrap()
            .unwrap()
            .tags
            .is_empty());
        let finished_tag = &repository.get_item(finished.id).unwrap().unwrap().tags[0];
        assert_eq!(finished_tag.id, tag.id);
        assert_eq!(finished_tag.removed_at.as_deref(), Some("fourth"));
    }

    #[test]
    fn tag_removal_scope_can_keep_links_or_detach_only_canceled_items() {
        let repository = repository();
        let open = repository
            .create_item(
                &input(ItemType::Task, "Open", ItemStatus::Backlog),
                "Open",
                "first",
            )
            .unwrap();
        let canceled = repository
            .create_item(
                &input(ItemType::Task, "Canceled", ItemStatus::Canceled),
                "Canceled",
                "second",
            )
            .unwrap();
        let done = repository
            .create_item(
                &input(ItemType::Task, "Done", ItemStatus::Done),
                "Done",
                "third",
            )
            .unwrap();
        let tag = repository
            .create_tag("Scoped", None, false, None, "fourth")
            .unwrap()
            .tag;
        repository.attach_tag(open.id, tag.id).unwrap();
        repository.attach_tag(canceled.id, tag.id).unwrap();
        repository.attach_tag(done.id, tag.id).unwrap();

        repository.remove_tag(tag.id, "keep", "fifth").unwrap();
        assert_eq!(repository.get_item(open.id).unwrap().unwrap().tags.len(), 1);
        assert_eq!(
            repository
                .get_item(canceled.id)
                .unwrap()
                .unwrap()
                .tags
                .len(),
            1
        );
        assert_eq!(repository.get_item(done.id).unwrap().unwrap().tags.len(), 1);

        repository.remove_tag(tag.id, "canceled", "sixth").unwrap();
        assert_eq!(repository.get_item(open.id).unwrap().unwrap().tags.len(), 1);
        assert!(repository
            .get_item(canceled.id)
            .unwrap()
            .unwrap()
            .tags
            .is_empty());
        assert_eq!(repository.get_item(done.id).unwrap().unwrap().tags.len(), 1);
    }
}
