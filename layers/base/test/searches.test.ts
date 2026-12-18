import { describe, expect, it } from "vitest";
import { lastRun } from "../app/workspace/tabs/searches.js";

describe("lastRun", () => {
  it("reads the stored time as UTC", () => {
    expect(lastRun({ run_at: "2026-12-18 09:53:52" })).toBe(new Date("2026-12-18T09:53:52Z").toLocaleString());
  });

  it("is empty for another tab's row, which has no run date", () => {
    expect(lastRun({})).toBe("");
  });
});
