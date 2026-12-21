/// <reference lib="dom" />
import { loadEnv, type Plugin } from 'vite';
import type { Item, ItemInput } from '../src/models/item';
import { seedItems } from './seed.ts';
import packageInfo from '../package.json' with { type: 'json' };

export function developmentBackend(): Plugin {
  const repository = loadEnv('development', '.', 'CETRO_').CETRO_GITHUB_REPOSITORY || 'kgjoner/cetro';
  let items = seedItems();
  let nextId = items.length + 1;
  let retention = 'week';
  let storage = { dataDir: '/development/cetro', backupDir: null as string | null, lastBackup: null, backupError: null };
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
