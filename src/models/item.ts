export const ITEM_TYPES = ["Goal", "Area", "Project", "Initiative", "Task"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const STATUSES = [
  "Backlog",
  "Waiting execution",
  "Execution",
  "Waiting validation",
  "Validation",
  "Done",
  "Canceled",
] as const;
export const BOARD_STATUSES = STATUSES.filter((status) => status !== "Canceled");
export type ItemStatus = (typeof STATUSES)[number];

export const PRIORITIES = ["highest", "high", "medium", "low", "lowest"] as const;
export type ItemPriority = (typeof PRIORITIES)[number];

export type Item = {
  id: number;
  type: ItemType;
  title: string;
  status: ItemStatus;
  priority: ItemPriority | null;
  color: string | null;
  parentId: number | null;
  description: string;
  startDate: string | null;
  dueDate: string | null;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export type ItemInput = Omit<Item, "id" | "createdAt" | "updatedAt" | "completedAt">;

export const EMPTY_ITEM = (type: ItemType): ItemInput => ({
  type,
  title: "",
  status: "Backlog",
  priority: null,
  color: null,
  parentId: null,
  description: "",
  startDate: null,
  dueDate: null,
  targetDate: null,
});
