import { describe, expect, it } from "vitest";
import { insertionIndex, markerAt, type Box } from "../app/composables/dropPosition";

const row = (n: number, top = 0): Box[] =>
  Array.from({ length: n }, (_, i) => ({ left: i * 100, top, width: 80, height: 60 }));

describe("where a dropped block lands", () => {
  it("goes first on an empty board", () => {
    expect(insertionIndex(500, 500, [])).toBe(0);
  });

  it("goes before the nearest block when dropped on its left, after it on its right", () => {
    const boxes = row(3);
    expect(insertionIndex(110, 30, boxes)).toBe(1); // left half of the second block: its input
    expect(insertionIndex(170, 30, boxes)).toBe(2); // right half: its output
    expect(insertionIndex(-40, 30, boxes)).toBe(0); // far left: before everything
    expect(insertionIndex(900, 30, boxes)).toBe(3); // far right: after everything
  });

  it("puts the gap between two blocks in one place, from either side", () => {
    const boxes = row(2);
    expect(insertionIndex(85, 30, boxes)).toBe(1);
    expect(insertionIndex(95, 30, boxes)).toBe(1);
  });

  it("follows the nearest block onto the next row of a wrapped line", () => {
    const boxes = [...row(2), ...row(1, 100).map((b) => ({ ...b }))];
    expect(insertionIndex(10, 130, boxes)).toBe(2);
  });

  it("draws the marker in the gap before a block, or after the last", () => {
    const boxes = row(2);
    expect(markerAt(1, boxes)).toEqual({ left: 95, top: 0, width: 2, height: 60 });
    expect(markerAt(2, boxes)).toEqual({ left: 183, top: 0, width: 2, height: 60 });
    expect(markerAt(0, [])).toBeNull();
  });
});
