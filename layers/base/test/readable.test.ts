import { describe, expect, it } from "vitest";
import { readable } from "../app/workspace/tabs/readable.js";

describe("identifiers shown in a table", () => {
  it("read as words", () => {
    expect(readable("logistic_regression")).toBe("Logistic regression");
    expect(readable(undefined)).toBe("–");
  });
});
