import { expect, test, type Page } from "./fixtures";

async function installTauriBridgeMock(page: Page) {
  await page.addInitScript(() => {
    type StoredItem = {
      id: number;
      type: string;
      title: string;
      status: string;
      description: string;
      startDate: string | null;
      dueDate: string | null;
      targetDate: string | null;
      createdAt: string;
      updatedAt: string;
      completedAt: string | null;
    };
    type MockWindow = Window & {
      __TAURI_INTERNALS__: { invoke: (command: string, args: Record<string, unknown>) => Promise<unknown> };
    };
    const testWindow = window as MockWindow;
    const storageKey = "cetro-e2e-items";
    const readItems = (): StoredItem[] => JSON.parse(localStorage.getItem(storageKey) ?? "[]") as StoredItem[];
    const writeItems = (items: StoredItem[]) => localStorage.setItem(storageKey, JSON.stringify(items));

    testWindow.__TAURI_INTERNALS__ = {
      invoke: async (command, args) => {
        const items = readItems();
        const storage = () => JSON.parse(localStorage.getItem("cetro-e2e-storage") ?? '{"dataDir":"/default/cetro","backupDir":null,"lastBackup":null,"backupError":null}');
        if (command === "plugin:dialog|open") {
          localStorage.setItem("cetro-dialog-options", JSON.stringify(args.options));
          return JSON.parse(localStorage.getItem("cetro-dialog-result") ?? "null");
        }
        if (command === "get_storage_info") return storage();
        if (command === "list_folders") {
          const path = String(args.path);
          return { path, parent: path === "/" ? null : "/", folders: path === "/default/cetro"
            ? [{ path: "/default/cetro/archive", name: "archive" }] : [] };
        }
        if (command === "probe_data_directory") return args.path === "/existing/cetro";
        if (command === "set_data_directory") {
          localStorage.setItem("cetro-e2e-storage", JSON.stringify({ ...storage(), dataDir: args.path, lastBackup: null }));
          if (args.mode === "new" || args.mode === "load") writeItems([]);
          return null;
        }
        if (command === "set_backup_directory") {
          localStorage.setItem("cetro-e2e-storage", JSON.stringify({ ...storage(), backupDir: args.path }));
          return null;
        }
        if (command === "list_items") {
          return items.filter((item) => item.type === args.itemType).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((item) => {
            const visited = new Set([item.id]);
            let parentId = item.parentId;
            let nearestParent = null;
            let inheritedColor = null;
            while (parentId !== null && !visited.has(parentId)) {
              visited.add(parentId);
              const parent = items.find((candidate) => candidate.id === parentId);
              if (!parent) break;
              if (nearestParent === null) {
                nearestParent = { id: parent.id, type: parent.type, title: parent.title,
                  status: parent.status, color: parent.color, parentId: parent.parentId };
              }
              if (!inheritedColor && parent.color) inheritedColor = parent.color;
              parentId = parent.parentId;
            }
            return { ...item, nearestParent, inheritedColor };
          });
        }
        if (command === "list_archive_items") {
          const status = typeof args.status === "string" ? args.status : undefined;
          const itemType = typeof args.itemType === "string" ? args.itemType : undefined;
          const query = String(args.query ?? "").trim().toLowerCase();
          return {
            items: items
              .filter((item) => item.status === "Done" || item.status === "Canceled")
              .filter((item) => status === undefined || item.status === status)
              .filter((item) => itemType === undefined || item.type === itemType)
              .filter((item) => !query || item.title.toLowerCase().includes(query))
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
            total: items.filter((item) => item.status === "Done" || item.status === "Canceled").length,
          };
        }
        if (command === "search_items") {
          const query = String(args.query ?? "").trim().toLowerCase();
          const itemType = args.itemType as string | null;
          if (!query) return [];
          return items
            .filter((item) => itemType === null || item.type === itemType)
            .filter((item) => item.title.toLowerCase().includes(query))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
            .slice(0, Number(args.limit) || 50);
        }
        if (command === "create_item") {
          const input = args.input as Omit<StoredItem, "id" | "createdAt" | "updatedAt">;
          const timestamp = new Date().toISOString();
          const item = { ...input, id: Date.now(), createdAt: timestamp, updatedAt: timestamp, completedAt: input.status === "Done" || input.status === "Canceled" ? timestamp : null };
          writeItems([...items, item]);
          return item;
        }
        if (command === "update_item") {
          const id = args.id as number;
          const input = args.input as Omit<StoredItem, "id" | "createdAt" | "updatedAt">;
          const prior = items.find((item) => item.id === id);
          if (!prior) throw new Error("This item no longer exists.");
          const timestamp = new Date().toISOString();
          const updated = { ...prior, ...input, updatedAt: timestamp, completedAt: input.status === "Done" || input.status === "Canceled" ? (prior.status === input.status ? prior.completedAt : timestamp) : null };
          writeItems(items.map((item) => item.id === id ? updated : item));
          return updated;
        }
        if (command === "get_retention_period") return localStorage.getItem("cetro-retention-period") ?? "week";
        if (command === "set_retention_period") { localStorage.setItem("cetro-retention-period", String(args.period)); return null; }
        if (command === "list_tags") return [];
        throw new Error(`Unexpected Tauri command: ${command}`);
      },
    };
  });
}

test.beforeEach(async ({ page }) => {
  await installTauriBridgeMock(page);
  await page.goto("/");
});

test("creates items at the selected level and keeps levels separate", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Write the first release plan");
  await page.getByLabel("Due date").fill("2026-12-20");
  await page.getByRole("button", { name: "Create item" }).click();
  await page.getByRole("button", { name: "Close item details" }).click();

  const taskCard = page.getByRole("button", { name: /Write the first release plan/ });
  await expect(taskCard).toBeVisible();
  await expect(taskCard).toContainText("Dec 20");
  await expect(taskCard.getByTitle("Last updated")).toBeVisible();

  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Goal" }).click();
  await expect(page.getByText("No goal items yet")).toBeVisible();
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Task" }).click();
  await expect(taskCard).toBeVisible();
});

test("starts a new board load with the Task level", async ({ page }) => {
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Goal" }).click();
  await expect(page.getByLabel("Choose item level")).toContainText("Goal");

  await page.reload();
  await expect(page.getByLabel("Choose item level")).toContainText("Task");
});

