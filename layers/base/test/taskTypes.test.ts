import { describe, expect, it } from "vitest";
import { distinctTaskTypes } from "../app/getannotations/taskTypes.js";
import type { TaskType } from "../app/api/index.js";

const type = (value: string) => ({ value, label: value, required_columns: ["text"] }) as unknown as TaskType;

describe("the task types Get annotations offers", () => {
  it("offers each training once", () => {
    const offered = distinctTaskTypes(
      ["classification", "document_classification", "ner", "named_entity_recognition", "judgment_prediction", "topic_modeling"].map(type),
    );
    expect(offered.map((t) => t.value)).toEqual(["classification", "ner", "topic_modeling"]);
  });

  it("keeps a second name when the first is not offered", () => {
    expect(distinctTaskTypes([type("document_classification")]).map((t) => t.value)).toEqual(["document_classification"]);
  });
});
