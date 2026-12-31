use semver::Version;
#[cfg(feature = "desktop")]
use serde::Deserialize;
use serde::Serialize;

#[cfg(feature = "desktop")]
const REPOSITORY: &str = match option_env!("CETRO_GITHUB_REPOSITORY") {
    Some(repository) => repository,
    None => "kgjoner/cetro",
};

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum ReleaseKind {
    Patch,
    Minor,
    Major,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReleaseInfo {
    pub(crate) current_version: String,
    pub(crate) available: Option<AvailableRelease>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct AvailableRelease {
    pub(crate) version: String,
    pub(crate) kind: ReleaseKind,
    pub(crate) notes: String,
    pub(crate) url: String,
}

#[cfg(feature = "desktop")]
#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    body: Option<String>,
    draft: bool,
    prerelease: bool,
}

#[cfg(feature = "desktop")]
pub(crate) async fn check_release() -> Result<ReleaseInfo, String> {
    let current = Version::parse(env!("CARGO_PKG_VERSION")).map_err(|e| e.to_string())?;
    let client = reqwest::Client::builder()
        .user_agent("Cetro")
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let response = client
        .get(format!(
            "https://api.github.com/repos/{REPOSITORY}/releases/latest"
        ))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let available = if response.status() == reqwest::StatusCode::NOT_FOUND {
        None
    } else {
        let release: GitHubRelease = response
            .error_for_status()
            .map_err(|e| e.to_string())?
            .json()
            .await
            .map_err(|e| e.to_string())?;
        let tag = release
            .tag_name
            .strip_prefix('v')
            .ok_or_else(|| "The latest release has an unrecognized version.".to_string())?;
        let candidate = Version::parse(tag)
            .map_err(|_| "The latest release has an unrecognized version.".to_string())?;
        if release.draft || release.prerelease {
            None
        } else {
            available_release(&current, &candidate, release.body, REPOSITORY)
        }
    };
    Ok(ReleaseInfo {
        current_version: current.to_string(),
        available,
    })
}

#[cfg(feature = "desktop")]
pub(crate) async fn open_release(version: String) -> Result<(), String> {
    let version = Version::parse(&version).map_err(|_| "Invalid release version.".to_string())?;
    if !version.pre.is_empty() || !version.build.is_empty() {
        return Err("Invalid release version.".into());
    }
    let url = release_page(REPOSITORY, &version);
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        #[cfg(target_os = "windows")]
        let result = std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &url])
            .status();
        #[cfg(target_os = "macos")]
        let result = std::process::Command::new("open").arg(&url).status();
        #[cfg(target_os = "linux")]
        let result = std::process::Command::new("xdg-open").arg(&url).status();
        let status = result.map_err(|e| e.to_string())?;
        if status.success() {
            Ok(())
        } else {
            Err("Could not open the browser.".into())
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

pub(crate) fn release_page(repository: &str, version: &Version) -> String {
    format!("https://github.com/{repository}/releases/tag/v{version}")
}

pub(crate) fn classify(current: &Version, candidate: &Version) -> Option<ReleaseKind> {
    if !candidate.pre.is_empty() || !candidate.build.is_empty() || candidate <= current {
        return None;
    }
    Some(if candidate.major > current.major {
        ReleaseKind::Major
    } else if candidate.minor > current.minor {
        ReleaseKind::Minor
    } else {
        ReleaseKind::Patch
    })
}

pub(crate) fn available_release(
    current: &Version,
    candidate: &Version,
    notes: Option<String>,
    repository: &str,
) -> Option<AvailableRelease> {
    classify(current, candidate).map(|kind| AvailableRelease {
        version: candidate.to_string(),
        kind,
        notes: notes.unwrap_or_default(),
        url: release_page(repository, candidate),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_against_installed_version() {
        let current = Version::parse("1.2.3").unwrap();
        for (version, expected) in [
            ("1.2.4", Some(ReleaseKind::Patch)),
            ("1.3.1", Some(ReleaseKind::Minor)),
            ("2.0.1", Some(ReleaseKind::Major)),
            ("1.2.3", None),
            ("1.2.2", None),
            ("2.0.0-beta.1", None),
        ] {
            assert_eq!(
                classify(&current, &Version::parse(version).unwrap()),
                expected
            );
        }
    }
}
