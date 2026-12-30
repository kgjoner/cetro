export const ITEM_TYPES = ["Goal", "Area", "Project", "Initiative", "Task"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const STATUSES = [
  "Backlog", "To Do", "Refinement", "Execution", "Validation",
  "Active", "Suspended", "Done", "Canceled",
] as const;
export type ItemStatus = (typeof STATUSES)[number];

export const WORKFLOWS: Record<ItemType, readonly ItemStatus[]> = {
  Task: ["Backlog", "To Do", "Execution", "Validation", "Done", "Canceled"],
  Initiative: ["Backlog", "Refinement", "Execution", "Validation", "Done", "Canceled"],
  Project: ["Backlog", "Active", "Suspended", "Done", "Canceled"],
  Area: ["Backlog", "Active", "Suspended", "Done", "Canceled"],
  Goal: ["Backlog", "Active", "Suspended", "Done", "Canceled"],
};

// Display names can change without changing stored status identifiers.
export const STATUS_LABELS: Record<ItemStatus, string> = {
  Backlog: "Backlog", "To Do": "To Do", Refinement: "Refinement",
  Execution: "Execution", Validation: "Validation", Active: "Active",
  Suspended: "Suspended", Done: "Done", Canceled: "Canceled",
};

export const boardStatuses = (type: ItemType) => WORKFLOWS[type].filter(status => status !== "Canceled");

export const PRIORITIES = ["highest", "high", "medium", "low", "lowest"] as const;
export type ItemPriority = (typeof PRIORITIES)[number];

export type Tag = {
  id: number;
  name: string;
  color: string | null;
  removedAt: string | null;
  createdAt: string;
  updatedAt: string;
  openItemCount: number;
  finishedItemCount: number;
};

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
  tags: Tag[];
  nearestParent?: BoardParent | null;
  inheritedColor?: string | null;
};

export type BoardParent = {
  id: number;
  type: ItemType;
  title: string;
  status: ItemStatus;
  color: string | null;
  parentId: number | null;
};

export type ItemDetails = {
  item: Item;
  nearestParent: BoardParent | null;
  inheritedColor: string | null;
  hierarchy: Item[];
  children: Item[];
};

export type ItemPage = {
  items: Item[];
  total: number;
};

export type ItemInput = Omit<Item, "id" | "createdAt" | "updatedAt" | "completedAt" | "tags"> & {
  tagIds: number[];
};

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
  tagIds: [],
});
