import type { Item, ItemInput } from "./item";

export type PanelState =
  | { kind: "create"; input: ItemInput }
  | { kind: "edit"; item: Item; input: ItemInput };
