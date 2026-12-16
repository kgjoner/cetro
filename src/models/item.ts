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

export type Item = {
  id: number;
  type: ItemType;
  title: string;
  status: ItemStatus;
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
  description: "",
  startDate: null,
  dueDate: null,
  targetDate: null,
});
