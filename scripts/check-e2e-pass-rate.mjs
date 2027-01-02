import { rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

rmSync(".nyc_output", { recursive: true, force: true });

const unitRun = spawnSync(
  "pnpm",
  ["test:unit:coverage"],
  { stdio: "inherit" },
);
if (unitRun.status !== 0) process.exit(unitRun.status ?? 1);

const testRun = spawnSync(
  "pnpm",
  ["exec", "playwright", "test", "--reporter=json"],
  {
    env: { ...process.env, VITE_COVERAGE: "true" },
    encoding: "utf8",
  },
);

if (testRun.stdout) process.stdout.write(testRun.stdout);
if (testRun.stderr) process.stderr.write(testRun.stderr);

let report;
try {
  report = JSON.parse(testRun.stdout);
} catch {
  console.error("Could not parse the Playwright JSON report.");
  process.exit(testRun.status ?? 1);
}

const tests = report.suites.flatMap(function flatten(suite) {
  return [
    ...(suite.specs ?? []).flatMap((spec) => spec.tests ?? []),
    ...(suite.suites ?? []).flatMap(flatten),
  ];
});
const completed = tests.filter((test) => test.results?.length);
const passed = completed.filter((test) =>
  test.results.every((result) => result.status === "passed"),
).length;
const passRate = completed.length === 0 ? 0 : (passed / completed.length) * 100;

console.log(`Playwright pass rate: ${passRate.toFixed(1)}% (${passed}/${completed.length})`);
if (testRun.status !== 0 || completed.length === 0 || passRate !== 100) {
  process.exit(testRun.status || 1);
}

const coverageRun = spawnSync(
  "pnpm",
  [
    "exec",
    "nyc",
    "report",
    "--reporter=text",
    "--reporter=lcov",
  ],
  { stdio: "inherit" },
);
process.exit(coverageRun.status ?? 1);