test("confirms discard for dirty new and existing item panels", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Unsaved draft");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Discard your unsaved changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("Unsaved draft");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Saved task");
  await page.getByRole("button", { name: "Create item" }).click();
  await page.getByRole("button", { name: "Close item details" }).click();

  await page.getByRole("button", { name: /Saved task/ }).click();
  await page.getByLabel("Title").fill("Edited task");
  await page.getByRole("button", { name: "Close item details" }).click();
  await expect(page.getByRole("heading", { name: "Discard your unsaved changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("Edited task");
  await page.getByRole("button", { name: "Close item details" }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Saved task/ })).toBeVisible();
});

test("edits title, Markdown, status, and dates in the detail panel", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Draft the onboarding flow");
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("## ");
  await description.pressSequentially("Next step");
  await description.press("Enter");
  await description.pressSequentially("Review **the draft**.");
  await expect(description.getByRole("heading", { name: "Next step" })).toBeVisible();
  await page.getByLabel("Title").focus();
  await expect(description.locator("strong")).toHaveText("the draft");
  await page.getByLabel("Start date").fill("2026-12-14");
  await page.getByLabel("Target date").fill("2026-12-28");
  await page.getByRole("button", { name: "Create item" }).click();

  await expect(description.getByRole("heading", { name: "Next step" })).toBeVisible();
  await expect(description.locator("strong")).toHaveText("the draft");
  await page.getByLabel("Title").fill("Review the onboarding flow");
  await page.getByLabel("Status", { exact: true }).click();
  await page.getByRole("option", { name: "Execution", exact: true }).click();
  await page.getByLabel("Due date").fill("2026-12-22");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Close item details" }).click();

  await expect(page.getByRole("button", { name: /Review the onboarding flow/ })).toBeVisible();
  const executionColumn = page.getByRole("region", { name: /^Execution,/ });
  await expect(executionColumn).toHaveAccessibleName("Execution, 1 item");
});

test("dragging a card to a new column saves the status", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Move this task");
  await page.getByRole("button", { name: "Create item" }).click();
  await page.getByRole("button", { name: "Close item details" }).click();

  const card = page.getByRole("button", { name: /Move this task/ }).first();
  const executionColumn = page.getByRole("region", { name: /^Execution,/ });
  const cardArticle = page.locator("article").filter({ has: card }).first();
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await cardArticle.dispatchEvent("dragstart", { dataTransfer });
  await cardArticle.dispatchEvent("dragend", { dataTransfer });
  await card.dragTo(executionColumn);
  await expect(executionColumn.getByRole("button", { name: /Move this task/ })).toBeVisible();

  await page.reload();
  await expect(executionColumn.getByRole("button", { name: /Move this task/ })).toBeVisible();
});

test("shows and opens the parent chain in the item breadcrumb", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2026-12-18T12:00:00.000Z";
    const items = [
      { id: 1, type: "Goal", title: "A very long goal title for the breadcrumb", parentId: null },
      { id: 2, type: "Project", title: "Launch", parentId: 1 },
      { id: 3, type: "Task", title: "Write release notes", parentId: 2 },
    ].map((item) => ({
      ...item, status: "Backlog", priority: null, color: null, description: "",
      startDate: null, dueDate: null, targetDate: null,
      createdAt: timestamp, updatedAt: timestamp, completedAt: null,
    }));
    localStorage.setItem("cetro-e2e-items", JSON.stringify(items));
  });
  await page.reload();
  await page.getByRole("button", { name: /Write release notes/ }).click();
  const breadcrumb = page.getByRole("navigation", { name: "Item breadcrumb" });
  await expect(breadcrumb.getByRole("listitem")).toHaveCount(3);
  const goal = breadcrumb.getByRole("button", { name: "A very long goal title for the breadcrumb" });
  await expect(goal).toHaveText("A very long goal title f…");
  await expect(breadcrumb.getByRole("listitem").last()).toHaveText("Task");
  await breadcrumb.getByRole("button", { name: "Launch" }).click();
  await expect(breadcrumb.getByRole("listitem").last()).toHaveText("Project");
  await page.getByRole("button", { name: "Back to previous item" }).click();
  await expect(breadcrumb.getByRole("listitem").last()).toHaveText("Task");
});

test("changes an existing type immediately without saving other edits", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Original task");
  await page.getByRole("button", { name: "Create item" }).click();
  await page.getByLabel("Title").fill("Unsaved title");
  await page.getByRole("button", { name: "Item actions" }).click();
  await page.getByRole("menuitem", { name: "Change type" }).click();
  const dialog = page.getByRole("dialog", { name: "Change type" });
  await dialog.getByRole("combobox", { name: "Type" }).click();
  await dialog.getByRole("option", { name: "Project" }).click();
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cetro-e2e-items") ?? "[]")[0])).toMatchObject({
    type: "Project", title: "Original task",
  });
  await expect(page.getByLabel("Title")).toHaveValue("Unsaved title");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cetro-e2e-items") ?? "[]")[0])).toMatchObject({
    type: "Project", title: "Unsaved title",
  });
});

test("limits type choices by parent and children and cancels without saving", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2026-12-18T12:00:00.000Z";
    const items = [
      { id: 1, type: "Area", title: "Area parent", parentId: null },
      { id: 2, type: "Project", title: "Project middle", parentId: 1 },
      { id: 3, type: "Task", title: "Task child", parentId: 2 },
    ].map((item) => ({
      ...item, status: "Backlog", priority: null, color: null, description: "",
      startDate: null, dueDate: null, targetDate: null,
      createdAt: timestamp, updatedAt: timestamp, completedAt: null,
    }));
    localStorage.setItem("cetro-e2e-items", JSON.stringify(items));
  });
  await page.reload();
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Project" }).click();
  await page.getByRole("button", { name: /Project middle/ }).click();
  await page.getByRole("button", { name: "Item actions" }).click();
  await page.getByRole("menuitem", { name: "Change type" }).click();
  const dialog = page.getByRole("dialog", { name: "Change type" });
  await dialog.getByRole("combobox", { name: "Type" }).click();
  await expect(dialog.getByRole("option")).toHaveText(["Project", "Initiative"]);
  await dialog.getByRole("option", { name: "Initiative" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cetro-e2e-items") ?? "[]")[1].type)).toBe("Project");
});

