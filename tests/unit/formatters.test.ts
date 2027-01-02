import { describe, expect, it } from "vitest";
import { errorText, formatDate, formatRelative, formatTimestamp } from "../../src/utils/formatters";

describe("formatters", () => {
  it("formats errors, dates, timestamps, and relative ranges", () => {
    expect(errorText(new Error("failed"))).toBe("failed");
    expect(errorText("failed")).toBe("failed");
    expect(formatDate("2027-01-02", "pt-BR")).toBeTruthy();
    expect(formatTimestamp("2027-01-02T12:00:00.000Z", "es")).toBeTruthy();
    expect(formatRelative("invalid", "en")).toBe("just now");
    const now = Date.now();
    expect(formatRelative(new Date(now - 30_000).toISOString(), "en")).toBe("just now");
    expect(formatRelative(new Date(now - 30 * 60_000).toISOString(), "en")).toContain("m ago");
    expect(formatRelative(new Date(now - 2 * 60 * 60_000).toISOString(), "en")).toContain("h ago");
    expect(formatRelative(new Date(now - 2 * 24 * 60 * 60_000).toISOString(), "en")).toContain("d ago");
    expect(formatRelative(new Date(now - 8 * 24 * 60 * 60_000).toISOString(), "en")).toBeTruthy();
  });
});
