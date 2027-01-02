use crate::{
    contexts::work::{infra::repository::Repository, application::use_cases as work_use_cases},
    AppError, ItemInput,
};
use std::{
    fs,
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};

/// Owns only the directory created for this development session.
pub(crate) struct Session(pub(crate) PathBuf);

impl Session {
    pub(crate) fn new() -> Result<Self, AppError> {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|error| AppError::Initialization(error.to_string()))?
            .as_nanos();
        let path = std::env::temp_dir().join(format!("cetro-dev-{}-{nonce}", std::process::id()));
        fs::create_dir(&path).map_err(|error| AppError::Initialization(error.to_string()))?;
        Ok(Self(path))
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

pub(crate) fn seed(repository: &Repository) -> Result<(), AppError> {
    let items: Vec<serde_json::Value> = serde_json::from_str(include_str!("../../dev/items.json"))
        .map_err(|error| AppError::Initialization(error.to_string()))?;
    for value in items {
        let input: ItemInput = serde_json::from_value(value.clone())
            .map_err(|error| AppError::Initialization(error.to_string()))?;
        let timestamp = value["createdAt"]
            .as_str()
            .ok_or_else(|| AppError::Initialization("Missing seed timestamp.".into()))?;
        work_use_cases::create_item(repository, &input, timestamp)
            .map_err(|error| AppError::Initialization(error.to_string()))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ItemType;
    use rusqlite::Connection;

    #[test]
    fn seeds_a_fresh_database_with_expected_relationships() {
        let repository = Repository::initialize(Connection::open_in_memory().unwrap()).unwrap();
        seed(&repository).unwrap();
        let goals = repository.list_items(ItemType::Goal).unwrap();
        let areas = repository.list_items(ItemType::Area).unwrap();
        let tasks = repository.list_items(ItemType::Task).unwrap();
        assert_eq!(goals.len(), 1);
        assert_eq!(areas[0].parent_id, Some(goals[0].id));
        assert_eq!(tasks.len(), 8);
        assert!(tasks
            .iter()
            .any(|task| task.status == crate::ItemStatus::Canceled));
    }
}
