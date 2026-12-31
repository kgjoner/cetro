use crate::{
    contexts::work::{
        domain::error::WorkError,
        gateway::{
            controller as work_gateway,
            state::WorkGatewayState,
            views::{ItemDetails, ItemPage, ItemView},
        },
        infra::repository::Repository,
    },
    development,
    services::{release, storage},
    CreateTagResult, ItemInput, Tag,
};
use chrono::Utc;
use std::{
    sync::{atomic::AtomicBool, atomic::Ordering, Mutex},
    time::Duration,
};
use tauri::{Manager, State};

pub(crate) struct AppState {
    pub(crate) repository: Mutex<Repository>,
    pub(crate) storage: Mutex<storage::Storage>,
    pub(crate) dirty: AtomicBool,
    pub(crate) _development_session: Option<development::Session>,
}

impl WorkGatewayState for AppState {
    type CommandRepository = Repository;
    type QueryRepository = Repository;

    fn with_command_repository<T>(
        &self,
        action: impl FnOnce(&Self::CommandRepository) -> Result<T, WorkError>,
    ) -> Result<T, WorkError> {
        let repository = self.repository.lock().map_err(|_| WorkError::Lock)?;
        action(&repository)
    }

    fn with_query_repository<T>(
        &self,
        action: impl FnOnce(&Self::QueryRepository) -> Result<T, WorkError>,
    ) -> Result<T, WorkError> {
        let repository = self.repository.lock().map_err(|_| WorkError::Lock)?;
        action(&repository)
    }

    fn mark_dirty(&self) {
        self.dirty.store(true, Ordering::Relaxed);
    }
}

fn lock_storage<'a>(
    state: &'a State<'_, AppState>,
) -> Result<std::sync::MutexGuard<'a, storage::Storage>, String> {
    state
        .storage
        .lock()
        .map_err(|_| "The local storage lock could not be acquired.".to_owned())
}

fn lock_repository<'a>(
    state: &'a State<'_, AppState>,
) -> Result<std::sync::MutexGuard<'a, Repository>, String> {
    state
        .repository
        .lock()
        .map_err(|_| "The local storage lock could not be acquired.".to_owned())
}

#[tauri::command]
pub(crate) async fn check_release() -> Result<release::ReleaseInfo, String> {
    release::check_release().await
}

#[tauri::command]
pub(crate) async fn open_release(version: String) -> Result<(), String> {
    release::open_release(version).await
}

#[tauri::command]
pub(crate) fn list_items(
    item_type: String,
    state: State<'_, AppState>,
) -> Result<Vec<ItemView>, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::list_items(
        &*state, &item_type,
    ))
}

#[tauri::command]
pub(crate) fn get_item_details(
    id: i64,
    state: State<'_, AppState>,
) -> Result<Option<ItemDetails>, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::get_item_details(&*state, id))
}

#[tauri::command]
pub(crate) fn get_item_hierarchy(
    id: i64,
    state: State<'_, AppState>,
) -> Result<Vec<ItemView>, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::get_item_hierarchy(
        &*state, id,
    ))
}

#[tauri::command]
pub(crate) fn list_archive_items(
    status: Option<String>,
    item_type: Option<String>,
    query: Option<String>,
    limit: i64,
    offset: i64,
    state: State<'_, AppState>,
) -> Result<ItemPage, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::list_archive_items(
        &*state, status, item_type, query, limit, offset,
    ))
}

#[tauri::command]
pub(crate) fn search_items(
    query: String,
    item_type: Option<String>,
    limit: i64,
    state: State<'_, AppState>,
) -> Result<Vec<ItemView>, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::search_items(
        &*state, query, item_type, limit,
    ))
}

#[tauri::command]
pub(crate) fn create_item(
    input: ItemInput,
    state: State<'_, AppState>,
) -> Result<ItemView, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::create_item(&*state, input))
}

#[tauri::command]
pub(crate) fn update_item(
    id: i64,
    input: ItemInput,
    state: State<'_, AppState>,
) -> Result<ItemView, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::update_item(
        &*state, id, input,
    ))
}

#[tauri::command]
pub(crate) fn list_tags(state: State<'_, AppState>) -> Result<Vec<Tag>, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::list_tags(&*state))
}

#[tauri::command]
pub(crate) fn create_tag(
    name: String,
    color: Option<String>,
    color_provided: bool,
    work_item_id: Option<i64>,
    state: State<'_, AppState>,
) -> Result<CreateTagResult, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::create_tag(
        &*state,
        name,
        color,
        color_provided,
        work_item_id,
    ))
}

#[tauri::command]
pub(crate) fn update_tag(
    id: i64,
    name: String,
    color: Option<String>,
    state: State<'_, AppState>,
) -> Result<Tag, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::update_tag(
        &*state, id, name, color,
    ))
}

#[tauri::command]
pub(crate) fn attach_tag(
    work_item_id: i64,
    tag_id: i64,
    state: State<'_, AppState>,
) -> Result<(), String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::attach_tag(
        &*state,
        work_item_id,
        tag_id,
    ))
}

#[tauri::command]
pub(crate) fn detach_tag(
    work_item_id: i64,
    tag_id: i64,
    state: State<'_, AppState>,
) -> Result<(), String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::detach_tag(
        &*state,
        work_item_id,
        tag_id,
    ))
}

#[tauri::command]
pub(crate) fn remove_tag(id: i64, scope: String, state: State<'_, AppState>) -> Result<(), String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::remove_tag(&*state, id, scope))
}

#[tauri::command]
pub(crate) fn restore_tag(id: i64, state: State<'_, AppState>) -> Result<Tag, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::restore_tag(&*state, id))
}

#[tauri::command]
pub(crate) fn get_retention_period(state: State<'_, AppState>) -> Result<String, String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::get_retention_period(&*state))
}

#[tauri::command]
pub(crate) fn set_retention_period(
    period: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    crate::contexts::work::gateway::presenter::present(work_gateway::set_retention_period(
        &*state, period,
    ))
}

#[tauri::command]
pub(crate) fn get_storage_info(state: State<'_, AppState>) -> Result<storage::StorageInfo, String> {
    lock_storage(&state).map(|service| service.info())
}

#[tauri::command]
pub(crate) fn probe_data_directory(
    path: String,
    state: State<'_, AppState>,
) -> Result<bool, String> {
    let service = lock_storage(&state)?;
    service
        .probe(std::path::Path::new(&path))
        .map_err(String::from)
}

#[tauri::command]
pub(crate) fn list_folders(path: String) -> Result<storage::FolderListing, String> {
    storage::list_folders(std::path::Path::new(&path)).map_err(String::from)
}

#[tauri::command]
pub(crate) fn set_data_directory(
    path: String,
    mode: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut repository = lock_repository(&state)?;
    let mut service = lock_storage(&state)?;
    service
        .switch(&mut repository, std::path::Path::new(&path), &mode)
        .map_err(String::from)?;
    state.dirty.store(true, Ordering::Relaxed);
    Ok(())
}

#[tauri::command]
pub(crate) fn set_backup_directory(
    path: Option<String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut service = lock_storage(&state)?;
    service
        .set_backup(path.as_deref().map(std::path::Path::new))
        .map_err(String::from)
}

#[tauri::command]
pub(crate) fn restart_app(app: tauri::AppHandle) {
    app.restart();
}

pub(crate) fn run() {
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
            check_release,
            open_release,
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
