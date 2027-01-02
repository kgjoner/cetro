import { test as base, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

export const test = base.extend({
  page: async ({ page }, use) => {
    await use(page);
    const coverage = await page.evaluate(() => {
      return (window as typeof window & {
        __coverage__?: Record<string, unknown>;
      }).__coverage__;
    });
    if (coverage) {
      mkdirSync(".nyc_output", { recursive: true });
      writeFileSync(
        `.nyc_output/coverage-${randomUUID()}.json`,
        JSON.stringify(coverage),
      );
    }
  },
});

export { expect };
