// Get full text. Reads what the search beside it found and saves those
// judgments, with their text, as a dataset that tasks are made from.

import { createDataset, fetchFullText } from "../../api";
import { latestSearchResults } from "./searchResults";
import type { Binding, BindingContext, CorpusValue, ResultNode } from "./types";

function found(nodes: ResultNode[]) {
  return nodes.map((n) => ({
    ecli: String(n.data["ecli"] ?? n.id),
    dataset: typeof n.data["dataset"] === "string" ? (n.data["dataset"] as string) : undefined,
  }));
}

function limitOf(ctx: BindingContext): number {
  const limit = Number(ctx.config["limit"]);
  return Number.isFinite(limit) && limit > 0 ? limit : 50;
}

export const FullText: Binding = {
  async props(ctx) {
    return {
      results: () => found(latestSearchResults()),
      limit: limitOf(ctx),
      fetch: fetchFullText,
      keepLabel: "Save as documents",
      keep: async (documents: { name: string; source: string; full_text: string }[]) => {
        await createDataset(ctx.datasetName ?? "Judgments", documents);
        ctx.refresh();
      },
    };
  },
  async output(): Promise<CorpusValue> {
    // Saved as a dataset; nothing travels on.
    return { kind: "documents", documents: [] };
  },
};
