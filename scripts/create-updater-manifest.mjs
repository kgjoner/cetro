import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [inputRoot, outputRoot, version, notesPath, repository] = process.argv.slice(2);
if (!inputRoot || !outputRoot || !version || !notesPath || !repository) {
  throw new Error(
    'Usage: create-updater-manifest.mjs <input-root> <output-root> <version> <notes-file> <owner/repository>',
  );
}

const platformPatterns = {
  linux: '.AppImage.tar.gz',
  windows: '.exe.zip',
  macos: '.app.tar.gz',
};

async function collectFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(entryPath));
    else files.push(entryPath);
  }
  return files;
}

function architectureOf(filePath) {
  const normalized = path.basename(filePath).toLowerCase();
  if (normalized.includes('aarch64') || normalized.includes('arm64')) return 'aarch64';
  if (normalized.includes('x86_64') || normalized.includes('amd64') || normalized.includes('x64')) {
    return 'x86_64';
  }
  if (normalized.includes('i686') || normalized.includes('x86')) return 'i686';
  throw new Error(`Could not determine the updater architecture for ${filePath}`);
}

function targetOf(platform, architecture) {
  const operatingSystem = platform === 'macos' ? 'darwin' : platform;
  return `${operatingSystem}-${architecture}`;
}

function belongsToPlatform(filePath, platform) {
  const relative = path.relative(inputRoot, filePath).toLowerCase();
  return relative.split(path.sep).includes(platform)
    || relative.split(path.sep).includes(`updater-${platform}`);
}

async function main() {
  const files = await collectFiles(inputRoot);
  const platforms = {};
  await mkdir(outputRoot, { recursive: true });

  for (const [platform, suffix] of Object.entries(platformPatterns)) {
    const packages = files.filter((file) => belongsToPlatform(file, platform)
      && file.endsWith(suffix));
    if (packages.length !== 1) {
      throw new Error(`Expected one ${platform} updater package, found ${packages.length}`);
    }

    const updaterPackage = packages[0];
    const signaturePath = `${updaterPackage}.sig`;
    if (!files.includes(signaturePath) || !(await stat(signaturePath)).isFile()) {
      throw new Error(`Missing updater signature for ${updaterPackage}`);
    }

    const architecture = architectureOf(updaterPackage);
    const filename = `Cetro-${version}-${platform}-${architecture}${suffix}`;
    await copyFile(updaterPackage, path.join(outputRoot, filename));
    await copyFile(signaturePath, path.join(outputRoot, `${filename}.sig`));
    const target = targetOf(platform, architecture);
    platforms[target] = {
      signature: (await readFile(signaturePath, 'utf8')).trim(),
      url: `https://github.com/${repository}/releases/download/v${version}/${encodeURIComponent(filename)}`,
    };
  }

  const manifest = {
    version,
    notes: await readFile(notesPath, 'utf8'),
    pub_date: new Date().toISOString(),
    platforms,
  };
  await writeFile(path.join(outputRoot, 'latest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

await main();
