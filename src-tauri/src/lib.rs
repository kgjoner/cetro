mod repository;

#[cfg(feature = "desktop")]
use chrono::{SecondsFormat, Utc};
#[cfg(feature = "desktop")]
use repository::Repository;
#[cfg(feature = "desktop")]
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::str::FromStr;
#[cfg(feature = "desktop")]
use std::{fs, path::PathBuf, sync::Mutex};
#[cfg(feature = "desktop")]
use tauri::{Manager, State};
use thiserror::Error;

#[cfg(feature = "desktop")]
struct AppState {
    repository: Mutex<Repository>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "PascalCase")]
enum ItemType {
    Goal,
    Area,
    Project,
    Initiative,
    Task,
}

impl ItemType {
    fn rank(self) -> u8 {
        match self {
            Self::Goal => 0,
            Self::Area => 1,
            Self::Project => 2,
            Self::Initiative => 3,
            Self::Task => 4,
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Goal => "Goal",
            Self::Area => "Area",
            Self::Project => "Project",
            Self::Initiative => "Initiative",
            Self::Task => "Task",
        }
    }
}

impl FromStr for ItemType {
    type Err = AppError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "Goal" => Ok(Self::Goal),
            "Area" => Ok(Self::Area),
            "Project" => Ok(Self::Project),
            "Initiative" => Ok(Self::Initiative),
            "Task" => Ok(Self::Task),
            _ => Err(AppError::Invalid("Unknown item type.".into())),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
enum ItemStatus {
    Backlog,
    #[serde(rename = "Waiting execution")]
    WaitingExecution,
    Execution,
    #[serde(rename = "Waiting validation")]
    WaitingValidation,
    Validation,
    Done,
    Canceled,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
enum ItemPriority {
    Highest,
    High,
    Medium,
    Low,
    Lowest,
}

impl ItemPriority {
    fn as_str(self) -> &'static str {
        match self {
            Self::Highest => "highest",
            Self::High => "high",
            Self::Medium => "medium",
            Self::Low => "low",
            Self::Lowest => "lowest",
        }
    }
}

impl FromStr for ItemPriority {
    type Err = AppError;
    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "highest" => Ok(Self::Highest), "high" => Ok(Self::High), "medium" => Ok(Self::Medium),
            "low" => Ok(Self::Low), "lowest" => Ok(Self::Lowest),
            _ => Err(AppError::Invalid("Unknown item priority.".into())),
        }
    }
}

impl ItemStatus {
    fn as_str(self) -> &'static str {
        match self {
            Self::Backlog => "Backlog",
            Self::WaitingExecution => "Waiting execution",
            Self::Execution => "Execution",
            Self::WaitingValidation => "Waiting validation",
            Self::Validation => "Validation",
            Self::Done => "Done",
            Self::Canceled => "Canceled",
        }
    }
}

