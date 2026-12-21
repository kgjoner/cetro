import { expect, test, type Page } from "@playwright/test";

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
          return items.filter((item) => item.type === args.itemType).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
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

test("edits title, Markdown, status, and dates in the detail panel", async ({ page }) => {
  await page.getByRole("button", { name: "New item" }).first().click();
  await page.getByLabel("Title").fill("Draft the onboarding flow");
  await page.getByLabel("Description in Markdown").fill("## Next step\n\nReview **the draft**.");
  await page.getByLabel("Start date").fill("2026-12-14");
  await page.getByLabel("Target date").fill("2026-12-28");
  await page.getByRole("button", { name: "Create item" }).click();

  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("heading", { name: "Next step" })).toBeVisible();
  await expect(page.getByText("the draft", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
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

  const card = page.getByRole("button", { name: /Move this task/ });
  const executionColumn = page.getByRole("region", { name: /^Execution,/ });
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
  await picker.getByRole("button", { name: "Disable backups" }).click();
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
      { id: 2, type: "Project", title: "Launch project", parentId: 1, color: null },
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
