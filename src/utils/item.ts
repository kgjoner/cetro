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
  if (panel.kind === "create") return JSON.stringify(panel.input) !== JSON.stringify(EMPTY_ITEM(panel.input.type));
  return JSON.stringify(panel.input) !== JSON.stringify(itemToInput(panel.item));
}
