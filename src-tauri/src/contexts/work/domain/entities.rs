use crate::contexts::work::domain::{
    error::DomainError,
    types::{ItemPriority, ItemStatus, ItemType},
};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Item {
    pub(crate) id: i64,
    #[serde(rename = "type")]
    pub(crate) item_type: ItemType,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
    pub(crate) priority: Option<ItemPriority>,
    pub(crate) color: Option<String>,
    pub(crate) parent_id: Option<i64>,
    pub(crate) description: String,
    pub(crate) start_date: Option<String>,
    pub(crate) due_date: Option<String>,
    pub(crate) target_date: Option<String>,
    pub(crate) created_at: String,
    pub(crate) updated_at: String,
    pub(crate) completed_at: Option<String>,
    pub(crate) tags: Vec<Tag>,
}

impl Item {
    pub(crate) fn create(
        input: &ItemInput,
        timestamp: &str,
        today: &str,
        parent: Option<&Item>,
    ) -> Result<NewItem, DomainError> {
        let prepared = PreparedItemInput::prepare(input, None, today)?;
        validate_parent(None, prepared.item_type, prepared.parent_id, parent)?;
        Ok(NewItem {
            item_type: prepared.item_type,
            title: prepared.title,
            status: prepared.status,
            priority: prepared.priority,
            color: prepared.color,
            parent_id: prepared.parent_id,
            description: prepared.description,
            start_date: prepared.start_date,
            due_date: prepared.due_date,
            target_date: prepared.target_date,
            created_at: timestamp.to_owned(),
            updated_at: timestamp.to_owned(),
            completed_at: prepared.status.is_terminal().then(|| timestamp.to_owned()),
            tag_ids: prepared.tag_ids,
        })
    }

