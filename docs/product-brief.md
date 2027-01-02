# Product brief

## Purpose

A local app for personal use that helps organize work between everyday actions and high-level aspirations. It should let a person see how tasks contribute to larger efforts and how larger efforts support the life they want to build.

## Proposed model

| Level | Working name | Examples | Initial shape |
| --- | --- | --- | --- |
| 5 | Goal | Financial independence, travel the world, marry, health, virtues, friendships | An intended outcome or good to pursue |
| 4 | Area | Company, side job, gym club, relationship, soccer team | An ongoing domain of responsibility.  |
| 3 | Project | Company Platform, MyNewApp, Weekend Trip, Birthday Party | A bounded effort |
| 2 | Initiative | User authentication flow, reservations, Plato study | A meaningful component or stream of work within a project |
| 1 | Task | A concrete todo | An actionable next step |

The table is a starting model, not a requirement that every item have exactly one parent at every level. But if a parent is set, it must be from a higher level: a Task cannot be parent of a Project, for exemple, but a Project may be a parent for a Task. One item may have many children.

## Product principles

1. **Make contribution visible.** A person should be able to move from a task toward its initiative, project, area, and related goals without treating every relationship as a strict tree.
2. **Separate type from progress.** Item types describe what an item is; workflow columns such as “execution” or “done” describe where it is.
3. **Keep the first product personal and local.** The intended use is one person on a local app. Sync, accounts, sharing, and hosted services are not part of the concept unless deliberately added later.
4. **Avoid hierarchy for hierarchy’s sake.** Capture should remain quick. A task should not need a fully populated five-level chain to be useful.
5. **Force status till execution**: if an item have any of its children out of backlog and parent is still in backlog, move parent to the first non-backlog status.
6. **But do not force any other status**: validation and completion should be an explicit action; child completion can inform a parent but should not silently complete it.

## Early product direction

- Use a board or flow appropriate to the item's context rather than one universal kanban.
- Treat item type and workflow status as separate concepts.
- Allow incomplete context while capturing. The only two required things are title and type.

## Prototype data-model direction

- Use a shared `Item` entity with a type discriminator (`Goal`, `Area`, `Project`, `Initiative`, or `Task`) and common fields. Add type-specific detail only when needed.
- Represent containment separately from contribution. The starting proposal is an optional single parent per item, with multiple children allowed, and a separate many-to-many item-link relation for links such as support or contribution.
- Keep workflow status separate from item type.

These are prototype proposals except for the stated Goal-to-Area relationship and the distinction between type and status. Valid parent-child type combinations and the exact link vocabulary remain open.

## First implementation decision

Each type has its own allowed statuses and display order. Tasks use Backlog, To Do, Execution, Validation, Done, and Canceled. Initiatives use Backlog, Refinement, Execution, Validation, Done, and Canceled. Projects, Areas, and Goals use Backlog, Active, Suspended, Done, and Canceled. Users may move between allowed statuses subject to the hierarchy rules below. Canceled remains off the work board.

## Status transitions and dates

- Creating, moving, or reparenting an item in any status other than Backlog, Done, or Canceled changes any Backlog, Done, or Canceled ancestors to Active for Goals, Areas, and Projects, or Refinement for Initiatives. The app informs the user of each change.
- Moving an item to Done or Canceled requires all descendants to be Done or Canceled. The app rejects the move when any descendant remains unfinished.
- Creating a task in Execution or moving it to Execution fills missing start and due dates with the local date. A missing target date takes the resulting due date. Existing dates are preserved.

## Parent relation implementation decision

An item may have one optional parent and any number of direct children. A parent must be a superior item type in the Goal → Area → Project → Initiative → Task order. Parent selection excludes the item itself and its descendants so the relation cannot form a cycle.

## Not decided

See [open questions](open-questions.md). These are product decisions to resolve before they harden into data-model or interface assumptions.

The initial visual theme proposal is recorded in [UI guidelines](ui-guidelines.md). It defines replaceable semantic color and typography tokens, not a commitment to a particular final palette.

## Completion history and work-board retention

- `Done` items remain on the work board for one week after completion by default; the setting can be changed to one day, two weeks, one month, or one quarter.
- `Canceled` items do not appear on the work board. Both Done and Canceled items remain available on the Archive page.
- Completion time is stored separately from last update time. Editing a completed item does not restart its board-retention period; reopening it clears the completion time.
- The Archive page separates Done and Canceled items and supports title search and item-type filtering. Each list is ordered by most recently updated.

## Interface language

- The interface is available in English, Brazilian Portuguese, and Spanish. Cetro remains untranslated.
- Language can be set explicitly in Settings or follow the operating system language; unsupported system languages fall back to English.
- The choice is stored locally on the device.

## Work board parent filter

The work board can filter the selected level by a parent item. The filter includes direct children and descendants through any number of parent relationships. The item count reflects the filtered board, including its existing completion retention rules. Clearing the filter restores the selected level's full board. The filter remains selected when switching levels during the board visit.

## Local data storage and backups

- The default database lives in the operating system's application-data folder. Settings can select another folder. A small locator file remains in the default folder so Cetro can find the database on restart.
- Selecting a folder with an existing Cetro database loads it. For an empty destination, the user chooses to copy the current database or start fresh. The original database is retained.
- Backups are optional and disabled by default. While Cetro is open, it checks once per minute. It creates a snapshot promptly when a backup folder is first configured, then at most once every 15 minutes when data changes, or once every 24 hours when unchanged.
- Each backup is a separate timestamped folder containing `cetro.sqlite3`. Select that folder as the data folder to load the snapshot. Cetro keeps the five most recent backups and removes older recognized snapshots automatically. The active data folder and folders containing other files are preserved.
- Data and backup folders must differ. The sidebar shows the active data path and backup status.

## Desktop update discovery

- Cetro checks the latest stable GitHub release on desktop startup and every six hours while open. Settings also offers a manual check.
- Available releases appear in a persistent notice and in Settings with their release notes. Users can install the signed desktop update in the app or open the GitHub release page to download an installer.
- Dismissing the notice hides it for the current app session. It returns on the next startup if the release is still available. Settings continues to show the release.
- Offline checks and failed updates do not interrupt normal use. Updates are signed, downloaded only after the user chooses to install, and the app restarts after installation.