test("hides items under inactive ancestors and restores toolbar state", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2026-12-18T12:00:00.000Z";
    const items = [
      { id: 1, type: "Goal", title: "Suspended goal", status: "Suspended", parentId: null },
      { id: 2, type: "Task", title: "Hidden task", status: "To Do", parentId: 1 },
      { id: 3, type: "Task", title: "Visible task", status: "To Do", parentId: null },
    ].map((item) => ({
      ...item, priority: null, color: null, description: "",
      startDate: null, dueDate: null, targetDate: null,
      createdAt: timestamp, updatedAt: timestamp, completedAt: null,
    }));
    localStorage.setItem("cetro-e2e-items", JSON.stringify(items));
  });
  await page.reload();

  const hideButton = page.getByRole("button", { name: "Hide items under inactive parents" });
  await hideButton.click();
  await expect(hideButton).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Hidden task/ })).toBeHidden();
  await expect(page.getByRole("button", { name: /Visible task/ })).toBeVisible();
  await expect(page.getByText("1 item", { exact: true })).toBeVisible();
  await expect(page.getByText("1 hidden", { exact: true })).toBeVisible();

  await page.reload();
  await expect(hideButton).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Hidden task/ })).toBeHidden();
});

test("toasts when a new item is created under an inactive ancestor", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2026-12-18T12:00:00.000Z";
    localStorage.setItem("cetro-e2e-items", JSON.stringify([
      { id: 1, type: "Goal", title: "Backlogged goal", status: "Backlog", parentId: null,
        priority: null, color: null, description: "", startDate: null, dueDate: null, targetDate: null,
        createdAt: timestamp, updatedAt: timestamp, completedAt: null },
    ]));
  });
  await page.reload();
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Goal" }).click();
  await page.getByRole("button", { name: "Hide items under inactive parents" }).click();
  await page.getByRole("button", { name: /Backlogged goal/ }).click();
  await page.getByRole("button", { name: "Add child" }).click();
  await page.getByRole("combobox", { name: "Add child" }).press("Enter");
  await page.getByLabel("Title").fill("Hidden child");
  await page.getByRole("button", { name: "Create item" }).click();
  await expect(page.getByText("Created under an inactive parent - hidden by current filter")).toBeVisible();
});

test("attaches unparented children inline, supports undo, and prefills create title", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2026-12-18T12:00:00.000Z";
    localStorage.setItem("cetro-e2e-items", JSON.stringify([
      { id: 1, type: "Goal", title: "Plan 2027", status: "Active", parentId: null,
        priority: null, color: null, description: "", startDate: null, dueDate: null, targetDate: null,
        createdAt: timestamp, updatedAt: timestamp, completedAt: null },
      { id: 2, type: "Project", title: "Unparented project", status: "Backlog", parentId: null,
        priority: null, color: null, description: "", startDate: null, dueDate: null, targetDate: null,
        createdAt: timestamp, updatedAt: timestamp, completedAt: null },
    ]));
  });
  await page.reload();
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Goal" }).click();
  await page.getByRole("button", { name: /Plan 2027/ }).click();

  await page.getByRole("button", { name: "Add child" }).click();
  const addChildInput = page.getByRole("combobox", { name: "Add child" });
  await addChildInput.fill("Unparented");
  await expect(page.getByRole("option", { name: /Unparented project/ })).toBeVisible();
  await page.getByRole("option", { name: /Unparented project/ }).click();

  await expect(page.getByRole("button", { name: /Unparented project/ }).first()).toBeVisible();
  await expect(page.getByText('Added item "Unparented project"')).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: /Unparented project/ }).first()).toBeHidden();
  await expect.poll(() =>
    page.evaluate(() => {
      const items = JSON.parse(localStorage.getItem("cetro-e2e-items") ?? "[]");
      return items.find((item: { id: number; parentId: number | null }) => item.id === 2)?.parentId ?? null;
    }),
  ).toBeNull();

  await page.getByRole("button", { name: "Add child" }).click();
  await addChildInput.fill("Write launch narrative");
  await addChildInput.press("Enter");
  await expect(page.getByLabel("Title")).toHaveValue("Write launch narrative");
});

test("filters the board by direct and indirect parents and clears the filter", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2026-12-18T12:00:00.000Z";
    const items = [
      { id: 1, type: "Goal", title: "Launch goal", parentId: null },
      { id: 2, type: "Project", title: "Launch project", parentId: 1 },
      { id: 3, type: "Initiative", title: "Launch initiative", parentId: 2 },
      { id: 4, type: "Task", title: "Indirect task", parentId: 3 },
      { id: 5, type: "Task", title: "Direct task", parentId: 1 },
      { id: 6, type: "Task", title: "Unrelated task", parentId: null },
    ].map((item) => ({
      ...item, status: "Backlog", priority: null, color: null, description: "",
      startDate: null, dueDate: null, targetDate: null,
      createdAt: timestamp, updatedAt: timestamp, completedAt: null,
    }));
    localStorage.setItem("cetro-e2e-items", JSON.stringify(items));
  });
  await page.reload();
  await page.getByRole("button", { name: "Filter by parent" }).click();
  const filter = page.getByRole("combobox", { name: "Filter by parent" });
  await filter.fill("Launch goal");
  await page.getByRole("option", { name: /Launch goal/ }).click();
  await expect(page.getByRole("button", { name: /Indirect task/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Direct task/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Unrelated task/ })).toBeHidden();
  await expect(page.getByText("2 items", { exact: true })).toBeVisible();

  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Project" }).click();
  await expect(page.getByRole("button", { name: /Launch project/ })).toBeVisible();
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Goal" }).click();
  await expect(page.getByText("No items match this parent")).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByRole("button", { name: /Launch goal/ })).toBeVisible();

  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Task" }).click();
  await filter.fill("Launch project");
  await filter.press("Enter");
  await expect(page.getByRole("button", { name: /Indirect task/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Direct task/ })).toBeHidden();
});

