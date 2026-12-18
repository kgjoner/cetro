import { EMPTY_ITEM, type Item, type ItemInput } from "../models/item";
import type { PanelState } from "../models/ui-types";

export function itemToInput(item: Item): ItemInput {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = item;
  return input;
}

export function byCreation(a: Item, b: Item) {
  return a.createdAt.localeCompare(b.createdAt) || a.id - b.id;
}

const priorityRank = { highest: 0, high: 1, medium: 2, low: 3, lowest: 4 } as const;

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
