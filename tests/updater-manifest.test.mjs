import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

const run = promisify(execFile);

test('creates a manifest from Tauri v2 updater bundles and signatures', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'cetro-updater-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const input = path.join(root, 'updaters');
  const output = path.join(root, 'assets');
  const notes = path.join(root, 'notes.md');
  const bundles = {
    linux: 'Cetro_1.2.3_amd64.AppImage',
    windows: 'Cetro_1.2.3_x64-setup.exe',
    macos: 'Cetro_1.2.3_aarch64.app.tar.gz',
  };
  for (const [platform, filename] of Object.entries(bundles)) {
    const directory = path.join(input, `updater-${platform}`);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), 'bundle');
    await writeFile(path.join(directory, `${filename}.sig`), 'signature');
  }
  await writeFile(notes, 'Release notes');
  const args = ['scripts/create-updater-manifest.mjs', input, output, '1.2.3', notes, 'owner/repo'];
  await run(process.execPath, args);
  const manifest = JSON.parse(await readFile(path.join(output, 'latest.json'), 'utf8'));
  assert.deepEqual(Object.keys(manifest.platforms).sort(), ['darwin-aarch64', 'linux-x86_64', 'windows-x86_64']);
  for (const platform of Object.values(manifest.platforms)) {
    assert.equal(platform.signature, 'signature');
    assert.match(platform.url, /^https:\/\/github\.com\/owner\/repo\/releases\/download\/v1\.2\.3\//);
  }
  await rm(path.join(input, 'updater-macos', `${bundles.macos}.sig`));
  await assert.rejects(run(process.execPath, args), /Missing updater signature/);
});