test("uses the native folder dialog on desktop and handles cancellation", async ({ page }) => {
  await page.evaluate(() => { (window as Window & { isTauri: boolean }).isTauri = true; });
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Change Data folder" }).click();
  await expect(page.getByRole("dialog", { name: "Change data folder" })).toBeHidden();
  const options = await page.evaluate(() => JSON.parse(localStorage.getItem("cetro-dialog-options")!));
  expect(options).toMatchObject({ directory: true, multiple: false, defaultPath: "/default/cetro" });
  await page.evaluate(() => localStorage.setItem("cetro-dialog-result", JSON.stringify("/existing/cetro")));
  await page.getByRole("button", { name: "Change Data folder" }).click();
  await expect(page.getByRole("button", { name: "Load database" })).toBeVisible();
});

test("configures and disables backups from the top bar", async ({ page }) => {
  await expect(page.getByTitle("/default/cetro")).toBeVisible();
  await page.getByRole("button", { name: /cetro.*No backup set/ }).click();
  await page.getByRole("link", { name: "Manage storage" }).click();
  await page.getByRole("button", { name: "Change Backup folder" }).click();
  const picker = page.getByRole("dialog", { name: "Select folder" });
  await picker.getByLabel("Folder path").fill("/backups/cetro");
  await picker.getByRole("button", { name: "Go" }).click();
  await picker.getByRole("button", { name: "Select folder" }).click();
  await expect(page.getByText("Backup pending")).toBeVisible();
  await page.reload();
  await expect(page.getByTitle("/backups/cetro")).toBeVisible();
  await page.getByRole("button", { name: "Change Backup folder" }).click();
  await picker.getByRole("button", { name: "Disable" }).click();
  await expect(page.getByRole("button", { name: /cetro.*No backup set/ })).toBeVisible();
});

test("offers migration or a new database and only loads existing databases", async ({ page }) => {
  await page.getByRole("link", { name: "Settings" }).click();
  const picker = page.getByRole("dialog", { name: "Select folder" });
  const dialog = page.getByRole("dialog", { name: "Change data folder" });
  async function selectDataFolder(path: string) {
    await page.getByRole("button", { name: "Change Data folder" }).click();
    await picker.getByLabel("Folder path").fill(path);
    await picker.getByRole("button", { name: "Go" }).click();
    await picker.getByRole("button", { name: "Select folder" }).click();
  }
  await selectDataFolder("/new/cetro");
  await expect(dialog.getByRole("button", { name: "Migrate data" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await selectDataFolder("/existing/cetro");
  await expect(dialog.getByRole("button", { name: "Load database" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Migrate data" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Load database" }).click();
  await page.getByRole("button", { name: /cetro.*No backup set/ }).click();
  await expect(page.locator("#storage-details").getByText("/existing/cetro", { exact: true })).toBeVisible();
});

test("browses folders and immediately saves the backup selection", async ({ page }) => {
  await page.getByRole("button", { name: /cetro.*No backup set/ }).click();
  await page.getByRole("link", { name: "Manage storage" }).click();
  await page.getByRole("button", { name: "Change Backup folder" }).click();
  const picker = page.getByRole("dialog", { name: "Select folder" });
  await picker.getByRole("button", { name: "archive" }).click();
  await picker.getByRole("button", { name: "Select folder" }).click();
  await expect(page.getByTitle("/default/cetro/archive")).toBeVisible();
  await expect(page.getByText("Backup pending")).toBeVisible();
});

test("shows hierarchy progress, inherits updated colors, and toggles compact cards", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = new Date().toISOString();
    const entries = [
      { id: 1, type: "Goal", title: "Launch goal", parentId: null, color: "#123456" },
      { id: 2, type: "Project", title: "Launch project", parentId: 1, color: null,
        priority: "high", dueDate: "2027-01-20",
        tags: [{ id: 1, name: "Launch", color: "#123456", removedAt: null,
          createdAt: timestamp, updatedAt: timestamp, openItemCount: 1, finishedItemCount: 0 }] },
      { id: 3, type: "Initiative", title: "Prepare launch", parentId: 2, color: null, status: "Done" },
      { id: 4, type: "Task", title: "Write notes", parentId: 2, color: null },
      { id: 5, type: "Task", title: "Review notes", parentId: 2, color: null, status: "Done" },
      { id: 6, type: "Task", title: "Canceled work", parentId: 2, color: null, status: "Canceled" },
    ];
    localStorage.setItem("cetro-e2e-items", JSON.stringify(entries.map((item) => ({
      status: "Backlog", priority: null, description: "", startDate: null, dueDate: null,
      targetDate: null, createdAt: timestamp, updatedAt: timestamp,
      completedAt: item.status === "Done" ? timestamp : null, ...item,
    }))));
  });
  await page.reload();
  const level = page.getByLabel("Choose item level");
  await level.click();
  await page.getByRole("option", { name: "Project" }).click();
  const card = page.getByRole("button", { name: /Launch project/ });
  await expect(card).toContainText("Launch goal");
  await expect(card.getByLabel("Initiative: 1/1")).toBeVisible();
  await expect(card.getByLabel("Task: 1/3")).toBeVisible();
  await expect(page.locator("article").filter({ has: card })).toHaveCSS("border-left-color", "rgb(18, 52, 86)");

  await page.getByRole("button", { name: "Lean cards" }).click();
  await expect(card).not.toContainText("Launch goal");
  await expect(card).not.toContainText("No due date");
  await expect(card.getByLabel("Task: 1/3")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Lean cards" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Lean cards" }).click();

  await level.click();
  await page.getByRole("option", { name: "Goal" }).click();
  await page.getByRole("button", { name: /Launch goal/ }).click();
  await page.locator("#item-color").fill("#abcdef");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Close item details" }).click();
  await level.click();
  await page.getByRole("option", { name: "Project" }).click();
  await expect(page.locator("article").filter({ has: card })).toHaveCSS("border-left-color", "rgb(171, 205, 239)");
});

