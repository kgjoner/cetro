import type { Item } from '../src/models/item';
import items from './items.json' with { type: 'json' };

export function seedItems(): Item[] {
  return (JSON.parse(JSON.stringify(items)) as Item[]).map((item) => ({
    ...item,
    tags: [],
  }));
}
