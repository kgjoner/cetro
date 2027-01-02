<h1 style="display: flex; align-items: center; gap: 10px;">
  <img src="src-tauri/icons/cetro-logo.png" alt="Cetro logo" width="40">
  Cetro
</h1>

> Personal organization app for managing work and tracking outcomes.

Cetro is a local-first desktop app for organizing work and keeping it connected to the larger outcomes it supports.

![Cetro work board](docs/images/cetro-board.png)

Open an item to edit details, relationships, and rich text descriptions.

![Cetro item panel](docs/images/cetro-item-panel.png)

## Features

- Five-level personal work model: Goal, Area, Project, Initiative, and Task
- Status boards tailored to each item level
- Parent filters, priorities, dates, Markdown descriptions, and item relationships
- Tags for categorizing items
- Archive for completed and canceled work
- Local SQLite data with configurable storage folders and optional backups
- Signed desktop updates for Linux, Windows, and macOS
- English, Brazilian Portuguese, and Spanish support

## Development

Requirements: Node.js 20.19+ (or 22.12+), pnpm, Rust, and the platform's Tauri prerequisites. On Ubuntu/WSL, install the native packages from the [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/). Then run `pnpm install` and `pnpm tauri dev`.

The UI uses React, Vite, and Tailwind CSS. Tauri commands own item validation and timestamps; SQLite stores items under the operating system's application data directory.

Build the desktop bundle with `pnpm tauri build`. To build only the frontend assets, use `pnpm build`.

## Tests

Run the Rust item validation and SQLite repository tests with `cd src-tauri && cargo test --locked --no-default-features --lib`. Install the Playwright browser once with `pnpm exec playwright install chromium`, then run the board interaction tests with `pnpm test:e2e`. `pnpm test:e2e:coverage` runs unit coverage, requires 80% statements/branches/functions/lines for the focused TypeScript utilities, requires all 66 Playwright tests to pass, and reports React source coverage without failing on browser-only native surfaces.

## Desktop distribution

Every push to `main` starts [the distribution workflow](.github/workflows/distribute.yml). It runs the frontend build, Rust library tests, and Playwright tests before calculating a version and building native installers on Linux, Windows, and macOS. Successful builds are published together as `@<owner>/cetro-desktop` on GitHub Packages. The package contains installers under `installers/<platform>/`.

Versioning starts from the greater of the version in `package.json` and the latest stable `vX.Y.Z` Git tag. Conventional Commit breaking changes bump the major version, `feat` commits bump the minor version, and `fix` or `perf` commits bump the patch version when no higher signal exists. Other commits are ignored. If no release signal exists, the workflow stops after version analysis. Breaking changes include `type(scope)!:` and `BREAKING CHANGE:` footers. The highest applicable change since the last tag wins. The workflow applies the version to the build files in the runner and creates an annotated Git tag and GitHub release with the same changelog after publication. Version changes are not committed to `main`.

Linux produces Debian and AppImage bundles, Windows produces MSI and NSIS installers, and macOS produces a DMG for the runner's architecture. The workflow also signs the Tauri updater packages and publishes `latest.json` for in-app installation. Configure the `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository secrets with the generated signing key and its password. The public key is already configured in the Tauri settings; never commit the private key.

Distribution runs are queued to avoid simultaneous version publication. GitHub supports up to 100 pending runs in the queue.

## Browser development data

Run `pnpm dev` and open the displayed URL. The browser uses an in-memory
development backend seeded from [dev/items.json](dev/items.json). Every new Vite
server instance starts with the same items and timestamps. Browser reloads
and UI hot updates retain edits while the server is running. Restarting the
server discards them. Editing Vite configuration or its dependencies can cause
Vite to restart the server.

The seed includes all five item types, a full parent chain, skipped levels,
standalone items, workflow statuses, priorities, dates, Markdown and long
titles. Completed items have fixed historical dates and appear in Archive
once outside the board retention window.

The Tauri desktop development app uses a separate temporary SQLite database. Playwright
installs its own isolated Tauri mock in each browser context, so its tests
start empty unless a test explicitly seeds items.

## Desktop development data

`pnpm tauri dev` creates a fresh SQLite database in a unique temporary
directory and loads the same [seed](dev/items.json) on every launch.
Edits survive frontend hot reloads during that session. The temporary
directory is removed when the application state is dropped. An abrupt
termination may leave a temporary directory behind.

The existing application database and its storage settings are left intact.
Desktop production builds continue to use the normal local data folder.
Changing the data folder in Settings during development can still explicitly
select or write to another location.