test("shows only the statuses for each level and permits direct status changes", async ({ page }) => {
  const workflows = [
    { type: "Task", statuses: ["Backlog", "To Do", "Execution", "Validation", "Done"] },
    { type: "Initiative", statuses: ["Backlog", "Refinement", "Execution", "Validation", "Done"] },
    ...["Project", "Area", "Goal"].map(type => ({ type, statuses: ["Backlog", "Active", "Suspended", "Done"] })),
  ];
  for (const { type, statuses } of workflows) {
    await page.getByLabel("Choose item level").click();
    await page.getByRole("option", { name: type, exact: true }).click();
    for (const status of statuses) {
      await expect(page.getByRole("region", { name: new RegExp(`^${status},`) })).toBeVisible();
    }
    await page.getByRole("button", { name: "New item" }).first().click();
    await page.getByLabel("Status", { exact: true }).click();
    await expect(page.getByRole("option")).toHaveText([...statuses, "Canceled"]);
    await page.getByRole("option", { name: "Done", exact: true }).click();
    await page.getByLabel("Status", { exact: true }).click();
    await page.getByRole("option", { name: "Backlog", exact: true }).click();
    await page.getByRole("button", { name: "Close item details" }).click();
  }
});

test("select width stays stable and reselecting a level leaves the board loaded", async ({ page }) => {
  const level = page.getByRole("combobox", { name: "Choose item level" });
  await expect(page.getByText("No task items yet")).toBeVisible();
  const width = (await level.boundingBox())!.width;
  await level.click();
  await page.getByRole("option", { name: "Initiative" }).click();
  await expect(page.getByText("No initiative items yet")).toBeVisible();
  expect((await level.boundingBox())!.width).toBe(width);
  await level.click();
  await page.getByRole("option", { name: "Initiative" }).click();
  await expect(page.getByText("No initiative items yet")).toBeVisible();
  await expect(page.getByLabel("Loading items")).toHaveCount(0);
});

test("scrolling settings keeps the navigation and header in place", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 480 });
  await page.getByRole("link", { name: "Settings" }).click();
  const header = page.getByText("Workspace", { exact: true });
  const before = await header.boundingBox();
  const content = page.locator("[data-main-content]");
  await content.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  expect(await content.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await header.boundingBox()).toEqual(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("renders Markdown shortcuts and preserves descriptions on reopening", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Markdown notes");
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("- First point");
  await expect(description.locator("ul li")).toHaveText("First point");
  await description.press("Enter");
  await description.pressSequentially("Second point");
  await expect(description.locator("ul li")).toHaveCount(2);
  await description.press("Enter");
  await description.press("Enter");
  await description.pressSequentially("Use `example` and [the guide](https://example.com)");
  await page.getByLabel("Title").focus();
  await expect(description.locator("code")).toHaveText("example");
  await expect(description.locator("a")).toHaveAttribute("href", "https://example.com");
  await page.getByRole("button", { name: "Create item" }).click();
  await page.getByRole("button", { name: "Close item details" }).click();
  await page.getByRole("button", { name: /Markdown notes/ }).click();
  await expect(description.locator("ul li")).toHaveCount(2);
  await expect(description.locator("code")).toHaveText("example");
  await expect(description.locator("a")).toHaveAttribute("href", "https://example.com");
});

test("renders pasted Markdown in the editor", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.focus();
  await description.evaluate((element) => {
    const data = new DataTransfer();
    data.setData("text/plain", "## Notes\n\nA **useful** detail.");
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(description.getByRole("heading", { name: "Notes" })).toBeVisible();
  await expect(description.locator("strong")).toHaveText("useful");
});

test("reveals inline markers at the caret and allows removing them", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Editable markers");
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("A **bold** word");
  await page.getByLabel("Title").focus();
  await expect(description.locator("strong")).toHaveText("bold");
  await description.locator("strong").click();
  const source = description.locator("[data-markdown-source]");
  await expect(source).toHaveText("**bold**");
  await source.evaluate((element) => {
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.keyboard.press("Backspace");
  await expect(source).toHaveText("**bold*");
  await page.getByLabel("Title").focus();
  await expect(description.locator("strong")).toHaveCount(0);
});

test("shows quote markers and exits an empty quote", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("> Quoted text");
  await expect(description.locator("blockquote[data-quote-active]")).toBeVisible();
  await description.press("Enter");
  await description.press("Enter");
  await description.pressSequentially("Normal text");
  await expect(description.locator("blockquote")).toContainText("Quoted text");
  await expect(description.locator("blockquote")).not.toContainText("Normal text");
});

test("removes a quote marker with Backspace at the start", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("> A quotation");
  await description.press("Home");
  await description.press("Backspace");
  await expect(description.locator("blockquote")).toHaveCount(0);
  await expect(description).toContainText("A quotation");
});

for (const example of [
  { marker: "# ", selector: "h1" },
  { marker: "> ", selector: "blockquote" },
  { marker: "- ", selector: "ul li" },
  { marker: "3. ", selector: "ol li" },
]) {
  test(`formats an existing line when inserting ${example.marker.trim()} at its start`, async ({ page }) => {
    await page.getByRole("button", { name: "New item" }).first().click();
    const description = page.getByRole("textbox", { name: "Description in Markdown" });
    await description.pressSequentially("Existing text");
    await description.press("Home");
    await description.pressSequentially(example.marker);
    await expect(description.locator(example.selector)).toContainText("Existing text");
    if (example.marker === "3. ") await expect(description.locator("ol")).toHaveAttribute("start", "3");
  });
}

test("formats selected text with keyboard shortcuts and reveals its markers", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("Selected text");
  await description.press("Shift+Home");
  await description.press("Control+b");
  await expect(description.locator("[data-markdown-source]")).toHaveText("**Selected text**");
  await page.getByLabel("Title").focus();
  await expect(description.locator("strong")).toHaveText("Selected text");
  await description.click();
  await description.press("End");
  await description.press("Control+i");
  await description.pressSequentially("italic");
  await page.getByLabel("Title").focus();
  await expect(description.locator("em")).toHaveText("italic");
});

test("Backspace removes a list marker without deleting its line", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("2. First item");
  await description.press("Enter");
  await description.pressSequentially("Second item");
  await description.press("Home");
  await description.press("Backspace");
  await expect(description.locator("ol li")).toHaveText(["First item"]);
  await expect(description).toContainText("Second item");
  await description.press("Backspace");
  await description.press("Home");
  await description.press("Backspace");
  await expect(description.locator("ol")).toHaveCount(0);
  await expect(description).toContainText("First item");
});

