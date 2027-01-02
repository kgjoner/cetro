# Architecture decision

## Decision

Build the app as a local-first desktop application using **React, Vite, and Tailwind CSS** for the TypeScript UI and **Rust with Tauri for the application backend**. Use **SQLite** for local persistence and **pnpm** for JavaScript package management. Use **Playwright** for UI end-to-end testing. This direction favors a native desktop experience and local data access while keeping the UI in TypeScript and the backend in one systems language.

The app is a single-user application. No account, hosted service, collaboration, or sync is part of this decision.

## Responsibility boundaries

- **TypeScript UI:** presentation and interaction. It calls a small, explicit set of Tauri commands and does not contain authoritative domain rules or access SQLite directly.
- **Frontend build and styling:** Vite builds the React UI; Tailwind CSS provides utility styling. Avoid adding a component library until a concrete need appears.
- **UI testing:** Playwright covers user-visible flows through the rendered UI.
- **Rust application backend:** domain rules and application operations, such as capturing, editing, linking, completing, and searching items. Tauri commands form the boundary exposed to the UI.
- **Rust persistence layer:** SQLite connection, schema migrations, parameterized queries, and row/domain mapping. Store schema migrations and application queries in `.sql` files. Do not use an ORM; keep SQL explicit and behind this boundary.
- **SQLite:** the user's local application data. Keep schema constraints and application rules aligned where practical.

Keep these as modules in one desktop application initially. Do not split into services or a pnpm workspace without a concrete need. The Rust backend is the source of truth for behavior; avoid duplicating business rules in TypeScript.

Current Rust backend module organization keeps one bounded context in a modular monolith:
- `contexts/work` for work items and tags, with `domain`, `use_cases`, `gateway`, and `infra`
  - `domain` separates core entities and value-like types from query/read view models
  - entities own item lifecycle and validation rules; `use_cases` orchestrates workflow interactions
  - `infra` persists prepared entities through the domain repository port without applying domain validation

Non-domain capabilities are modeled as technical services and gateways:
- `services/storage` for data-directory and backup behavior
- `services/release` for release discovery and classification
- `contexts/work/gateway` for work command controllers and presenters
- `startup` as the composition root where Tauri commands are mounted and non-domain service commands are declared

There is no `shared` backend context at this stage. Cross-context extraction should be introduced only when at least two bounded contexts need the same logic with stable semantics.

## Build and distribution

Tauri packages the frontend assets and native backend into platform-specific desktop distributions. Expect separate builds for Windows, macOS, and Linux, with platform and CPU architecture compatibility taken into account. A distribution is generally an installer or application package, not one universal executable. The distribution workflow creates signed Tauri updater artifacts and a platform manifest attached to each stable GitHub release.

Tauri uses the platform webview: WebView2 on Windows, WebKit on macOS, and WebKitGTK on Linux. Windows 11 normally includes WebView2; installer configuration can check/install it or bundle its runtime for offline installation. Linux packages may depend on system WebKitGTK libraries. Package format, signing, update delivery, and supported OS versions should be decided when target platforms are selected.

Mobile targets are technically possible with Tauri, but they are not included in the initial platform commitment. Shared UI does not remove platform-specific work for packaging, storage, and native capabilities.

## Data-model boundary

The product brief remains authoritative for the proposed shared `Item` model, distinct type/status fields, optional single-parent containment, separate contribution links, and many-to-many Goal-to-Area relationship. This architecture does not settle other relationship rules, goal maintenance behavior, or workflow configuration.

Plan for a human-readable export or backup path before treating the SQLite file as the only safe copy. The format and attachment handling remain undecided.

## Open implementation choices

- First release OS targets and minimum supported versions.
- SQLite Rust library/driver and how SQL files are loaded or checked.
- Rust/backend test approach and any additional test tooling beyond Playwright for UI flows.
- Backup/export format and whether attachments are in scope.
- Supported OS versions and any additional installer formats.


## Release discovery

The desktop Rust backend queries the repository's latest GitHub release and classifies it against the installed package version. The React release store schedules checks and presents results. When the user chooses to update, the Tauri updater validates the signed release manifest and package, installs it, and restarts the desktop app.

The configured updater public key is safe to commit. Release builds require the corresponding
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` GitHub Actions secrets.
Never commit the private key. The workflow publishes `latest.json`, updater packages, and
signatures alongside the regular installers.

The GitHub repository defaults to `kgjoner/cetro`. Desktop builds can override it with the
`CETRO_GITHUB_REPOSITORY` build environment variable, using the `owner/repository` form.
The value is compiled into the application. The Vite development backend reads the same
variable from the environment when the dev server starts. Rebuild or restart after changing it.
This public repository identifier is not a secret.