impl FromStr for ItemStatus {
    type Err = AppError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "Backlog" => Ok(Self::Backlog),
            "Waiting execution" => Ok(Self::WaitingExecution),
            "Execution" => Ok(Self::Execution),
            "Waiting validation" => Ok(Self::WaitingValidation),
            "Validation" => Ok(Self::Validation),
            "Done" => Ok(Self::Done),
            "Canceled" => Ok(Self::Canceled),
            _ => Err(AppError::Invalid("Unknown item status.".into())),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Item {
    id: i64,
    #[serde(rename = "type")]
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
    created_at: String,
    updated_at: String,
    completed_at: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ItemInput {
    #[serde(rename = "type")]
    item_type: ItemType,
    title: String,
    status: ItemStatus,
    #[serde(default)]
    priority: Option<ItemPriority>,
    #[serde(default)]
    color: Option<String>,
    #[serde(default)]
    parent_id: Option<i64>,
    description: String,
    start_date: Option<String>,
    due_date: Option<String>,
    target_date: Option<String>,
}

#[derive(Debug, Error)]
enum AppError {
    #[error("{0}")]
    Invalid(String),
    #[error("Local storage error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("Could not initialize local storage: {0}")]
    Initialization(String),
    #[cfg(feature = "desktop")]
    #[error("The local storage lock could not be acquired.")]
    Lock,
}

#[cfg(feature = "desktop")]
impl From<AppError> for String {
    fn from(error: AppError) -> Self {
        error.to_string()
    }
}

fn validate_input(input: &ItemInput) -> Result<String, AppError> {
    let title = input.title.trim();
    if title.is_empty() {
        return Err(AppError::Invalid("Title is required.".into()));
    }
    for (label, value) in [
        ("Start date", &input.start_date),
        ("Due date", &input.due_date),
        ("Target date", &input.target_date),
    ] {
        if let Some(value) = value {
            let date = chrono::NaiveDate::parse_from_str(value, "%Y-%m-%d")
                .map_err(|_| AppError::Invalid(format!("{label} must be a valid date.")))?;
            if date.format("%Y-%m-%d").to_string() != *value {
                return Err(AppError::Invalid(format!(
                    "{label} must use YYYY-MM-DD format."
                )));
            }
        }
    }
    Ok(title.to_owned())
}

#[cfg(feature = "desktop")]
fn now_timestamp() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

#[cfg(feature = "desktop")]
fn lock_repository<'a>(
    state: &'a State<'_, AppState>,
) -> Result<std::sync::MutexGuard<'a, Repository>, AppError> {
    state.repository.lock().map_err(|_| AppError::Lock)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn list_items(item_type: String, state: State<'_, AppState>) -> Result<Vec<Item>, String> {
    let item_type = ItemType::from_str(&item_type).map_err(String::from)?;
    lock_repository(&state)
        .and_then(|repository| repository.list_items(item_type))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn create_item(input: ItemInput, state: State<'_, AppState>) -> Result<Item, String> {
    let title = validate_input(&input).map_err(String::from)?;
    let timestamp = now_timestamp();
    lock_repository(&state)
        .and_then(|repository| repository.create_item(&input, &title, &timestamp))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn update_item(id: i64, input: ItemInput, state: State<'_, AppState>) -> Result<Item, String> {
    let title = validate_input(&input).map_err(String::from)?;
    let timestamp = now_timestamp();
    lock_repository(&state)
        .and_then(|repository| repository.update_item(id, &input, &title, &timestamp))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn get_retention_period(state: State<'_, AppState>) -> Result<String, String> {
    lock_repository(&state)
        .and_then(|repository| repository.retention_period())
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn set_retention_period(period: String, state: State<'_, AppState>) -> Result<(), String> {
    lock_repository(&state)
        .and_then(|repository| repository.set_retention_period(&period))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
fn open_database(app_data_dir: PathBuf) -> Result<Repository, AppError> {
    fs::create_dir_all(&app_data_dir)
        .map_err(|error| AppError::Initialization(error.to_string()))?;
    let connection = Connection::open(app_data_dir.join("cetro.sqlite3"))?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    Repository::initialize(connection)
}

#[cfg(feature = "desktop")]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir().map_err(|error| {
                std::io::Error::other(format!("Could not resolve app data directory: {error}"))
            })?;
            let repository = open_database(app_data_dir)
                .map_err(|error| std::io::Error::other(error.to_string()))?;
            app.manage(AppState {
                repository: Mutex::new(repository),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_items,
            create_item,
            update_item,
            get_retention_period,
            set_retention_period
        ])
        .run(tauri::generate_context!())
        .expect("error while running Cetro");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input() -> ItemInput {
        ItemInput {
            item_type: ItemType::Task,
            title: "  Plan the first release  ".into(),
            status: ItemStatus::Backlog,
            priority: None,
            color: None,
            parent_id: None,
            description: "Details".into(),
            start_date: None,
            due_date: None,
            target_date: None,
        }
    }

    #[test]
    fn trims_non_empty_title() {
        assert_eq!(validate_input(&input()).unwrap(), "Plan the first release");
    }

    #[test]
    fn rejects_blank_title() {
        let mut value = input();
        value.title = "  \n".into();
        assert!(validate_input(&value)
            .unwrap_err()
            .to_string()
            .contains("Title is required"));
    }

    #[test]
    fn validates_optional_dates_without_ordering_them() {
        let mut value = input();
        value.start_date = Some("2026-12-20".into());
        value.due_date = Some("2026-12-10".into());
        assert!(validate_input(&value).is_ok());
        value.target_date = Some("not-a-date".into());
        assert!(validate_input(&value)
            .unwrap_err()
            .to_string()
            .contains("Target date"));
    }

    #[test]
    fn status_and_item_type_serialize_with_the_ui_values() {
        assert_eq!(
            serde_json::to_string(&ItemType::Initiative).unwrap(),
            "\"Initiative\""
        );
        assert_eq!(
            serde_json::to_string(&ItemStatus::WaitingExecution).unwrap(),
            "\"Waiting execution\""
        );
        assert_eq!(
            serde_json::to_string(&ItemStatus::WaitingValidation).unwrap(),
            "\"Waiting validation\""
        );
    }

    #[test]
    fn item_input_uses_a_type_field_and_nullable_dates() {
        let parsed: ItemInput = serde_json::from_value(serde_json::json!({
            "type": "Task",
            "title": "Plan the release",
            "status": "Backlog",
            "priority": "high",
            "description": "Notes",
            "startDate": null,
            "dueDate": "2026-12-10",
            "targetDate": null
        }))
        .unwrap();

        assert_eq!(parsed.item_type, ItemType::Task);
        assert_eq!(parsed.due_date.as_deref(), Some("2026-12-10"));
        assert_eq!(parsed.priority, Some(ItemPriority::High));
    }
}
