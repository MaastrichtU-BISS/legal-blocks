// The Documents tab: every set of documents brought in, by import or saved
// from a search. "Add documents" shows only when something here imports.

import { removeDataset, type DatasetSummary } from "../../api";
import { usedBy, withRemoval } from "./removal";
import type { Tab } from "./tab";

export interface DocumentsOrigin {
  /** Whether a block here imports documents. */
  imports: boolean;
  /** Whether documents can come from a search instead. */
  searches: boolean;
}

export function documentsTab(list: () => Promise<DatasetSummary[]>, from: DocumentsOrigin): Tab {
  return withRemoval<DatasetSummary>(
    {
      id: "datasets",
      label: "Documents",
      columns: [
        { key: "name", label: "Name" },
        { key: "documents", label: "Documents", align: "end" },
        { key: "task_count", label: "Tasks", align: "end" },
      ],
      list,
      createLabel: from.imports ? "Add documents" : undefined,
      createTitle: "Add documents",
      empty: emptyText(from),
    },
    {
      name: (d) => d.name,
      consequence: (d) => (d.documents === 1 ? "its document" : `its ${d.documents.toLocaleString()} documents`),
      // The server refuses too, and counts more precisely: a task can draw on
      // documents from a dataset it was not made from.
      blocked: (d) => usedBy(d.task_count, "these documents"),
      remove: (d) => removeDataset(d.id),
    },
  );
}

function emptyText(from: DocumentsOrigin): string {
  if (from.imports) return "No documents yet. Everything else here is made from these.";
  if (from.searches) return "No documents yet. Search in Searches, then save the judgments you want with Get full text.";
  return "No documents yet.";
}
