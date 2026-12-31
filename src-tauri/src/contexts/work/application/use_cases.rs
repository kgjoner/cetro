use crate::{
    contexts::work::domain::{
        entities::CreateTagResult, error::WorkError, repository::WorkCommandRepository,
    },
    Item, ItemInput, ItemStatus, Tag,
};

#[derive(Debug, Clone)]
pub(crate) struct PromotedParent {
    pub(crate) id: i64,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
}

#[derive(Debug, Clone)]
pub(crate) struct ItemMutation {
    pub(crate) item: Item,
    pub(crate) promoted_parents: Vec<PromotedParent>,
}

pub(crate) fn create_item(
    repository: &impl WorkCommandRepository,
    input: &ItemInput,
    timestamp: &str,
) -> Result<ItemMutation, WorkError> {
    let today = chrono::Local::now()
        .date_naive()
        .format("%Y-%m-%d")
        .to_string();
    let parent = input
        .parent_id
        .map(|id| repository.get_item(id))
        .transpose()?
        .flatten();
    let new_item = Item::create(input, timestamp, &today, parent.as_ref())?;

    let item = repository.create_item(&new_item)?;
    let promoted_parents =
        promote_ancestors(repository, new_item.parent_id, new_item.status, timestamp)?;
    Ok(ItemMutation {
        item,
        promoted_parents,
    })
}

pub(crate) fn update_item(
    repository: &impl WorkCommandRepository,
    id: i64,
    input: &ItemInput,
    timestamp: &str,
) -> Result<ItemMutation, WorkError> {
    let original = repository
        .get_item(id)?
        .ok_or_else(|| WorkError::Invalid("This item no longer exists.".into()))?;
    let today = chrono::Local::now()
        .date_naive()
        .format("%Y-%m-%d")
        .to_string();
    let parent = input
        .parent_id
        .map(|parent_id| repository.get_item(parent_id))
        .transpose()?
        .flatten();
    let children = repository.direct_children(id)?;
    let has_unfinished_descendants =
        if input.status != original.status && input.status.is_terminal() {
            repository.has_unfinished_descendants(id)?
        } else {
            false
        };
    let updated_item = original.update(
        input,
        timestamp,
        &today,
        parent.as_ref(),
        &children,
        has_unfinished_descendants,
    )?;

    let item = repository.update_item(&updated_item)?;
    let promoted_parents =
        if original.status != updated_item.status || original.parent_id != updated_item.parent_id {
            promote_ancestors(
                repository,
                updated_item.parent_id,
                updated_item.status,
                timestamp,
            )?
        } else {
            Vec::new()
        };
    Ok(ItemMutation {
        item,
        promoted_parents,
    })
}

fn promote_ancestors(
    repository: &impl WorkCommandRepository,
    parent_id: Option<i64>,
    status: ItemStatus,
    timestamp: &str,
) -> Result<Vec<PromotedParent>, WorkError> {
    let mut promoted = Vec::new();
    if !status.should_promote_ancestors() {
        return Ok(promoted);
    }

    let mut parent_id = parent_id;
    while let Some(id) = parent_id {
        let parent = repository
            .get_item(id)?
            .ok_or_else(|| WorkError::Invalid("The parent item does not exist.".into()))?;
        if parent.status == ItemStatus::Backlog || parent.status.is_terminal() {
            let status = parent.item_type.promoted_status()?;
            repository.update_status(id, status, timestamp)?;
            promoted.push(PromotedParent {
                id,
                title: parent.title,
                status,
            });
        }
        parent_id = parent.parent_id;
    }
    Ok(promoted)
}

pub(crate) fn create_tag(
    repository: &impl WorkCommandRepository,
    name: &str,
    color: Option<&str>,
    color_provided: bool,
    work_item_id: Option<i64>,
    timestamp: &str,
) -> Result<CreateTagResult, WorkError> {
    let (name, color) = Tag::validate(name, color)?;
    repository.create_tag(
        &name,
        color.as_deref(),
        color_provided,
        work_item_id,
        timestamp,
    )
}

pub(crate) fn update_tag(
    repository: &impl WorkCommandRepository,
    id: i64,
    name: &str,
    color: Option<&str>,
    timestamp: &str,
) -> Result<Tag, WorkError> {
    let (name, color) = Tag::validate(name, color)?;
    repository.update_tag(id, &name, color.as_deref(), timestamp)
}
