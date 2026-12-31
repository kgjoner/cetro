use crate::{
    contexts::work::domain::{
        entities::{CreateTagResult, Item, NewItem, Tag, UpdatedItem},
        error::WorkError,
    },
    ItemStatus,
};

pub(crate) trait WorkCommandRepository {
    fn get_item(&self, id: i64) -> Result<Option<Item>, WorkError>;
    fn direct_children(&self, id: i64) -> Result<Vec<Item>, WorkError>;
    fn has_unfinished_descendants(&self, id: i64) -> Result<bool, WorkError>;
    fn update_status(&self, id: i64, status: ItemStatus, timestamp: &str) -> Result<(), WorkError>;
    fn create_item(&self, item: &NewItem) -> Result<Item, WorkError>;
    fn update_item(&self, item: &UpdatedItem) -> Result<Item, WorkError>;
    fn create_tag(
        &self,
        name: &str,
        color: Option<&str>,
        color_provided: bool,
        work_item_id: Option<i64>,
        timestamp: &str,
    ) -> Result<CreateTagResult, WorkError>;
    fn update_tag(
        &self,
        id: i64,
        name: &str,
        color: Option<&str>,
        timestamp: &str,
    ) -> Result<Tag, WorkError>;
    fn attach_tag(&self, work_item_id: i64, tag_id: i64) -> Result<(), WorkError>;
    fn detach_tag(&self, work_item_id: i64, tag_id: i64) -> Result<(), WorkError>;
    fn remove_tag(&self, id: i64, scope: &str, timestamp: &str) -> Result<(), WorkError>;
    fn restore_tag(&self, id: i64, timestamp: &str) -> Result<Tag, WorkError>;
    fn set_retention_period(&self, period: &str) -> Result<(), WorkError>;
}
