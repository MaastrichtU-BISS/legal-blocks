import { describe, expect, it } from "vitest";
import type { DocumentReadings, Reading, TaskReadings } from "@legal-blocks/db";
import { labelsFromTask, SKIPPED } from "../server/ml/labels-from-task";

function reading(user_id: number, more: Partial<Reading> = {}): Reading {
  return { user_id, annotator: `${user_id}@x.org`, done: true, labels: [], spans: [], ...more };
}

function task(level: string, documents: [string, Reading[]][]): TaskReadings {
  return {
    task_id: 1,
    name: "T",
    annotation_level: level,
    documents: documents.map(([text, readings]): DocumentReadings => ({ name: text, full_text: text, readings })),
  };
}

describe("a document task as text classification", () => {
  const votes = task("document", [
    ["all agree", [reading(1, { labels: ["a"] }), reading(2, { labels: ["a"] }), reading(3, { labels: ["a"] })]],
    ["two to one", [reading(1, { labels: ["a"] }), reading(2, { labels: ["b"] }), reading(3, { labels: ["b"] })]],
    ["a tie", [reading(1, { labels: ["a"] }), reading(2, { labels: ["b"] })]],
    ["untouched", [reading(1, { done: false }), reading(2, { done: false })]],
    ["one of two", [reading(1, { labels: ["a"] }), reading(2, { done: false })]],
    ["two labels", [reading(1, { labels: ["a", "b"] })]],
  ]);

  it("by majority keeps the most given label, and leaves out ties", () => {
    const out = labelsFromTask(votes, { rule: "majority" });
    expect(out.kind).toBe("classification");
    expect(out.columns).toEqual(["text", "label"]);
    expect(out.rows).toEqual([
      { text: "all agree", label: "a" },
      { text: "two to one", label: "b" },
      { text: "one of two", label: "a" },
    ]);
    expect(out.skipped).toEqual({ [SKIPPED.tie]: 1, [SKIPPED.unanswered]: 1, [SKIPPED.severalLabels]: 1 });
  });

  it("by agreement keeps only what everyone who answered gave alike", () => {
    const out = labelsFromTask(votes, { rule: "agreement" });
    expect(out.rows.map((r) => r.text)).toEqual(["all agree", "one of two"]);
    expect(out.skipped[SKIPPED.disagree]).toBe(2);
  });

  it("by one annotator keeps theirs alone", () => {
    const out = labelsFromTask(votes, { rule: "annotator", userId: 2 });
    expect(out.rows).toEqual([
      { text: "all agree", label: "a" },
      { text: "two to one", label: "b" },
      { text: "a tie", label: "b" },
    ]);
    expect(out.skipped[SKIPPED.notTheirs]).toBe(3);
  });
});

describe("a span task as entity recognition", () => {
  const party = { start: 4, end: 10, label: "party", text: "tenant" };
  const duty = { start: 11, end: 16, label: "duty", text: "shall" };
  const marks = task("word", [
    ["The tenant shall pay.", [reading(1, { spans: [party, duty] }), reading(2, { spans: [party] }), reading(3, { spans: [party, duty] })]],
    ["Nothing here.", [reading(1), reading(2)]],
    ["Not yet.", [reading(1, { done: false })]],
  ]);

  it("by majority keeps the stretches more than half marked exactly", () => {
    const out = labelsFromTask(marks, { rule: "majority" });
    expect(out.kind).toBe("ner");
    expect(out.columns).toEqual(["text", "entities"]);
    expect(JSON.parse(out.rows[0]!.entities!)).toEqual([
      { text: "tenant", start: 4, end: 10, type: "party" },
      { text: "shall", start: 11, end: 16, type: "duty" },
    ]);
    // Finished with nothing marked is an answer: no entities in it.
    expect(out.rows[1]).toEqual({ text: "Nothing here.", entities: "[]" });
    expect(out.skipped).toEqual({ [SKIPPED.unanswered]: 1 });
  });

  it("by agreement keeps a text only when everyone marked the same", () => {
    const out = labelsFromTask(marks, { rule: "agreement" });
    expect(out.rows.map((r) => r.text)).toEqual(["Nothing here."]);
    expect(out.skipped[SKIPPED.disagree]).toBe(1);
  });

  it("by one annotator keeps their marks", () => {
    const out = labelsFromTask(marks, { rule: "annotator", userId: 2 });
    expect(JSON.parse(out.rows[0]!.entities!)).toEqual([{ text: "tenant", start: 4, end: 10, type: "party" }]);
  });
});
