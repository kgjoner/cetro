import { EMPTY_ITEM, type Item, type ItemInput, type ItemType } from "../models/item";
import type { PanelState } from "../models/ui-types";

export const typeRank: Record<ItemType, number> = {
  Goal: 0,
  Area: 1,
  Project: 2,
  Initiative: 3,
  Task: 4,
};
export const statusRank: Record<Item['status'], number> = {
  Validation: 0,
  Execution: 1,
  Active: 1,
  Suspended: 2,
  Refinement: 2,
  'To Do': 2,
  Backlog: 3,
  Done: 4,
  Canceled: 5,
};
export const priorityRank: Record<NonNullable<Item['priority']>, number> = {
  highest: 0,
  high: 1,
  medium: 2,
  low: 3,
  lowest: 4,
};

export function itemToInput(item: Item): ItemInput {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, completedAt: _completedAt, ...input } = item;
  return input;
}

export function byCreation(a: Item, b: Item) {
  return a.createdAt.localeCompare(b.createdAt) || a.id - b.id;
}

export function byPriority(a: Item, b: Item) {
  const aRank = a.priority === null ? 5 : priorityRank[a.priority];
  const bRank = b.priority === null ? 5 : priorityRank[b.priority];
  return aRank - bRank || byCreation(a, b);
}

export function isDirty(panel: PanelState) {
  if (panel.kind === "create") {
    const initialInput = { ...EMPTY_ITEM(panel.input.type), parentId: panel.input.parentId };
    return !inputsEqual(panel.input, initialInput);
  }
  return !inputsEqual(panel.input, itemToInput(panel.item));
}

export function inputsEqual(a: ItemInput, b: ItemInput) {
  return a.type === b.type && a.title === b.title && a.status === b.status &&
    a.priority === b.priority && a.color === b.color && a.parentId === b.parentId &&
    a.description === b.description && a.startDate === b.startDate &&
    a.dueDate === b.dueDate && a.targetDate === b.targetDate;
}

export function hasAncestor(item: Item, ancestorId: number, itemsById: ReadonlyMap<number, Item>): boolean {
  const visited = new Set<number>([item.id]);
  let parentId = item.parentId;
  while (parentId !== null && !visited.has(parentId)) {
    if (parentId === ancestorId) return true;
    visited.add(parentId);
    parentId = itemsById.get(parentId)?.parentId ?? null;
  }
  return false;
}

export function effectiveColor(item: Item, itemsById: ReadonlyMap<number, Item>): string | null {
  const visited = new Set<number>();
  let current: Item | undefined = item;
  while (current && !visited.has(current.id)) {
    if (current.color) return current.color;
    visited.add(current.id);
    current = current.parentId === null ? undefined : itemsById.get(current.parentId);
  }
  return null;
}

export function inheritedColor(input: ItemInput, itemsById: ReadonlyMap<number, Item>) {
  const parent = input.parentId === null ? undefined : itemsById.get(input.parentId);
  return parent ? effectiveColor(parent, itemsById) : null;
}

export function childProgress(items: Item[]) {
  const groups = new Map<ItemType, { completed: number; total: number }>();
  for (const item of items) {
    const group = groups.get(item.type) ?? { completed: 0, total: 0 };
    group.total++;
    if (item.status === 'Done') group.completed++;
    groups.set(item.type, group);
  }
  return groups;
}

export function indexChildren(items: Item[]) {
  const children = new Map<number, Item[]>();
  for (const item of items) {
    if (item.parentId === null) continue;
    const siblings = children.get(item.parentId) ?? [];
    siblings.push(item);
    children.set(item.parentId, siblings);
  }
  return children;
}
