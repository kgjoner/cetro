use crate::{Item, ItemStatus, ItemType};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BoardParent {
    pub(crate) id: i64,
    #[serde(rename = "type")]
    pub(crate) item_type: ItemType,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
    pub(crate) color: Option<String>,
    pub(crate) parent_id: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ItemView {
    #[serde(flatten)]
    pub(crate) item: Item,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub(crate) auto_changed_parents: Vec<ChangedParent>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) nearest_parent: Option<BoardParent>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) inherited_color: Option<String>,
}

impl std::ops::Deref for ItemView {
    type Target = Item;

    fn deref(&self) -> &Self::Target {
        &self.item
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ItemDetails {
    pub(crate) item: ItemView,
    pub(crate) nearest_parent: Option<BoardParent>,
    pub(crate) inherited_color: Option<String>,
    pub(crate) hierarchy: Vec<ItemView>,
    pub(crate) children: Vec<ItemView>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ItemPage {
    pub(crate) items: Vec<ItemView>,
    pub(crate) total: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ChangedParent {
    pub(crate) id: i64,
    pub(crate) title: String,
    pub(crate) status: ItemStatus,
}