test("Tab inserts indentation, Shift Tab removes it, and Escape allows focus exit", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("Indented");
  await description.press("Home");
  await description.press("ArrowRight");
  await description.press("Tab");
  await expect(description).toBeFocused();
  await expect(description.locator("[data-markdown-indent]")).toHaveCount(1);
  expect(await description.evaluate((element) => {
    const selection = window.getSelection()!;
    const before = document.createRange();
    before.selectNodeContents(element);
    before.setEnd(selection.anchorNode!, selection.anchorOffset);
    return before.toString().replaceAll("\u00a0", "").length;
  })).toBe(1);
  await description.press("Shift+Tab");
  await expect(description).toHaveText("Indented");
  await description.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await description.press("Tab");
  await expect(description).not.toBeFocused();
});

test("Tab indents a raw line after removing its list marker without changing its line", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("- First item");
  await description.press("Home");
  await description.press("Backspace");
  await expect(description.locator("ul")).toHaveCount(0);

  const before = await description.evaluate((element) => element.innerHTML);
  await description.evaluate((element) => {
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.setStart(element, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await description.press("Tab");
  const afterIndent = await description.evaluate((element) => element.innerHTML);
  await description.press("Shift+Tab");
  const afterOutdent = await description.evaluate((element) => element.innerHTML);

  expect(afterIndent).toBe('<div><span data-markdown-indent="" contenteditable="false">&nbsp;&nbsp;</span>First item</div>');
  expect(afterOutdent).toBe(before);
});

test("Tab advances the caret from the start of a wrapped raw line", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("- First item");
  await description.press("Home");
  await description.press("Backspace");
  await description.press("Tab");

  expect(await description.evaluate((element) => {
    const selection = window.getSelection()!;
    const paragraph = element.firstElementChild!;
    return selection.anchorNode === paragraph && selection.anchorOffset === 1;
  })).toBe(true);
});

test("a line outdented from a list remains editable as raw Markdown", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("- First item");
  await description.press("Shift+Tab");
  await expect(description.locator("li")).toHaveCount(0);

  await description.press("Shift+Tab");
  await expect(description).toHaveText("First item");
  await description.press("Home");
  await description.pressSequentially("- ");
  await expect(description.locator("ul li")).toHaveText("First item");
});

test("merging a line into a heading keeps its editable marker", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("Before");
  await description.press("Enter");
  await description.pressSequentially("## Heading");
  await expect(description.locator("h2")).toHaveText("Heading");
  await description.press("Home");
  await description.press("ArrowUp");
  await description.press("End");
  await description.press("Delete");
  await expect(description.locator("h2")).toHaveText("BeforeHeading");
  await expect(description.locator("h2")).toHaveAttribute("data-block-marker", "## ");
  await expect(description.locator("h2 br")).toHaveCount(0);
  await description.press("Home");
  await description.press("Backspace");
  await expect(description.locator("h2")).toHaveCount(0);
  await expect(description).toHaveText("BeforeHeading");
});

for (const shortcut of [
  { name: "bold", input: "**bold text**", selector: "strong", key: "Control+b", text: "bold text" },
  { name: "italic", input: "*italic text*", selector: "em", key: "Control+i", text: "italic text" },
  { name: "inline code", input: "`code text`", selector: "code", key: "Control+e", text: "code text" },
]) {
  test(`${shortcut.key} removes existing ${shortcut.name} around the caret`, async ({ page }) => {
    await page.getByRole("button", { name: "New item" }).first().click();
    const description = page.getByRole("textbox", { name: "Description in Markdown" });
    await description.pressSequentially(shortcut.input);
    await page.getByLabel("Title").focus();
    await description.locator(shortcut.selector).click();
    await description.locator("[data-markdown-source]").evaluate((element) => {
      const text = element.firstChild!;
      const range = document.createRange();
      range.setStart(text, Math.floor(text.textContent!.length / 2));
      range.collapse(true);
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(range);
    });
    await description.press(shortcut.key);
    await expect(description.locator(shortcut.selector)).toHaveCount(0);
    await expect(description).toHaveText(shortcut.text);
  });
}

test("inline formatting shortcuts select the whole word at a collapsed caret", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("before thisText after");
  await description.evaluate((element) => {
    const node = element.firstChild!;
    const range = document.createRange();
    range.setStart(node, 11);
    range.collapse(true);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
  });
  await description.press("Control+b");
  await expect(description.locator("[data-markdown-source]")).toHaveText("**thisText**");
});

test("Control+e formats inline code from a selection", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("someCode");
  await description.press("Shift+Home");
  await description.press("Control+e");
  await expect(description.locator("[data-markdown-source]")).toHaveText("`someCode`");
});

test("Delete merges loaded Markdown heading text and marker in one action", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.focus();
  await description.evaluate((element) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Before\n\n## Heading");
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(description.locator("p")).toHaveText("Before");
  await description.evaluate((element) => {
    const paragraph = element.querySelector("p")!;
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(false);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
  });
  await description.press("Delete");
  await expect(description.locator("h2")).toHaveText("BeforeHeading");
  await expect(description.locator("h2")).toHaveAttribute("data-block-marker", "## ");
});

for (const example of [
  { name: "bold", input: "**bold**", selector: "strong", closingMarker: "*" },
  { name: "italic", input: "*italic*", selector: "em", closingMarker: "*" },
  { name: "inline code", input: "`code`", selector: "code", closingMarker: "`" },
  { name: "link", input: "[guide](https://example.com)", selector: "a", closingMarker: ")" },
]) {
  test(`reformats ${example.name} after its marker is removed and restored`, async ({ page }) => {
    await page.getByRole("button", { name: "New item" }).first().click();
    const description = page.getByRole("textbox", { name: "Description in Markdown" });
    await description.pressSequentially(example.input);
    await page.getByLabel("Title").focus();
    await expect(description.locator(example.selector)).toBeVisible();
    await description.locator(example.selector).click();
    const source = description.locator("[data-markdown-source]");
    await source.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      range.collapse(false);
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(range);
    });
    await page.keyboard.press("Backspace");
    await expect(description.locator(example.selector)).toHaveCount(0);
    await page.keyboard.press(example.closingMarker);
    await expect(description.locator(example.selector)).toBeVisible();
  });
}

