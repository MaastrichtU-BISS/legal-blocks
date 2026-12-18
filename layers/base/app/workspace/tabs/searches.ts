// The Searches tab: a block whose output keeps its request (Port.keep), such
// as Search documents, lists what each person asked. Opening one runs it again
// and hands what it finds now to the blocks after it; nothing found is stored.

import type { Row } from "vue-legal-workspace";
import { getKeptRequests, removeRequest, type KeptRequest } from "../../api";
import { describeSearch } from "../../runtime/bindings/searchQuery";
import { withRemoval } from "./removal";
import type { Tab } from "./tab";

export const searchesTabId = (nodeId: string) => `kept-${nodeId}`;

export function searchesTab(nodeId: string, label: string, openLabel: string): Tab {
  return withRemoval<KeptRequest>(
    {
      id: searchesTabId(nodeId),
      label,
      columns: [
        { key: "name", label: "Search" },
        { key: "found", label: "Found last time", align: "end" },
        { key: "run_at", label: "Last run", align: "end" },
      ],
      // Named here rather than in a cell, so an opened search is headed by it too.
      list: async () =>
        (await getKeptRequests(nodeId)).map((r) => ({ ...r, name: searchName(r) })) as unknown as Row[],
      createLabel: "New search",
      createTitle: "New search",
      openable: true,
      openLabel,
      empty: "No searches yet. Each search you run is kept here, so you can run it again later.",
    },
    {
      name: (r) => searchName(r),
      remove: (r) => removeRequest(r.id),
    },
  );
}

export function searchName(r: KeptRequest): string {
  return r.name || describeSearch(r.request);
}

export function lastRun(r: Partial<KeptRequest>): string {
  // Switching tabs, the shell briefly renders another tab's row here.
  if (!r.run_at) return "";
  const date = new Date(r.run_at.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? r.run_at : date.toLocaleString();
}