    pub(crate) fn update(
        &self,
        input: &ItemInput,
        timestamp: &str,
        today: &str,
        parent: Option<&Item>,
        children: &[Item],
        has_unfinished_descendants: bool,
    ) -> Result<UpdatedItem, DomainError> {
        let prepared = PreparedItemInput::prepare(input, Some(self), today)?;
        validate_parent(
            Some(self.id),
            prepared.item_type,
            prepared.parent_id,
            parent,
        )?;
        validate_children(prepared.item_type, children)?;
        if prepared.status != self.status
            && prepared.status.is_terminal()
            && has_unfinished_descendants
        {
            return Err(DomainError::Invalid(
                "Finish or cancel all child items before marking this item Done or Canceled."
                    .into(),
            ));
        }

        let completed_at = if prepared.status.is_terminal() {
            if self.status == prepared.status {
                self.completed_at.clone()
            } else {
                Some(timestamp.to_owned())
            }
        } else {
            None
        };

        Ok(UpdatedItem {
            id: self.id,
            item_type: prepared.item_type,
            title: prepared.title,
            status: prepared.status,
            priority: prepared.priority,
            color: prepared.color,
            parent_id: prepared.parent_id,
            description: prepared.description,
            start_date: prepared.start_date,
            due_date: prepared.due_date,
            target_date: prepared.target_date,
            updated_at: timestamp.to_owned(),
            completed_at,
            tag_ids: prepared.tag_ids,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ItemInput {
    #[serde(rename = "type")]
    pub(crate) item_type: ItemType,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
    #[serde(default)]
    pub(crate) priority: Option<ItemPriority>,
    #[serde(default)]
    pub(crate) color: Option<String>,
    #[serde(default)]
    pub(crate) parent_id: Option<i64>,
    pub(crate) description: String,
    pub(crate) start_date: Option<String>,
    pub(crate) due_date: Option<String>,
    pub(crate) target_date: Option<String>,
    #[serde(default)]
    pub(crate) tag_ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Tag {
    pub(crate) id: i64,
    pub(crate) name: String,
    pub(crate) color: Option<String>,
    pub(crate) removed_at: Option<String>,
    pub(crate) created_at: String,
    pub(crate) updated_at: String,
    pub(crate) open_item_count: i64,
    pub(crate) finished_item_count: i64,
}

impl Tag {
    pub(crate) fn validate(
        name: &str,
        color: Option<&str>,
    ) -> Result<(String, Option<String>), DomainError> {
        let name = name.trim();
        if name.is_empty() {
            return Err(DomainError::Invalid("Tag name is required.".into()));
        }
        let color = color
            .map(|value| {
                let bytes = value.as_bytes();
                if bytes.len() != 7
                    || bytes[0] != b'#'
                    || !bytes[1..].iter().all(|byte| byte.is_ascii_hexdigit())
                {
                    return Err(DomainError::Invalid(
                        "Tag color must be a six-digit hex color.".into(),
                    ));
                }
                Ok(value.to_uppercase())
            })
            .transpose()?;
        Ok((name.to_owned(), color))
    }
}

#[derive(Debug, Clone)]
pub(crate) struct NewItem {
    pub(crate) item_type: ItemType,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
    pub(crate) priority: Option<ItemPriority>,
    pub(crate) color: Option<String>,
    pub(crate) parent_id: Option<i64>,
    pub(crate) description: String,
    pub(crate) start_date: Option<String>,
    pub(crate) due_date: Option<String>,
    pub(crate) target_date: Option<String>,
    pub(crate) created_at: String,
    pub(crate) updated_at: String,
    pub(crate) completed_at: Option<String>,
    pub(crate) tag_ids: Vec<i64>,
}

#[derive(Debug, Clone)]
pub(crate) struct UpdatedItem {
    pub(crate) id: i64,
    pub(crate) item_type: ItemType,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
    pub(crate) priority: Option<ItemPriority>,
    pub(crate) color: Option<String>,
    pub(crate) parent_id: Option<i64>,
    pub(crate) description: String,
    pub(crate) start_date: Option<String>,
    pub(crate) due_date: Option<String>,
    pub(crate) target_date: Option<String>,
    pub(crate) updated_at: String,
    pub(crate) completed_at: Option<String>,
    pub(crate) tag_ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CreateTagResult {
    pub(crate) tag: Tag,
    pub(crate) restored: bool,
}

struct PreparedItemInput {
    item_type: ItemType,
    title: String,
    status: ItemStatus,
    priority: Option<ItemPriority>,
    color: Option<String>,
    parent_id: Option<i64>,
    description: String,
    start_date: Option<String>,
    due_date: Option<String>,
    target_date: Option<String>,
    tag_ids: Vec<i64>,
}

impl PreparedItemInput {
    fn prepare(
        input: &ItemInput,
        original: Option<&Item>,
        today: &str,
    ) -> Result<Self, DomainError> {
        if !input.status.allowed_for(input.item_type) {
            return Err(DomainError::Invalid(
                "Status is not valid for this item type.".into(),
            ));
        }

        let title = input.title.trim();
        if title.is_empty() {
            return Err(DomainError::Invalid("Title is required.".into()));
        }
        for (label, value) in [
            ("Start date", &input.start_date),
            ("Due date", &input.due_date),
            ("Target date", &input.target_date),
        ] {
            if let Some(value) = value {
                let date = chrono::NaiveDate::parse_from_str(value, "%Y-%m-%d")
                    .map_err(|_| DomainError::Invalid(format!("{label} must be a valid date.")))?;
                if date.format("%Y-%m-%d").to_string() != *value {
                    return Err(DomainError::Invalid(format!(
                        "{label} must use YYYY-MM-DD format."
                    )));
                }
            }
        }

        let mut start_date = input.start_date.clone();
        let mut due_date = input.due_date.clone();
        let mut target_date = input.target_date.clone();

        let should_apply_execution_defaults = match original {
            Some(item) => item.status != input.status || item.item_type != input.item_type,
            None => true,
        };
        if should_apply_execution_defaults
            && input.item_type == ItemType::Task
            && input.status == ItemStatus::Execution
        {
            start_date.get_or_insert_with(|| today.to_owned());
            let due = due_date.get_or_insert_with(|| today.to_owned()).clone();
            target_date.get_or_insert(due);
        }

        Ok(Self {
            item_type: input.item_type,
            title: title.to_owned(),
            status: input.status,
            priority: input.priority,
            color: input.color.clone(),
            parent_id: input.parent_id,
            description: input.description.clone(),
            start_date,
            due_date,
            target_date,
            tag_ids: input.tag_ids.clone(),
        })
    }
}

fn validate_parent(
    id: Option<i64>,
    item_type: ItemType,
    parent_id: Option<i64>,
    parent: Option<&Item>,
) -> Result<(), DomainError> {
    if let Some(parent_id) = parent_id {
        if Some(parent_id) == id {
            return Err(DomainError::Invalid(
                "An item cannot be its own parent.".into(),
            ));
        }
        let parent =
            parent.ok_or_else(|| DomainError::Invalid("The parent item does not exist.".into()))?;
        if parent.item_type.rank() >= item_type.rank() {
            return Err(DomainError::Invalid(
                "The parent must have a higher item type.".into(),
            ));
        }
    }
    Ok(())
}

fn validate_children(item_type: ItemType, children: &[Item]) -> Result<(), DomainError> {
    for child in children {
        if item_type.rank() >= child.item_type.rank() {
            return Err(DomainError::Invalid(
                "The item type must be higher than its children's types.".into(),
            ));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(item_type: ItemType, status: ItemStatus) -> ItemInput {
        ItemInput {
            item_type,
            title: "  Plan release  ".into(),
            status,
            priority: None,
            color: None,
            parent_id: None,
            description: String::new(),
            start_date: None,
            due_date: None,
            target_date: None,
            tag_ids: Vec::new(),
        }
    }

    fn item(id: i64, item_type: ItemType, status: ItemStatus) -> Item {
        Item {
            id,
            item_type,
            title: "Item".into(),
            status,
            priority: None,
            color: None,
            parent_id: None,
            description: String::new(),
            start_date: None,
            due_date: None,
            target_date: None,
            created_at: "first".into(),
            updated_at: "first".into(),
            completed_at: None,
            tags: Vec::new(),
        }
    }

    #[test]
    fn create_trims_title_and_sets_completed_at() {
        let draft = Item::create(
            &input(ItemType::Task, ItemStatus::Done),
            "2026-12-13T12:00:00Z",
            "2026-12-13",
            None,
        )
        .unwrap();
        assert_eq!(draft.title, "Plan release");
        assert_eq!(draft.completed_at.as_deref(), Some("2026-12-13T12:00:00Z"));
    }

    #[test]
    fn create_execution_fills_missing_task_dates() {
        let draft = Item::create(
            &input(ItemType::Task, ItemStatus::Execution),
            "2026-12-13T12:00:00Z",
            "2026-12-13",
            None,
        )
        .unwrap();
        assert_eq!(draft.start_date.as_deref(), Some("2026-12-13"));
        assert_eq!(draft.due_date.as_deref(), Some("2026-12-13"));
        assert_eq!(draft.target_date.as_deref(), Some("2026-12-13"));
    }

    #[test]
    fn update_rejects_terminal_with_unfinished_descendants() {
        let original = item(1, ItemType::Goal, ItemStatus::Active);
        let mut update = input(ItemType::Goal, ItemStatus::Done);
        update.parent_id = None;
        assert!(original
            .update(&update, "now", "2026-12-13", None, &[], true)
            .is_err());
    }

    #[test]
    fn update_rejects_wrong_parent_type() {
        let original = item(2, ItemType::Task, ItemStatus::Backlog);
        let mut update = input(ItemType::Task, ItemStatus::Backlog);
        update.parent_id = Some(1);
        let parent = item(1, ItemType::Task, ItemStatus::Backlog);
        assert!(original
            .update(&update, "now", "2026-12-13", Some(&parent), &[], false)
            .is_err());
    }

    #[test]
    fn validates_and_normalizes_tag_color() {
        let (_, color) = Tag::validate("Planning", Some("#a1b2c3")).unwrap();
        assert_eq!(color.as_deref(), Some("#A1B2C3"));
    }

    #[test]
    fn rejects_invalid_tag_color() {
        let error = Tag::validate("Planning", Some("blue")).unwrap_err();
        assert!(error.to_string().contains("six-digit hex color"));
    }
}
