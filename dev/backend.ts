import type { Plugin } from 'vite';
import type { Item, ItemInput } from '../src/models/item';
import { seedItems } from './seed.ts';

export function developmentBackend(): Plugin {
  let items = seedItems();
  let nextId = items.length + 1;
  let retention = 'week';
  let storage = { dataDir: '/development/cetro', backupDir: null as string | null, lastBackup: null, backupError: null };
  function invoke(command: string, args: Record<string, unknown>): unknown {
    const completed = (input: ItemInput) => input.status === 'Done' || input.status === 'Canceled';
    switch (command) {
      case 'list_items': return items.filter(item => item.type === args.itemType);
      case 'create_item': {
        const input = args.input as ItemInput;
        const now = new Date().toISOString();
        const item: Item = { ...input, id: nextId++, createdAt: now, updatedAt: now, completedAt: completed(input) ? now : null };
        items.push(item);
        return item;
      }
      case 'update_item': {
        const index = items.findIndex(item => item.id === args.id);
        if (index < 0) throw new Error('This item no longer exists.');
        const prior = items[index];
        const input = args.input as ItemInput;
        const now = new Date().toISOString();
        const item = { ...prior, ...input, updatedAt: now, completedAt: completed(input) ? (prior.status === input.status ? prior.completedAt : now) : null };
        items[index] = item;
        return item;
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
        request.on('end', () => {
          try {
            const { command, args } = JSON.parse(body) as { command: string; args: Record<string, unknown> };
            response.end(JSON.stringify({ value: invoke(command, args ?? {}) }));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Development request failed.' }));
          }
        });
      });
    },
  };
}
