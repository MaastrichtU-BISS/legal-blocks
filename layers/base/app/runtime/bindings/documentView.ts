// Explore documents (vue-legal-docs-visualizer): a table and a citation graph
// of what the block linked to it found.

import type { Binding, CorpusValue } from "./types";
import { resultsOf } from "./values";


/**
 * vue-legal-docs-visualizer. A pure view: it renders what the block linked to
 * it found. Its manifest declares no output, so a design ends there; output()
 * is kept only because every binding has one.
 */
export const DocumentPassthrough: Binding = {
  async props(ctx) {
    return visualiserProps((await ctx.input("documents")) as CorpusValue);
  },
  async output(ctx): Promise<CorpusValue> {
    return (await ctx.input("documents")) as CorpusValue;
  },
};

/** The documents and citations the viewer draws. */
async function visualiserProps(value: CorpusValue): Promise<Record<string, unknown>> {
  return {
    docs: await resultsOf(value),
    edges: value.kind === "results" ? value.edges : [],
  };
}
