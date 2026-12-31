use crate::{contexts::work::infra::repository::Repository, AppError};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};

const DATABASE: &str = "cetro.sqlite3";
const BACKUP_LIMIT: usize = 5;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Config {
    data_dir: PathBuf,
    backup_dir: Option<PathBuf>,
    last_backup: Option<i64>,
}

pub(crate) struct Storage {
    config_file: PathBuf,
    config: Config,
    pub(crate) backup_error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StorageInfo {
    pub(crate) data_dir: PathBuf,
    pub(crate) backup_dir: Option<PathBuf>,
    pub(crate) last_backup: Option<i64>,
    pub(crate) backup_error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct FolderEntry {
    path: PathBuf,
    name: String,
}

#[derive(Serialize)]
pub(crate) struct FolderListing {
    path: PathBuf,
    parent: Option<PathBuf>,
    folders: Vec<FolderEntry>,
}

pub(crate) fn list_folders(path: &Path) -> Result<FolderListing, AppError> {
    absolute(path)?;
    let path = fs::canonicalize(path).map_err(io_error)?;
    let mut folders = Vec::new();
    for entry in fs::read_dir(&path).map_err(io_error)? {
        let entry = entry.map_err(io_error)?;
        if entry.path().is_dir() {
            if let Some(name) = entry.file_name().to_str() {
                folders.push(FolderEntry {
                    path: entry.path(),
                    name: name.to_owned(),
                });
            }
        }
    }
    folders.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(FolderListing {
        parent: path.parent().map(Path::to_path_buf),
        path,
        folders,
    })
}

fn io_error(error: impl std::fmt::Display) -> AppError {
    AppError::Initialization(error.to_string())
}

fn absolute(path: &Path) -> Result<(), AppError> {
    if !path.is_absolute() {
        return Err(AppError::Invalid("Enter an absolute folder path.".into()));
    }
    Ok(())
}

fn ensure_dir(path: &Path) -> Result<PathBuf, AppError> {
    absolute(path)?;
    fs::create_dir_all(path).map_err(io_error)?;
    fs::canonicalize(path).map_err(io_error)
}

fn existing_database(dir: &Path) -> Result<bool, AppError> {
    absolute(dir)?;
    let file = dir.join(DATABASE);
    if !file.try_exists().map_err(io_error)? {
        return Ok(false);
    }
    let connection = Connection::open_with_flags(&file, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    let version: i64 = connection.pragma_query_value(None, "user_version", |row| row.get(0))?;
    let has_items: bool = connection.query_row(
        "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'items')",
        [],
        |row| row.get(0),
    )?;
    if !(1..=7).contains(&version) || !has_items {
        return Err(AppError::Invalid(
            "The destination contains an unrecognized or newer database.".into(),
        ));
    }
    Ok(true)
}

fn open(dir: &Path) -> Result<Repository, AppError> {
    let connection = Connection::open(dir.join(DATABASE))?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    Repository::initialize(connection)
}

// Only remove recognizable snapshot folders containing exactly the database.
fn trim_backups(dir: &Path, active_data_dir: &Path) -> Result<(), AppError> {
    let mut backups = Vec::new();
    for entry in fs::read_dir(dir).map_err(io_error)? {
        let entry = entry.map_err(io_error)?;
        if !entry.file_type().map_err(io_error)?.is_dir() || entry.path() == active_data_dir {
            continue;
        }
        let name = entry.file_name();
        let Some(timestamp) = name
            .to_str()
            .and_then(|name| name.strip_prefix("cetro-backup-"))
            .and_then(|value| value.parse::<i64>().ok())
            .filter(|value| *value >= 0 && name.to_str() == Some(&format!("cetro-backup-{value}")))
        else {
            continue;
        };
        let contents = fs::read_dir(entry.path())
            .map_err(io_error)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(io_error)?;
        if contents.len() == 1
            && contents[0].file_name() == DATABASE
            && contents[0].file_type().map_err(io_error)?.is_file()
            && existing_database(&entry.path()).unwrap_or(false)
        {
            backups.push((timestamp, entry.path()));
        }
    }
    backups.sort_by_key(|(timestamp, _)| *timestamp);
    let excess = backups.len().saturating_sub(BACKUP_LIMIT);
    for (_, folder) in backups.into_iter().take(excess) {
        fs::remove_file(folder.join(DATABASE)).map_err(io_error)?;
        fs::remove_dir(folder).map_err(io_error)?;
    }
    Ok(())
}

impl Storage {
    pub(crate) fn start(default_dir: PathBuf) -> Result<(Self, Repository), AppError> {
        let default_dir = ensure_dir(&default_dir)?;
        let config_file = default_dir.join("storage.json");
        let config: Config = if config_file.try_exists().map_err(io_error)? {
            serde_json::from_slice(&fs::read(&config_file).map_err(io_error)?).map_err(io_error)?
        } else {
            Config {
                data_dir: default_dir,
                backup_dir: None,
                last_backup: None,
            }
        };
        if !existing_database(&config.data_dir)? && config_file.exists() {
            return Err(AppError::Invalid(
                "The configured database could not be found.".into(),
            ));
        }
        let repository = open(&config.data_dir)?;
        Ok((
            Self {
                config_file,
                config,
                backup_error: None,
            },
            repository,
        ))
    }

    fn save(&self, config: &Config) -> Result<(), AppError> {
        let temp = self.config_file.with_extension("json.tmp");
        fs::write(&temp, serde_json::to_vec_pretty(config).map_err(io_error)?).map_err(io_error)?;
        fs::rename(temp, &self.config_file).map_err(io_error)
    }

    pub(crate) fn info(&self) -> StorageInfo {
        StorageInfo {
            data_dir: self.config.data_dir.clone(),
            backup_dir: self.config.backup_dir.clone(),
            last_backup: self.config.last_backup,
            backup_error: self.backup_error.clone(),
        }
    }

    pub(crate) fn probe(&self, path: &Path) -> Result<bool, AppError> {
        existing_database(path)
    }

    pub(crate) fn switch(
        &mut self,
        repository: &mut Repository,
        path: &Path,
        mode: &str,
    ) -> Result<(), AppError> {
        let dir = ensure_dir(path)?;
        if dir == self.config.data_dir {
            return Ok(());
        }
        let exists = existing_database(&dir)?;
        if !exists && mode != "migrate" && mode != "new" {
            return Err(AppError::Invalid(
                "Choose whether to migrate or start a new database.".into(),
            ));
        }
        if self.config.backup_dir.as_ref() == Some(&dir) {
            return Err(AppError::Invalid(
                "The data and backup folders must be different.".into(),
            ));
        }
        if !exists && mode == "migrate" {
            repository.snapshot(&dir.join(DATABASE))?;
        }
        let next = open(&dir)?;
        let config = Config {
            data_dir: dir,
            backup_dir: self.config.backup_dir.clone(),
            last_backup: None,
        };
        self.save(&config)?;
        *repository = next;
        self.config = config;
        self.backup_error = None;
        Ok(())
    }

    pub(crate) fn set_backup(&mut self, path: Option<&Path>) -> Result<(), AppError> {
        let dir = path.map(ensure_dir).transpose()?;
        if dir.as_ref() == Some(&self.config.data_dir) {
            return Err(AppError::Invalid(
                "The data and backup folders must be different.".into(),
            ));
        }
        let config = Config {
            data_dir: self.config.data_dir.clone(),
            backup_dir: dir,
            last_backup: None,
        };
        self.save(&config)?;
        self.config = config;
        self.backup_error = None;
        Ok(())
    }

    pub(crate) fn backup(
        &mut self,
        repository: &Repository,
        now: i64,
        dirty: bool,
    ) -> Result<(), AppError> {
        let Some(dir) = &self.config.backup_dir else {
            return Ok(());
        };
        if let Some(last) = self.config.last_backup {
            let elapsed = now.saturating_sub(last);
            if elapsed < 900 || (!dirty && elapsed < 86400) {
                if dir.exists() {
                    trim_backups(dir, &self.config.data_dir)?;
                }
                return Ok(());
            }
        }
        let dir = ensure_dir(dir)?;
        if dir == self.config.data_dir {
            return Err(AppError::Invalid(
                "The data and backup folders must be different.".into(),
            ));
        }
        let folder = dir.join(format!("cetro-backup-{now}"));
        fs::create_dir(&folder).map_err(io_error)?;
        if let Err(error) = repository.snapshot(&folder.join(DATABASE)) {
            let _ = fs::remove_file(folder.join(DATABASE));
            let _ = fs::remove_dir(&folder);
            return Err(error);
        }
        let config = Config {
            data_dir: self.config.data_dir.clone(),
            backup_dir: self.config.backup_dir.clone(),
            last_backup: Some(now),
        };
        self.save(&config)?;
        self.config = config;
        trim_backups(&dir, &self.config.data_dir)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct Fixture(PathBuf);
    impl Fixture {
        fn new() -> Self {
            let suffix = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let path = std::env::temp_dir().join(format!(
                "cetro-storage-test-{}-{suffix}",
                std::process::id()
            ));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }
    }
    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn migrates_loads_and_starts_fresh() {
        let fixture = Fixture::new();
        let (mut storage, mut repository) = Storage::start(fixture.0.join("default")).unwrap();
        repository.set_retention_period("month").unwrap();
        let migrated = fixture.0.join("migrated");
        assert!(!storage.probe(&migrated).unwrap());
        storage
            .switch(&mut repository, &migrated, "migrate")
            .unwrap();
        assert_eq!(repository.retention_period().unwrap(), "month");
        let fresh = fixture.0.join("fresh");
        storage.switch(&mut repository, &fresh, "new").unwrap();
        assert_eq!(repository.retention_period().unwrap(), "week");
        assert!(storage.probe(&migrated).unwrap());
        storage.switch(&mut repository, &migrated, "load").unwrap();
        assert_eq!(repository.retention_period().unwrap(), "month");
        drop(repository);
        let (reopened, repository) = Storage::start(fixture.0.join("default")).unwrap();
        assert_eq!(
            reopened.info().data_dir,
            fs::canonicalize(migrated).unwrap()
        );
        assert_eq!(repository.retention_period().unwrap(), "month");
    }

    #[test]
    fn backup_is_optional_throttled_and_reopens_as_a_database() {
        let fixture = Fixture::new();
        let (mut storage, repository) = Storage::start(fixture.0.join("default")).unwrap();
        storage.backup(&repository, 1000, true).unwrap();
        assert!(storage.info().last_backup.is_none());
        let data = storage.info().data_dir;
        assert!(storage.set_backup(Some(&data)).is_err());
        let backup = fixture.0.join("backup");
        storage.set_backup(Some(&backup)).unwrap();
        storage.backup(&repository, 1000, true).unwrap();
        repository.set_retention_period("month").unwrap();
        storage.backup(&repository, 1100, true).unwrap();
        assert_eq!(storage.info().last_backup, Some(1000));
        storage.backup(&repository, 1900, true).unwrap();
        assert_eq!(storage.info().last_backup, Some(1900));
        storage.backup(&repository, 2800, false).unwrap();
        assert_eq!(storage.info().last_backup, Some(1900));
        storage.backup(&repository, 88300, false).unwrap();
        assert_eq!(storage.info().last_backup, Some(88300));
        let snapshot = Connection::open(backup.join("cetro-backup-1900").join(DATABASE)).unwrap();
        let snapshot = Repository::initialize(snapshot).unwrap();
        assert_eq!(snapshot.retention_period().unwrap(), "month");
        storage.set_backup(None).unwrap();
        assert!(storage.info().backup_dir.is_none());
    }

    #[test]
    fn retains_five_recent_backups_without_removing_unrelated_or_active_folders() {
        let fixture = Fixture::new();
        let (mut storage, repository) = Storage::start(fixture.0.join("default")).unwrap();
        let backup = fixture.0.join("backup");
        storage.set_backup(Some(&backup)).unwrap();
        let unrelated = backup.join("cetro-backup-1");
        fs::create_dir(&unrelated).unwrap();
        fs::write(unrelated.join("notes.txt"), "keep").unwrap();
        for index in 0..8 {
            storage
                .backup(&repository, 1000 + index * 900, true)
                .unwrap();
        }
        assert!(!backup.join("cetro-backup-1000").exists());
        assert!(!backup.join("cetro-backup-1900").exists());
        assert!(!backup.join("cetro-backup-2800").exists());
        for index in 3..8 {
            assert!(backup
                .join(format!("cetro-backup-{}", 1000 + index * 900))
                .join(DATABASE)
                .exists());
        }
        assert!(unrelated.join("notes.txt").exists());
        let active = backup.join("cetro-backup-3700");
        trim_backups(&backup, &active).unwrap();
        assert!(active.join(DATABASE).exists());
    }

    #[test]
    fn rejects_unrecognized_databases_and_relative_paths() {
        let fixture = Fixture::new();
        let (mut storage, mut repository) = Storage::start(fixture.0.join("default")).unwrap();
        let other = fixture.0.join("other");
        fs::create_dir_all(&other).unwrap();
        Connection::open(other.join(DATABASE))
            .unwrap()
            .execute_batch("CREATE TABLE unrelated (id INTEGER)")
            .unwrap();
        assert!(storage.probe(&other).is_err());
        assert!(storage.switch(&mut repository, &other, "new").is_err());
        assert!(storage.set_backup(Some(Path::new("relative"))).is_err());
    }
}
