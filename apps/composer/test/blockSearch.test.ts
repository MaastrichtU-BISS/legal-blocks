import { describe, expect, it } from "vitest";
import { matchesSearch } from "../app/composables/blockSearch";

describe("searching blocks", () => {
  it("keeps a block when every word is in its name, id or description, in any case", () => {
    expect(matchesSearch("", "Annotate")).toBe(true);
    expect(matchesSearch("annot", "Annotate", "Span and document-level annotation.")).toBe(true);
    expect(matchesSearch("SPAN level", "Annotate", "Span and document-level annotation.")).toBe(true);
    expect(matchesSearch("citation", "Explore documents", "Table and citation-graph views")).toBe(true);
    expect(matchesSearch("zenodo train", "Train models", "Train a classifier.")).toBe(false);
  });

  it("finds a block by words in its smaller package title", () => {
    expect(matchesSearch("agreement metrics", "Agreement metrics", "vue-iaa-metrics")).toBe(true);
    expect(matchesSearch("iaa", "Agreement metrics", "vue-iaa-metrics")).toBe(true);
    expect(matchesSearch("vue", "Agreement metrics", "vue-iaa-metrics")).toBe(true);
  });
});
