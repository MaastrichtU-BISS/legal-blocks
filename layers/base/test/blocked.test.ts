import { describe, expect, it } from "vitest";
import { annotationsBlocked, modelBlocked, taskBlocked } from "../app/workspace/tabs/blocked.js";

const counts = (datasets: number, labelsets: number, trainingSets: number) => ({ datasets, labelsets, trainingSets });

describe("why a button cannot work yet", () => {
  it("names exactly what a task is missing", () => {
    expect(taskBlocked(counts(0, 0, 0))).toBe("A task needs documents and labels: add documents and labels first.");
    expect(taskBlocked(counts(1, 0, 0))).toBe("A task needs documents and labels: add labels first.");
    expect(taskBlocked(counts(1, 1, 0))).toBeUndefined();
  });

  it("asks for documents before annotations, and training data before a model", () => {
    expect(annotationsBlocked(counts(0, 0, 0))).toMatch(/add some in Documents/);
    expect(annotationsBlocked(counts(1, 0, 0))).toBeUndefined();
    expect(modelBlocked(counts(1, 1, 0))).toMatch(/get annotations/);
    expect(modelBlocked(counts(0, 0, 1))).toBeUndefined();
  });
});
