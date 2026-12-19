import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const { RELEASE_VERSION: version, REPOSITORY: repository } = process.env;
if (!version || !/^\d+\.\d+\.\d+$/.test(version) || !repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
  throw new Error("A semantic version and owner/repository are required");
}
const root = "desktop-package";
for (const platform of ["linux", "windows", "macos"]) {
  const directory = join(root, "installers", platform);
  if (!statSync(directory).isDirectory() || readdirSync(directory).length === 0) {
    throw new Error(`Missing installers for ${platform}`);
  }
}
const owner = repository.split("/")[0].toLowerCase();
writeFileSync(join(root, "package.json"), JSON.stringify({
  name: `@${owner}/cetro-desktop`,
  version,
  description: "Cetro desktop installers",
  repository: { type: "git", url: `git+https://github.com/${repository}.git` },
  files: ["installers/"],
}, null, 2) + "\n");