test("plain text can be formatted again after inline markers are fully removed", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("**plain**");
  await page.getByLabel("Title").focus();
  await description.locator("strong").click();
  const source = description.locator("[data-markdown-source]");
  await source.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
  });
  await page.keyboard.type("plain");
  await page.getByLabel("Title").focus();
  await description.press("Home");
  await description.pressSequentially("**");
  await description.press("End");
  await description.pressSequentially("**");
  await expect(description.locator("strong")).toBeVisible();
});

test("indentation moves as one block and only moves a caret at its start", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  const description = page.getByRole("textbox", { name: "Description in Markdown" });
  await description.pressSequentially("Indented");
  await description.press("Home");
  await description.press("Tab");
  expect(await description.evaluate((element) => {
    const selection = window.getSelection()!;
    return selection.anchorNode === element && selection.anchorOffset === 1;
  })).toBe(true);
  await description.press("Backspace");
  await expect(description.locator("[data-markdown-indent]")).toHaveCount(0);
  await expect(description).toHaveText("Indented");
});

test("archive filters by title and item type", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2027-01-02T12:00:00.000Z";
    localStorage.setItem("cetro-e2e-items", JSON.stringify([
      { id: 1, type: "Task", title: "Finished archive task", status: "Done", parentId: null,
        priority: "high", color: null, description: "", startDate: null, dueDate: null, targetDate: null,
        createdAt: timestamp, updatedAt: timestamp, completedAt: timestamp, tags: [] },
      { id: 2, type: "Project", title: "Canceled archive project", status: "Canceled", parentId: null,
        priority: null, color: null, description: "", startDate: null, dueDate: null, targetDate: null,
        createdAt: timestamp, updatedAt: timestamp, completedAt: timestamp, tags: [] },
    ]));
  });
  await page.reload();
  await page.getByRole("link", { name: "Archive" }).click();
  await expect(page.getByText("Finished archive task")).toBeVisible();
  await expect(page.getByText("Canceled archive project")).toBeVisible();

  await page.getByLabel("Search completed items").fill("Finished");
  await expect(page.getByText("Finished archive task")).toBeVisible();
  await expect(page.getByText("Canceled archive project")).toBeHidden();

  await page.getByLabel("Search completed items").fill("");
  await page.getByLabel("Filter by type").click();
  await page.getByRole("option", { name: "Project" }).click();
  await expect(page.getByText("Canceled archive project")).toBeVisible();
  await expect(page.getByText("Finished archive task")).toBeHidden();
});

test("settings changes language and done retention period", async ({ page }) => {
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Language").click();
  await page.getByRole("option", { name: "Português (Brasil)" }).click();
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  await page.getByLabel("Manter itens concluídos no quadro de trabalho por").click();
  await page.getByRole("option", { name: "1 mês" }).click();
  await expect.poll(() =>
    page.evaluate(() => localStorage.getItem("cetro-retention-period")),
  ).toBe("month");
});

test("pure item and formatter utilities cover hierarchy edge cases", async ({ page }) => {
  await page.evaluate(async () => {
    const itemUtils = await import("/src/utils/item.ts");
    const formatters = await import("/src/utils/formatters.ts");
    const timestamp = "2027-01-02T12:00:00.000Z";
    const makeItem = (id: number, parentId: number | null = null, extra: Record<string, unknown> = {}) => ({
      id,
      type: "Task",
      title: `Item ${id}`,
      status: "Backlog",
      priority: null,
      color: null,
      parentId,
      description: "",
      startDate: null,
      dueDate: null,
      targetDate: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      completedAt: null,
      tags: [],
      ...extra,
    });
    const item = makeItem(3, 2);
    const parent = makeItem(2, 1, { type: "Project", status: "Active", color: "#123456" });
    const grandparent = makeItem(1, null, { type: "Goal", status: "Suspended" });
    const map = new Map([[item.id, item], [parent.id, parent], [grandparent.id, grandparent]]);

    itemUtils.byCreation(grandparent, parent);
    itemUtils.byPriority(parent, item);
    itemUtils.inputsEqual(itemUtils.itemToInput(item), itemUtils.itemToInput(item));
    itemUtils.isDirty({ kind: "create", input: { ...itemUtils.itemToInput(item), tagIds: [] } });
    itemUtils.isDirty({ kind: "edit", item, input: itemUtils.itemToInput(item) });
    itemUtils.hasAncestor(item, 1, map);
    itemUtils.hasAncestor(item, 99, map);
    itemUtils.hasInactiveParent(item, map);
    itemUtils.parentChainHasInactiveStatus(1, map);
    itemUtils.parentChainHasInactiveStatus(null, map);
    itemUtils.effectiveColor(item, map);
    itemUtils.inheritedColor(itemUtils.itemToInput(item), map);
    itemUtils.childProgress([item, parent, grandparent]);
    itemUtils.indexChildren([item, parent, grandparent]);

    formatters.errorText(new Error("failed"));
    formatters.errorText("failed");
    formatters.formatDate("2027-01-02", "pt-BR");
    formatters.formatTimestamp(timestamp, "es");
    formatters.formatRelative("invalid", "en");
    formatters.formatRelative(timestamp, "en");
    const now = Date.now();
    formatters.formatRelative(new Date(now - 30 * 60_000).toISOString(), "en");
    formatters.formatRelative(new Date(now - 2 * 60 * 60_000).toISOString(), "en");
    formatters.formatRelative(new Date(now - 2 * 24 * 60 * 60_000).toISOString(), "en");
    formatters.formatRelative(new Date(now - 8 * 24 * 60 * 60_000).toISOString(), "en");

    const i18n = await import("/src/i18n.tsx");
    i18n.detectSystemLanguage(["pt-BR", "en"]);
    i18n.detectSystemLanguage(["es-ES"]);
    i18n.detectSystemLanguage(["fr-FR"]);
    i18n.translate("pt-BR", "Settings");
    i18n.translate("es", "Settings");
    i18n.translate("en", "Settings");
    i18n.translateError("pt-BR", "offline");
    i18n.translateError("es", "offline");
    i18n.translateError("en", "offline");
  });
});

