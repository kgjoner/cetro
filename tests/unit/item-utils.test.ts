import { describe, expect, it } from "vitest";
import type { Item } from "../../src/models/item";
import {
  byCreation,
  byPriority,
  childProgress,
  effectiveColor,
  hasAncestor,
  hasInactiveParent,
  indexChildren,
  inheritedColor,
  inputsEqual,
  isDirty,
  itemToInput,
  parentChainHasInactiveStatus,
} from "../../src/utils/item";

const timestamp = "2027-01-02T12:00:00.000Z";
function item(id: number, parentId: number | null = null, extra: Partial<Item> = {}): Item {
  return {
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
  };
}

describe("item utilities", () => {
  it("sorts creation, priority, and hierarchy relationships", () => {
    const goal = item(1, null, { type: "Goal", status: "Suspended" });
    const project = item(2, 1, { type: "Project", status: "Active", color: "#123456" });
    const task = item(3, 2);
    const map = new Map([goal, project, task].map((entry) => [entry.id, entry]));

    expect(byCreation(task, project)).not.toBe(0);
    expect(byPriority(item(4, null, { priority: "high" }), task)).not.toBe(0);
    expect(itemToInput(task).tagIds).toEqual([]);
    expect(inputsEqual(itemToInput(task), itemToInput(task))).toBe(true);
    expect(isDirty({ kind: "edit", item: task, input: itemToInput(task) })).toBe(false);
    expect(isDirty({ kind: "create", input: itemToInput(task) })).toBe(true);
    expect(hasAncestor(task, 1, map)).toBe(true);
    expect(hasAncestor(task, 99, map)).toBe(false);
    expect(hasInactiveParent(task, map)).toBe(true);
    expect(parentChainHasInactiveStatus(1, map)).toBe(true);
    expect(parentChainHasInactiveStatus(null, map)).toBe(false);
  });

  it("handles cycles, missing nodes, colors, progress, and child indexes", () => {
    const a = item(1, 2);
    const b = item(2, 1);
    const missing = item(3, 99);
    const map = new Map([[a.id, a], [b.id, b]]);
    expect(hasAncestor(a, 99, map)).toBe(false);
    expect(hasInactiveParent(missing, map)).toBe(false);
    expect(parentChainHasInactiveStatus(99, map)).toBe(false);
    expect(effectiveColor(a, map)).toBeNull();
    expect(inheritedColor({ ...itemToInput(a), parentId: 99 }, map)).toBeNull();
    expect(childProgress([item(1, null, { type: "Goal", status: "Done" }), item(2)])).toBeInstanceOf(Map);
    expect(indexChildren([a, b, missing]).size).toBe(3);
  });
});
