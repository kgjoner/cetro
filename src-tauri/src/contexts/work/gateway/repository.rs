use crate::{
    contexts::work::{
        domain::error::WorkError,
        gateway::views::{ItemDetails, ItemPage, ItemView},
    },
    ItemStatus, ItemType, Tag,
};

pub(crate) trait WorkQueryRepository {
    fn list_items(&self, item_type: ItemType) -> Result<Vec<ItemView>, WorkError>;
    fn item_details(&self, id: i64) -> Result<Option<ItemDetails>, WorkError>;
    fn item_hierarchy(&self, id: i64) -> Result<Vec<ItemView>, WorkError>;
    fn list_archive_items(
        &self,
        status: Option<ItemStatus>,
        item_type: Option<ItemType>,
        query: &str,
        limit: i64,
        offset: i64,
    ) -> Result<ItemPage, WorkError>;
    fn search_items(
        &self,
        query: &str,
        item_type: Option<ItemType>,
        limit: i64,
    ) -> Result<Vec<ItemView>, WorkError>;
    fn list_tags(&self) -> Result<Vec<Tag>, WorkError>;
    fn retention_period(&self) -> Result<String, WorkError>;
}
