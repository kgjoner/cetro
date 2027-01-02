mod contexts;
#[cfg(any(feature = "desktop", test))]
mod development;
#[cfg(feature = "desktop")]
mod services;
#[cfg(feature = "desktop")]
mod startup;

pub(crate) use contexts::work::domain::entities::{
    CreateTagResult, Item, ItemInput, NewItem, Tag, UpdatedItem,
};
pub(crate) use contexts::work::domain::error::DomainError;
pub(crate) use contexts::work::domain::types::{ItemPriority, ItemStatus, ItemType};
use thiserror::Error;

#[derive(Debug, Error)]
enum AppError {
    #[error("{0}")]
    Invalid(String),
    #[error("Local storage error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("Could not initialize local storage: {0}")]
    Initialization(String),
    #[error("{0}")]
    Domain(#[from] DomainError),
}

#[cfg(feature = "desktop")]
impl From<AppError> for String {
    fn from(error: AppError) -> Self {
        error.to_string()
    }
}

#[cfg(feature = "desktop")]
pub fn run() {
    startup::run();
}

#[cfg(test)]
mod tests {
    #[test]
    fn status_and_item_type_serialize_with_the_ui_values() {
        use crate::{ItemStatus, ItemType};

        assert_eq!(
            serde_json::to_string(&ItemType::Initiative).unwrap(),
            "\"Initiative\""
        );
        assert_eq!(
            serde_json::to_string(&ItemStatus::ToDo).unwrap(),
            "\"To Do\""
        );
        assert_eq!(
            serde_json::to_string(&ItemStatus::Suspended).unwrap(),
            "\"Suspended\""
        );
    }
}