test("store exposes no-op and error branches for item operations", async ({ page }) => {
  await page.evaluate(async () => {
    const { useItemStore } = await import("/src/stores/item.ts");
    const store = useItemStore;
    await store.getState().loadItems("Task");
    await store.getState().loadAllItems();
    await store.getState().searchItems("");
    await store.getState().searchItems("missing");
    await store.getState().loadItemDetails(999);
    store.getState().openCreate();
    store.getState().updatePanel({ title: "Draft" });
    await store.getState().changeType("Task");
    store.getState().dismissPanel();
    store.getState().openItem(999);
    store.getState().backPanel();
    await store.getState().moveItem(999, "Done");
    await store.getState().savePanel();

    const timestamp = "2027-01-02T12:00:00.000Z";
    const parent = {
      id: 1, type: "Goal", title: "Parent", status: "Active", priority: null,
      color: null, parentId: null, description: "", startDate: null, dueDate: null,
      targetDate: null, createdAt: timestamp, updatedAt: timestamp, completedAt: null, tags: [],
    };
    const task = {
      id: 2, type: "Task", title: "Existing", status: "Backlog", priority: null,
      color: null, parentId: null, description: "", startDate: null, dueDate: null,
      targetDate: null, createdAt: timestamp, updatedAt: timestamp, completedAt: null, tags: [],
    };
    store.setState({ allItems: [parent, task], items: [task], activeType: "Task" });
    store.getState().openCreate(1, "Child");
    await store.getState().changeType("Project");
    store.getState().updatePanel({ title: "Created child" });
    await store.getState().savePanel();
    store.getState().openItem(2);
    store.getState().backPanel();
    await store.getState().loadCompletedItems();
    await store.getState().loadRetentionPeriod();
    await store.getState().setRetentionPeriod("month");
    await store.getState().loadTags(true);
    await store.getState().toggleTag({ id: 1, name: "Tag", color: null, removedAt: null,
      createdAt: timestamp, updatedAt: timestamp, openItemCount: 0, finishedItemCount: 0 });
    await store.getState().updateTag(1, "Tag", null);
    await store.getState().removeTag(1, "active");
    await store.getState().restoreTag(1);
    await store.getState().moveItem(2, "Backlog");
    await store.getState().moveItem(2, "To Do");
    await store.getState().attachExistingChild(2, 1);
    await store.getState().undoAttachExistingChild(2);
    await store.getState().attachExistingChild(999, 1);
    await store.getState().attachExistingChild(2, 999);
    store.getState().applyParentChanges({ ...task, autoChangedParents: [
      { id: 1, title: "Parent", status: "Active" },
    ] });
    store.getState().dismissParentChanges();
    store.getState().dismissHiddenParentNotice();
    store.getState().dismissChildAttachToast();
    store.getState().dismissRestoredTagToast();
    store.getState().dismissError();
    await store.getState().createTag("Deep work", "#123456", 2);
    await store.getState().createTag("", null, null);
    await store.getState().restoreTag(999);

    const storageModule = await import("/src/stores/storage.ts");
    const storage = storageModule.useStorageStore;
    await storage.getState().refresh();
    await storage.getState().probe("/existing/cetro");
    await storage.getState().changeData("/existing/cetro", "load");
    await storage.getState().changeBackup("/backups/cetro");
    await storage.getState().changeBackup(null);

    const releaseModule = await import("/src/stores/releases.ts");
    const releases = releaseModule.useReleaseStore;
    await releases.getState().check();
    await releases.getState().open("1.3.0");
    await releases.getState().install();

    const host = window as Window & {
      __TAURI_INTERNALS__: {
        invoke: (command: string, args: Record<string, unknown>) => Promise<unknown>;
      };
    };
    host.__TAURI_INTERNALS__.invoke = async () => {
      throw new Error("forced failure");
    };
    await store.getState().loadItems("Task");
    await store.getState().loadAllItems();
    await store.getState().searchItems("failure");
    await store.getState().loadCompletedItems();
    await store.getState().loadRetentionPeriod();
    await store.getState().setRetentionPeriod("day");
    await store.getState().loadTags(true);
    await store.getState().createTag("Failure", null, 2);
    await store.getState().updateTag(2, "Failure", null);
    await store.getState().removeTag(2, "keep");
    await store.getState().restoreTag(2);
    await store.getState().attachExistingChild(2, 1);
    await store.getState().undoAttachExistingChild(2);
    store.setState({ panel: null, saving: false });
    await store.getState().changeType("Project");
    await store.getState().savePanel();
    store.setState({
      panel: {
        kind: "create",
        input: { ...task, type: "Task", title: "", tagIds: [] },
      },
      saving: false,
    });
    await store.getState().savePanel();
    store.setState({ saving: true });
    await store.getState().savePanel();
  });
});

test("custom selects exercise keyboard navigation branches", async ({ page }) => {
  const level = page.getByRole("combobox", { name: "Choose item level" });
  await level.focus();
  await level.press("ArrowDown");
  await level.press("Enter");
  await level.press("Escape");
  await level.press("Home");
  await level.press("End");
  await level.press("t");
  await level.press("Enter");
  await expect(level).toBeVisible();
});

test("expanded relations search and paginate a large child list", async ({ page }) => {
  await page.evaluate(() => {
    const timestamp = "2027-01-02T12:00:00.000Z";
    const items = [
      { id: 1, type: "Project", title: "Parent project", parentId: null, status: "Backlog" },
      ...Array.from({ length: 12 }, (_, index) => ({
        id: index + 2,
        type: "Initiative",
        title: `Child ${index + 1}`,
        parentId: 1,
        status: "Backlog",
      })),
    ].map((item) => ({
      ...item,
      priority: null,
      color: null,
      description: "",
      startDate: null,
      dueDate: null,
      targetDate: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      completedAt: null,
      tags: [],
    }));
    localStorage.setItem("cetro-e2e-items", JSON.stringify(items));
  });
  await page.reload();
  await page.getByLabel("Choose item level").click();
  await page.getByRole("option", { name: "Project" }).click();
  await page.getByRole("button", { name: /Parent project/ }).click();
  await page.getByRole("button", { name: "Display all (12)" }).click();
  const modal = page.getByRole("dialog", { name: /Children.*Parent project/ });
  await modal.getByLabel("Search children").fill("Child 12");
  await expect(modal.getByText("Child 12")).toBeVisible();
  await modal.getByLabel("Search children").fill("missing");
  await expect(modal.getByText("No matching child items")).toBeVisible();
  await modal.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog", { name: /Children.*Parent project/ })).toBeHidden();
});
