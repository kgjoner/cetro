import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const base = JSON.parse(readFileSync("package.json", "utf8")).version;
const tags = git("tag", "--list", "v*").split("\n")
  .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag));
const compare = (a, b) => {
  const x = a.slice(1).split(".").map(Number);
  const y = b.slice(1).split(".").map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
const latest = tags.sort(compare).at(-1);
const existing = git("tag", "--points-at", "HEAD").split("\n").filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag)).sort(compare).at(-1);
if (existing) {
  writeFileSync("release-notes.md", git("for-each-ref", "--format=%(contents)", `refs/tags/${existing}`) + "\n");
  console.log(existing.slice(1));
  process.exit(0);
}
const current = latest && compare(latest, `v${base}`) >= 0 ? latest.slice(1) : base;
// Before the first release there is no tag to mark the start of the
// unreleased history. Include earlier pushes so their changes can be released.
const range = latest ? `${latest}..HEAD` : "HEAD";
console.error(`Checking release commits in ${range}`);
const commits = git("log", "--format=%H%x1f%s%x1f%b%x1e", range).split("\x1e")
  .filter((entry) => entry.trim()).map((entry) => {
    const [hash, subject, body = ""] = entry.trim().split("\x1f");
    const match = /^([a-z]+)(?:\(([^)]*)\))?(!)?:\s*(.*)$/i.exec(subject);
    return { hash, subject, body, type: match?.[1].toLowerCase(), breaking: Boolean(match?.[3] || /^BREAKING[ -]CHANGE:/im.test(body)) };
  });
const major = commits.some((commit) => commit.breaking);
const minor = commits.some((commit) => commit.type === "feat");
const patch = commits.some((commit) => ["fix", "perf"].includes(commit.type));
if (!major && !minor && !patch) {
  console.error("No release-triggering commits found (feat, fix, perf, or breaking change).");
  console.log("");
  process.exit(0);
}
let [a, b, c] = current.split(".").map(Number);
if (major) { a++; b = 0; c = 0; }
else if (minor) { b++; c = 0; }
else { c++; }
const version = `${a}.${b}.${c}`;
const sections = [ ["Breaking changes", (c) => c.breaking],
  ["Features", (c) => c.type === "feat" && !c.breaking],
  ["Fixes", (c) => c.type === "fix" && !c.breaking],
  ["Performance", (c) => c.type === "perf" && !c.breaking] ];
const notes = sections.flatMap(([title, matches]) => {
  const entries = commits.filter(matches);
  return entries.length ? [`## ${title}\n\n` + entries.map((c) => `- ${c.subject} (${c.hash.slice(0, 7)})`).join("\n")] : [];
}).join("\n\n");
writeFileSync("release-notes.md", notes + "\n");
console.log(version);
