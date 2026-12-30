#[cfg(any(feature = "desktop", test))]
mod development;
mod releases;
mod repository;
mod storage;

#[cfg(feature = "desktop")]
use chrono::{SecondsFormat, Utc};
#[cfg(feature = "desktop")]
use repository::Repository;
use serde::{Deserialize, Serialize};
use std::str::FromStr;
#[cfg(feature = "desktop")]
use std::{
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};
#[cfg(feature = "desktop")]
use tauri::{Manager, State};
use thiserror::Error;

#[cfg(feature = "desktop")]
struct AppState {
    repository: Mutex<Repository>,
    storage: Mutex<storage::Storage>,
    dirty: AtomicBool,
    _development_session: Option<development::Session>,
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
    #[serde(rename = "To Do")]
    ToDo,
    Refinement,
    Active,
    Suspended,
    Execution,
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
            "highest" => Ok(Self::Highest),
            "high" => Ok(Self::High),
            "medium" => Ok(Self::Medium),
            "low" => Ok(Self::Low),
            "lowest" => Ok(Self::Lowest),
            _ => Err(AppError::Invalid("Unknown item priority.".into())),
        }
    }
}

impl ItemStatus {
    fn is_terminal(self) -> bool {
        matches!(self, Self::Done | Self::Canceled)
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Backlog => "Backlog",
            Self::ToDo => "To Do",
            Self::Refinement => "Refinement",
            Self::Active => "Active",
            Self::Suspended => "Suspended",
            Self::Execution => "Execution",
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
            "To Do" => Ok(Self::ToDo),
            "Refinement" => Ok(Self::Refinement),
            "Active" => Ok(Self::Active),
            "Suspended" => Ok(Self::Suspended),
            "Execution" => Ok(Self::Execution),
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
    tags: Vec<Tag>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    auto_changed_parents: Vec<ChangedParent>,
    #[serde(skip_serializing_if = "Option::is_none")]
    nearest_parent: Option<BoardParent>,
    #[serde(skip_serializing_if = "Option::is_none")]
    inherited_color: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct BoardParent {
    id: i64,
    #[serde(rename = "type")]
    item_type: ItemType,
    title: String,
    status: ItemStatus,
    color: Option<String>,
    parent_id: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ItemDetails {
    item: Item,
    nearest_parent: Option<BoardParent>,
    inherited_color: Option<String>,
    hierarchy: Vec<Item>,
    children: Vec<Item>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ItemPage {
    items: Vec<Item>,
    total: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChangedParent {
    id: i64,
    title: String,
    status: ItemStatus,
}

#[derive(Debug, Clone, Deserialize)]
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
    #[serde(default)]
    tag_ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Tag {
    id: i64,
    name: String,
    color: Option<String>,
    removed_at: Option<String>,
    created_at: String,
    updated_at: String,
    open_item_count: i64,
    finished_item_count: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct CreateTagResult {
    tag: Tag,
    restored: bool,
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

impl ItemStatus {
    fn allowed_for(self, item_type: ItemType) -> bool {
        use ItemStatus::*;
        match self {
            Backlog | Done | Canceled => true,
            ToDo => item_type == ItemType::Task,
            Refinement => item_type == ItemType::Initiative,
            Execution | Validation => matches!(item_type, ItemType::Task | ItemType::Initiative),
            Active | Suspended => matches!(
                item_type,
                ItemType::Goal | ItemType::Area | ItemType::Project
            ),
        }
    }
}

fn validate_input(input: &ItemInput) -> Result<String, AppError> {
    if !input.status.allowed_for(input.item_type) {
        return Err(AppError::Invalid(
            "Status is not valid for this item type.".into(),
        ));
    }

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

fn validate_tag(name: &str, color: Option<&str>) -> Result<(String, Option<String>), AppError> {
    let name = name.trim();
    if name.is_empty() {
        return Err(AppError::Invalid("Tag name is required.".into()));
    }
    let color = color
        .map(|value| {
            let bytes = value.as_bytes();
            if bytes.len() != 7
                || bytes[0] != b'#'
                || !bytes[1..].iter().all(|byte| byte.is_ascii_hexdigit())
            {
                return Err(AppError::Invalid(
                    "Tag color must be a six-digit hex color.".into(),
                ));
            }
            Ok(value.to_uppercase())
        })
        .transpose()?;
    Ok((name.to_owned(), color))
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
fn get_item_details(id: i64, state: State<'_, AppState>) -> Result<Option<ItemDetails>, String> {
    lock_repository(&state)
        .and_then(|repository| repository.item_details(id))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn get_item_hierarchy(id: i64, state: State<'_, AppState>) -> Result<Vec<Item>, String> {
    lock_repository(&state)
        .and_then(|repository| repository.item_hierarchy(id))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn list_archive_items(
    status: Option<String>,
    item_type: Option<String>,
    query: Option<String>,
    limit: i64,
    offset: i64,
    state: State<'_, AppState>,
) -> Result<ItemPage, String> {
    let status = status
        .map(|value| ItemStatus::from_str(&value).map_err(String::from))
        .transpose()?;
    let item_type = item_type
        .map(|value| ItemType::from_str(&value).map_err(String::from))
        .transpose()?;
    lock_repository(&state)
        .and_then(|repository| {
            repository.list_archive_items(
                status,
                item_type,
                query.as_deref().unwrap_or_default(),
                limit,
                offset,
            )
        })
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn search_items(
    query: String,
    item_type: Option<String>,
    limit: i64,
    state: State<'_, AppState>,
) -> Result<Vec<Item>, String> {
    let item_type = item_type
        .map(|value| ItemType::from_str(&value).map_err(String::from))
        .transpose()?;
    lock_repository(&state)
        .and_then(|repository| repository.search_items(&query, item_type, limit))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn create_item(input: ItemInput, state: State<'_, AppState>) -> Result<Item, String> {
    let title = validate_input(&input).map_err(String::from)?;
    let timestamp = now_timestamp();
    let result = lock_repository(&state)
        .and_then(|repository| repository.create_item(&input, &title, &timestamp))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn update_item(id: i64, input: ItemInput, state: State<'_, AppState>) -> Result<Item, String> {
    let title = validate_input(&input).map_err(String::from)?;
    let timestamp = now_timestamp();
    let result = lock_repository(&state)
        .and_then(|repository| repository.update_item(id, &input, &title, &timestamp))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn list_tags(state: State<'_, AppState>) -> Result<Vec<Tag>, String> {
    lock_repository(&state)
        .and_then(|repository| repository.list_tags())
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn create_tag(
    name: String,
    color: Option<String>,
    color_provided: bool,
    work_item_id: Option<i64>,
    state: State<'_, AppState>,
) -> Result<CreateTagResult, String> {
    let (name, color) = validate_tag(&name, color.as_deref()).map_err(String::from)?;
    let result = lock_repository(&state)
        .and_then(|repository| {
            repository.create_tag(
                &name,
                color.as_deref(),
                color_provided,
                work_item_id,
                &now_timestamp(),
            )
        })
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn update_tag(
    id: i64,
    name: String,
    color: Option<String>,
    state: State<'_, AppState>,
) -> Result<Tag, String> {
    let (name, color) = validate_tag(&name, color.as_deref()).map_err(String::from)?;
    let result = lock_repository(&state)
        .and_then(|repository| repository.update_tag(id, &name, color.as_deref(), &now_timestamp()))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn attach_tag(work_item_id: i64, tag_id: i64, state: State<'_, AppState>) -> Result<(), String> {
    let result = lock_repository(&state)
        .and_then(|repository| repository.attach_tag(work_item_id, tag_id))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn detach_tag(work_item_id: i64, tag_id: i64, state: State<'_, AppState>) -> Result<(), String> {
    let result = lock_repository(&state)
        .and_then(|repository| repository.detach_tag(work_item_id, tag_id))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn remove_tag(id: i64, scope: String, state: State<'_, AppState>) -> Result<(), String> {
    let result = lock_repository(&state)
        .and_then(|repository| repository.remove_tag(id, &scope, &now_timestamp()))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn restore_tag(id: i64, state: State<'_, AppState>) -> Result<Tag, String> {
    let result = lock_repository(&state)
        .and_then(|repository| repository.restore_tag(id, &now_timestamp()))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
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
    let result = lock_repository(&state)
        .and_then(|repository| repository.set_retention_period(&period))
        .map_err(String::from);
    if result.is_ok() {
        state.dirty.store(true, Ordering::Relaxed);
    }
    result
}

#[cfg(feature = "desktop")]
fn lock_storage<'a>(
    state: &'a State<'_, AppState>,
) -> Result<std::sync::MutexGuard<'a, storage::Storage>, AppError> {
    state.storage.lock().map_err(|_| AppError::Lock)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn get_storage_info(state: State<'_, AppState>) -> Result<storage::StorageInfo, String> {
    lock_storage(&state)
        .map(|storage| storage.info())
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn probe_data_directory(path: String, state: State<'_, AppState>) -> Result<bool, String> {
    lock_storage(&state)
        .and_then(|storage| storage.probe(Path::new(&path)))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn list_folders(path: String) -> Result<storage::FolderListing, String> {
    storage::list_folders(Path::new(&path)).map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn set_data_directory(
    path: String,
    mode: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut repository = lock_repository(&state).map_err(String::from)?;
    let mut storage = lock_storage(&state).map_err(String::from)?;
    storage
        .switch(&mut repository, Path::new(&path), &mode)
        .map_err(String::from)?;
    state.dirty.store(true, Ordering::Relaxed);
    Ok(())
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn set_backup_directory(path: Option<String>, state: State<'_, AppState>) -> Result<(), String> {
    lock_storage(&state)
        .and_then(|mut storage| storage.set_backup(path.as_deref().map(Path::new)))
        .map_err(String::from)
}

#[cfg(feature = "desktop")]
#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
    app.restart();
}

#[cfg(feature = "desktop")]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir().map_err(|error| {
                std::io::Error::other(format!("Could not resolve app data directory: {error}"))
            })?;
            let development_session = if tauri::is_dev() {
                Some(
                    development::Session::new()
                        .map_err(|error| std::io::Error::other(error.to_string()))?,
                )
            } else {
                None
            };
            let data_dir = development_session
                .as_ref()
                .map(|session| session.0.clone())
                .unwrap_or(app_data_dir);
            let (storage, repository) = storage::Storage::start(data_dir)
                .map_err(|error| std::io::Error::other(error.to_string()))?;
            if development_session.is_some() {
                development::seed(&repository)
                    .map_err(|error| std::io::Error::other(error.to_string()))?;
            }
            app.manage(AppState {
                repository: Mutex::new(repository),
                storage: Mutex::new(storage),
                dirty: AtomicBool::new(true),
                _development_session: development_session,
            });
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                {
                    let state = handle.state::<AppState>();
                    if let (Ok(repository), Ok(mut storage)) =
                        (state.repository.lock(), state.storage.lock())
                    {
                        let before = storage.info().last_backup;
                        let dirty = state.dirty.load(Ordering::Relaxed);
                        match storage.backup(&repository, Utc::now().timestamp(), dirty) {
                            Ok(()) => {
                                storage.backup_error = None;
                                if storage.info().last_backup != before {
                                    state.dirty.store(false, Ordering::Relaxed);
                                }
                            }
                            Err(error) => storage.backup_error = Some(error.to_string()),
                        }
                    };
                }
                std::thread::sleep(Duration::from_secs(60));
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            releases::check_release,
            releases::open_release,
            list_items,
            get_item_details,
            get_item_hierarchy,
            list_archive_items,
            search_items,
            create_item,
            update_item,
            list_tags,
            create_tag,
            update_tag,
            attach_tag,
            detach_tag,
            remove_tag,
            restore_tag,
            get_retention_period,
            set_retention_period,
            get_storage_info,
            probe_data_directory,
            list_folders,
            set_data_directory,
            set_backup_directory,
            restart_app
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
            tag_ids: Vec::new(),
        }
    }

    #[test]
    fn validates_every_type_status_combination() {
        use ItemStatus::*;
        let cases = [
            (
                ItemType::Task,
                vec![Backlog, ToDo, Execution, Validation, Done, Canceled],
            ),
            (
                ItemType::Initiative,
                vec![Backlog, Refinement, Execution, Validation, Done, Canceled],
            ),
            (
                ItemType::Project,
                vec![Backlog, Active, Suspended, Done, Canceled],
            ),
            (
                ItemType::Area,
                vec![Backlog, Active, Suspended, Done, Canceled],
            ),
            (
                ItemType::Goal,
                vec![Backlog, Active, Suspended, Done, Canceled],
            ),
        ];
        for (item_type, allowed) in cases {
            for status in [
                Backlog, ToDo, Refinement, Execution, Validation, Active, Suspended, Done, Canceled,
            ] {
                let mut value = input();
                value.item_type = item_type;
                value.status = status;
                assert_eq!(
                    validate_input(&value).is_ok(),
                    allowed.contains(&status),
                    "{item_type:?} {status:?}"
                );
            }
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
            serde_json::to_string(&ItemStatus::ToDo).unwrap(),
            "\"To Do\""
        );
        assert_eq!(
            serde_json::to_string(&ItemStatus::Suspended).unwrap(),
            "\"Suspended\""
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
