use crate::{
    contexts::work::{
        domain::{error::WorkError, repository::WorkCommandRepository},
        gateway::{
            repository::WorkQueryRepository,
            state::WorkGatewayState,
            views::{ChangedParent, ItemDetails, ItemPage, ItemView},
        },
        application::use_cases as work_use_cases,
    },
    CreateTagResult, ItemInput, Tag,
};
use chrono::{SecondsFormat, Utc};
use std::str::FromStr;

fn now_timestamp() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

pub(crate) fn list_items(
    state: &impl WorkGatewayState,
    item_type: &str,
) -> Result<Vec<ItemView>, WorkError> {
    let item_type = crate::ItemType::from_str(item_type)?;
    state.with_query_repository(|repository| repository.list_items(item_type))
}

pub(crate) fn get_item_details(
    state: &impl WorkGatewayState,
    id: i64,
) -> Result<Option<ItemDetails>, WorkError> {
    state.with_query_repository(|repository| repository.item_details(id))
}

pub(crate) fn get_item_hierarchy(
    state: &impl WorkGatewayState,
    id: i64,
) -> Result<Vec<ItemView>, WorkError> {
    state.with_query_repository(|repository| repository.item_hierarchy(id))
}

pub(crate) fn list_archive_items(
    state: &impl WorkGatewayState,
    status: Option<String>,
    item_type: Option<String>,
    query: Option<String>,
    limit: i64,
    offset: i64,
) -> Result<ItemPage, WorkError> {
    let status = status
        .as_deref()
        .map(crate::ItemStatus::from_str)
        .transpose()?;
    let item_type = item_type
        .as_deref()
        .map(crate::ItemType::from_str)
        .transpose()?;
    state.with_query_repository(|repository| {
        repository.list_archive_items(
            status,
            item_type,
            query.as_deref().unwrap_or_default(),
            limit,
            offset,
        )
    })
}

pub(crate) fn search_items(
    state: &impl WorkGatewayState,
    query: String,
    item_type: Option<String>,
    limit: i64,
) -> Result<Vec<ItemView>, WorkError> {
    let item_type = item_type
        .as_deref()
        .map(crate::ItemType::from_str)
        .transpose()?;
    state.with_query_repository(|repository| repository.search_items(&query, item_type, limit))
}

pub(crate) fn create_item(
    state: &impl WorkGatewayState,
    input: ItemInput,
) -> Result<ItemView, WorkError> {
    let response = state.with_command_repository(|repository| {
        work_use_cases::create_item(repository, &input, &now_timestamp())
    });
    if response.is_ok() {
        state.mark_dirty();
    }
    response.map(|mutation| ItemView {
        item: mutation.item,
        auto_changed_parents: mutation
            .promoted_parents
            .into_iter()
            .map(|parent| ChangedParent {
                id: parent.id,
                title: parent.title,
                status: parent.status,
            })
            .collect(),
        nearest_parent: None,
        inherited_color: None,
    })
}

pub(crate) fn update_item(
    state: &impl WorkGatewayState,
    id: i64,
    input: ItemInput,
) -> Result<ItemView, WorkError> {
    let response = state.with_command_repository(|repository| {
        work_use_cases::update_item(repository, id, &input, &now_timestamp())
    });
    if response.is_ok() {
        state.mark_dirty();
    }
    response.map(|mutation| ItemView {
        item: mutation.item,
        auto_changed_parents: mutation
            .promoted_parents
            .into_iter()
            .map(|parent| ChangedParent {
                id: parent.id,
                title: parent.title,
                status: parent.status,
            })
            .collect(),
        nearest_parent: None,
        inherited_color: None,
    })
}

pub(crate) fn list_tags(state: &impl WorkGatewayState) -> Result<Vec<Tag>, WorkError> {
    state.with_query_repository(|repository| repository.list_tags())
}

pub(crate) fn create_tag(
    state: &impl WorkGatewayState,
    name: String,
    color: Option<String>,
    color_provided: bool,
    work_item_id: Option<i64>,
) -> Result<CreateTagResult, WorkError> {
    let response = state.with_command_repository(|repository| {
        work_use_cases::create_tag(
            repository,
            &name,
            color.as_deref(),
            color_provided,
            work_item_id,
            &now_timestamp(),
        )
    });
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}

pub(crate) fn update_tag(
    state: &impl WorkGatewayState,
    id: i64,
    name: String,
    color: Option<String>,
) -> Result<Tag, WorkError> {
    let response = state.with_command_repository(|repository| {
        work_use_cases::update_tag(repository, id, &name, color.as_deref(), &now_timestamp())
    });
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}

pub(crate) fn attach_tag(
    state: &impl WorkGatewayState,
    work_item_id: i64,
    tag_id: i64,
) -> Result<(), WorkError> {
    let response =
        state.with_command_repository(|repository| repository.attach_tag(work_item_id, tag_id));
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}

pub(crate) fn detach_tag(
    state: &impl WorkGatewayState,
    work_item_id: i64,
    tag_id: i64,
) -> Result<(), WorkError> {
    let response =
        state.with_command_repository(|repository| repository.detach_tag(work_item_id, tag_id));
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}

pub(crate) fn remove_tag(
    state: &impl WorkGatewayState,
    id: i64,
    scope: String,
) -> Result<(), WorkError> {
    let response = state
        .with_command_repository(|repository| repository.remove_tag(id, &scope, &now_timestamp()));
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}

pub(crate) fn restore_tag(state: &impl WorkGatewayState, id: i64) -> Result<Tag, WorkError> {
    let response =
        state.with_command_repository(|repository| repository.restore_tag(id, &now_timestamp()));
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}

pub(crate) fn get_retention_period(state: &impl WorkGatewayState) -> Result<String, WorkError> {
    state.with_query_repository(|repository| repository.retention_period())
}

pub(crate) fn set_retention_period(
    state: &impl WorkGatewayState,
    period: String,
) -> Result<(), WorkError> {
    let response =
        state.with_command_repository(|repository| repository.set_retention_period(&period));
    if response.is_ok() {
        state.mark_dirty();
    }
    response
}
