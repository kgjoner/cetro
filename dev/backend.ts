/// <reference lib="dom" />
import { loadEnv, type Plugin } from 'vite';
import { ITEM_TYPES, type Item, type ItemInput } from '../src/models/item.ts';
import { seedItems } from './seed.ts';
import packageInfo from '../package.json' with { type: 'json' };

export function developmentBackend(): Plugin {
  const repository = loadEnv('development', '.', 'CETRO_').CETRO_GITHUB_REPOSITORY || 'kgjoner/cetro';
  let items = seedItems();
  let nextId = items.length + 1;
  let retention = 'week';
  let storage = { dataDir: '/development/cetro', backupDir: null as string | null, lastBackup: null, backupError: null };
  let tags: import('../src/models/item').Tag[] = [];
  let nextTagId = 1;
  const terminal = (status: Item['status']) => status === 'Done' || status === 'Canceled';
  function prepare(input: ItemInput, prior?: Item) {
    if (prior && prior.status !== input.status && terminal(input.status)) {
      const descendants = new Set([prior.id]);
      for (let index = 0; index < ITEM_TYPES.length; index++)
        for (const item of items) if (item.parentId !== null && descendants.has(item.parentId)) descendants.add(item.id);
      if (items.some(item => item.id !== prior.id && descendants.has(item.id) && !terminal(item.status)))
        throw new Error('Finish or cancel all child items before marking this item Done or Canceled.');
    }
    const parent = items.find(item => item.id === input.parentId);
    if (input.parentId !== null && (!parent || ITEM_TYPES.indexOf(parent.type) >= ITEM_TYPES.indexOf(input.type)))
      throw new Error('The parent must have a higher item type.');
    const result = { ...input };
    if (input.type === 'Task' && input.status === 'Execution' && (!prior || prior.status !== 'Execution' || prior.type !== 'Task')) {
      const now = new Date();
      const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
      result.startDate ??= today;
      result.dueDate ??= today;
      result.targetDate ??= result.dueDate;
    }
    return result;
  }
  function promote(input: ItemInput, timestamp: string) {
    const changes: { id: number; title: string; status: Item['status'] }[] = [];
    if (input.status === 'Backlog' || terminal(input.status)) return changes;
    let id = input.parentId;
    while (id !== null) {
      const parent = items.find(item => item.id === id);
      if (!parent) break;
      if (parent.status === 'Backlog' || terminal(parent.status)) {
        const status = parent.type === 'Initiative' ? 'Refinement' : 'Active';
        items = items.map(item => item.id === id ? { ...item, status, completedAt: null, updatedAt: timestamp } : item);
        changes.push({ id: parent.id, title: parent.title, status });
      }
      id = parent.parentId;
    }
    return changes;
  }
  function currentTags() {
    return tags.map(tag => ({
      ...tag,
      openItemCount: items.filter(item =>
        item.tags.some(itemTag => itemTag.id === tag.id) &&
        item.status !== 'Done' && item.status !== 'Canceled'
      ).length,
      finishedItemCount: items.filter(item =>
        item.tags.some(itemTag => itemTag.id === tag.id) &&
        (item.status === 'Done' || item.status === 'Canceled')
      ).length,
    }));
  }
  function nearestParent(item: Item) {
    if (item.parentId === null) return null;
    const parent = items.find(candidate => candidate.id === item.parentId);
    if (!parent) return null;
    return {
      id: parent.id,
      type: parent.type,
      title: parent.title,
      status: parent.status,
      color: parent.color,
      parentId: parent.parentId,
    };
  }
  function inheritedColor(item: Item) {
    const visited = new Set([item.id]);
    let parentId = item.parentId;
    while (parentId !== null && !visited.has(parentId)) {
      visited.add(parentId);
      const parent = items.find(candidate => candidate.id === parentId);
      if (!parent) return null;
      if (parent.color) return parent.color;
      parentId = parent.parentId;
    }
    return null;
  }
  function decorateBoardContext(item: Item) {
    return {
      ...item,
      nearestParent: nearestParent(item),
      inheritedColor: inheritedColor(item),
    };
  }
  function hierarchy(itemId: number) {
    const ancestors: Item[] = [];
    const visited = new Set([itemId]);
    let item = items.find(candidate => candidate.id === itemId);
    let parentId = item?.parentId ?? null;
    while (parentId !== null && !visited.has(parentId)) {
      visited.add(parentId);
      const parent = items.find(candidate => candidate.id === parentId);
      if (!parent) break;
      ancestors.push(parent);
      parentId = parent.parentId;
    }
    return ancestors.reverse();
  }
  async function invoke(command: string, args: Record<string, unknown>): Promise<unknown> {
    const completed = (input: ItemInput) => input.status === 'Done' || input.status === 'Canceled';
    switch (command) {
      case 'check_release': {
        const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
          headers: { 'User-Agent': 'Cetro' },
          signal: AbortSignal.timeout(20_000),
        });
        if (response.status === 404) return { currentVersion: packageInfo.version, available: null };
        if (!response.ok) throw new Error('Could not check for releases.');
        const release = await response.json() as { tag_name: string; body: string | null; draft: boolean; prerelease: boolean };
        const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(release.tag_name);
        if (!match) throw new Error('Unrecognized release version.');
        const current = packageInfo.version.split('.').map(Number);
        const candidate = match.slice(1).map(Number);
        const changed = candidate.findIndex((part, index) => part !== current[index]);
        const newer = changed >= 0 && candidate[changed] > current[changed];
        const version = match[0].slice(1);
        return { currentVersion: packageInfo.version, available: newer && !release.draft && !release.prerelease
          ? { version, kind: ['major', 'minor', 'patch'][changed], notes: release.body ?? '',
              url: `https://github.com/${repository}/releases/tag/v${version}` }
          : null };
      }
      case 'list_items': return items
        .filter(item => item.type === args.itemType)
        .map(decorateBoardContext);
      case 'get_item_details': {
        const item = items.find(candidate => candidate.id === Number(args.id));
        if (!item) return null;
        return {
          item: decorateBoardContext(item),
          nearestParent: nearestParent(item),
          inheritedColor: inheritedColor(item),
          hierarchy: hierarchy(item.id).map(decorateBoardContext),
          children: items
            .filter(candidate => candidate.parentId === item.id)
            .map(decorateBoardContext),
        };
      }
      case 'get_item_hierarchy': {
        const item = items.find(candidate => candidate.id === Number(args.id));
        return item ? hierarchy(item.id).map(decorateBoardContext) : [];
      }
      case 'list_archive_items': {
        const status = args.status as Item['status'] | undefined;
        const itemType = args.itemType as Item['type'] | undefined;
        const normalizedQuery = String(args.query ?? '').trim().toLowerCase();
        const limit = Math.max(1, Number(args.limit) || 100);
        const offset = Math.max(0, Number(args.offset) || 0);
        const filtered = items
          .filter(item => item.status === 'Done' || item.status === 'Canceled')
          .filter(item => status === undefined || item.status === status)
          .filter(item => itemType === undefined || item.type === itemType)
          .filter(item => !normalizedQuery || item.title.toLowerCase().includes(normalizedQuery))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
          .map(decorateBoardContext);
        return {
          items: filtered.slice(offset, offset + limit),
          total: filtered.length,
        };
      }
      case 'search_items': {
        const normalizedQuery = String(args.query ?? '').trim().toLowerCase();
        const itemType = args.itemType as Item['type'] | undefined;
        const limit = Math.max(1, Math.min(100, Number(args.limit) || 20));
        if (!normalizedQuery) return [];
        return items
          .filter(item => itemType === undefined || item.type === itemType)
          .filter(item => item.title.toLowerCase().includes(normalizedQuery))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
          .slice(0, limit)
          .map(decorateBoardContext);
      }
      case 'create_item': {
        const input = prepare(args.input as ItemInput);
        const now = new Date().toISOString();
        const { tagIds, ...itemInput } = input;
        const item: Item = {
          ...itemInput,
          id: nextId++,
          createdAt: now,
          updatedAt: now,
          completedAt: completed(input) ? now : null,
          tags: tags.filter(tag => tagIds.includes(tag.id)),
        };
        items.push(item);
        return { ...item, autoChangedParents: promote(input, now) };
      }
      case 'update_item': {
        const index = items.findIndex(item => item.id === args.id);
        if (index < 0) throw new Error('This item no longer exists.');
        const prior = items[index];
        const input = prepare(args.input as ItemInput, prior);
        const now = new Date().toISOString();
        const { tagIds, ...itemInput } = input;
        const item = {
          ...prior,
          ...itemInput,
          tags: prior.tags.filter(tag => tag.removedAt !== null && tagIds.includes(tag.id))
            .concat(tags.filter(tag => tag.removedAt === null && tagIds.includes(tag.id))),
          updatedAt: now,
          completedAt: completed(input) ? (prior.status === input.status ? prior.completedAt : now) : null,
        };
        items[index] = item;
        const autoChangedParents = prior.status !== input.status || prior.parentId !== input.parentId ? promote(input, now) : [];
        return { ...item, autoChangedParents };
      }
      case 'list_tags': return currentTags();
      case 'create_tag': {
        const name = String(args.name).trim();
        if (!name) throw new Error('Tag name is required.');
        const existing = tags.find(tag => tag.name.toLowerCase().trim() === name.toLowerCase());
        const color = args.color == null ? null : String(args.color).toUpperCase();
        const timestamp = new Date().toISOString();
        const restored = Boolean(existing?.removedAt);
        const tag = existing
          ? {
              ...existing,
              removedAt: null,
              color: restored && !args.colorProvided ? existing.color : (color ?? existing.color),
              updatedAt: timestamp,
            }
          : {
              id: nextTagId++,
              name,
              color,
              removedAt: null,
              createdAt: timestamp,
              updatedAt: timestamp,
              openItemCount: 0,
              finishedItemCount: 0,
            };
        tags = [...tags.filter(candidate => candidate.id !== tag.id), tag];
        if (args.workItemId != null) {
          const item = items.find(candidate => candidate.id === Number(args.workItemId));
          if (!item) throw new Error('This item no longer exists.');
          if (!item.tags.some(candidate => candidate.id === tag.id))
            item.tags.push(tag);
        }
        const current = currentTags().find(candidate => candidate.id === tag.id) ?? tag;
        return { tag: current, restored };
      }
      case 'update_tag': {
        const name = String(args.name).trim();
        if (tags.some(tag => tag.id !== Number(args.id) && tag.name.toLowerCase() === name.toLowerCase()))
          throw new Error('A tag with this name already exists.');
        const tag = tags.find(candidate => candidate.id === Number(args.id));
        if (!tag) throw new Error('This tag no longer exists.');
        const updated = { ...tag, name, color: args.color == null ? null : String(args.color).toUpperCase(), updatedAt: new Date().toISOString() };
        tags = tags.map(candidate => candidate.id === updated.id ? updated : candidate);
        items = items.map(item => ({ ...item, tags: item.tags.map(candidate => candidate.id === updated.id ? updated : candidate) }));
        return currentTags().find(candidate => candidate.id === updated.id) ?? updated;
      }
      case 'attach_tag': {
        const tag = tags.find(candidate => candidate.id === Number(args.tagId));
        const item = items.find(candidate => candidate.id === Number(args.workItemId));
        if (!tag || tag.removedAt) throw new Error('This tag is removed or no longer exists.');
        if (!item) throw new Error('This item no longer exists.');
        if (!item.tags.some(candidate => candidate.id === tag.id)) item.tags.push(tag);
        return null;
      }
      case 'detach_tag': {
        const item = items.find(candidate => candidate.id === Number(args.workItemId));
        if (item) item.tags = item.tags.filter(tag => tag.id !== Number(args.tagId));
        return null;
      }
      case 'remove_tag': {
        tags = tags.map(tag => tag.id === Number(args.id) ? { ...tag, removedAt: new Date().toISOString() } : tag);
        items = items.map(item => ({
          ...item,
          tags:
            (args.scope === 'active' && item.status !== 'Done' && item.status !== 'Canceled') ||
            (args.scope === 'canceled' && item.status === 'Canceled')
              ? item.tags.filter(tag => tag.id !== Number(args.id))
              : item.tags.map(tag => tag.id === Number(args.id)
                  ? { ...tag, removedAt: tags.find(candidate => candidate.id === tag.id)?.removedAt ?? null }
                  : tag),
        }));
        return null;
      }
      case 'restore_tag': {
        const tag = tags.find(candidate => candidate.id === Number(args.id));
        if (!tag) throw new Error('This tag no longer exists.');
        const restored = { ...tag, removedAt: null, updatedAt: new Date().toISOString() };
        tags = tags.map(candidate => candidate.id === restored.id ? restored : candidate);
        items = items.map(item => ({ ...item, tags: item.tags.map(candidate => candidate.id === restored.id ? restored : candidate) }));
        return currentTags().find(candidate => candidate.id === restored.id) ?? restored;
      }
      case 'get_retention_period': return retention;
      case 'set_retention_period': retention = String(args.period); return null;
      case 'get_storage_info': return storage;
      case 'list_folders': return { path: String(args.path), parent: String(args.path) === '/' ? null : '/', folders: [] };
      case 'probe_data_directory': return args.path === storage.dataDir;
      case 'set_data_directory':
        storage = { ...storage, dataDir: String(args.path) };
        if (args.mode === 'new') items = [];
        return null;
      case 'set_backup_directory': storage = { ...storage, backupDir: args.path as string | null }; return null;
      default: throw new Error('Unknown development command.');
    }
  }
  return {
    name: 'development-data',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev_data', (incoming, response) => {
        const request = incoming as unknown as {
          method?: string;
          on(event: 'data', listener: (chunk: unknown) => void): void;
          on(event: 'end', listener: () => void): void;
        };
        response.setHeader('Content-Type', 'application/json');
        if (request.method !== 'POST') { response.statusCode = 405; response.end('{}'); return; }
        let body = '';
        request.on('data', chunk => { body += String(chunk); });
        request.on('end', async () => {
          try {
            const { command, args } = JSON.parse(body) as { command: string; args: Record<string, unknown> };
            response.end(JSON.stringify({ value: await invoke(command, args ?? {}) }));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Development request failed.' }));
          }
        });
      });
    },
  };
}
