import { readFileSync, writeFileSync } from "node:fs";

const version = process.env.RELEASE_VERSION;
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error("RELEASE_VERSION must be a stable semantic version");
}
for (const file of ["package.json", "src-tauri/tauri.conf.json"]) {
  const json = JSON.parse(readFileSync(file, "utf8"));
  json.version = version;
  writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
}
for (const file of ["src-tauri/Cargo.toml", "src-tauri/Cargo.lock"]) {
  const contents = readFileSync(file, "utf8");
  const pattern = file.endsWith(".lock")
    ? /(\[\[package\]\]\r?\nname = "cetro"\r?\nversion = ")[^"]+(")/
    : /(\[package\][\s\S]*?\r?\nversion = ")[^"]+(")/;
  if (!pattern.test(contents)) throw new Error(`Cannot update ${file}`);
  writeFileSync(file, contents.replace(pattern, (_, prefix, suffix) => prefix + version + suffix));
}
