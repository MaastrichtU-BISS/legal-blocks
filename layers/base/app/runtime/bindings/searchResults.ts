// What searches found, held on the page.
//
// A search's results are never stored (Port.keep): they are held here for the
// blocks it feeds, and this is the only state the runtime keeps. They are
// stored only if somebody saves them as documents, through Get full text.
// Reactive, so a step reading them follows each new search without being
// remounted.

import { reactive, ref } from "vue";
import type { CorpusValue, ResultNode } from "./types";

export interface Found {
  nodes: ResultNode[];
  edges: unknown[];
}

const pageResults = reactive(new Map<string, Found>());
const lastSearch = ref<string | null>(null);
/** Counts searches finished on this page, for views that redraw after each. */
export const searchesRun = ref(0);

/** Records what one search block just found. */
export function recordResults(nodeId: string, found: Found): void {
  pageResults.set(nodeId, found);
  lastSearch.value = nodeId;
  searchesRun.value++;
}

/** What the most recent search on this page found, for a step beside it. */
export function latestSearchResults(): ResultNode[] {
  return lastSearch.value ? (pageResults.get(lastSearch.value)?.nodes ?? []) : [];
}

/** Whether this search block has results on this page yet. */
export function hasResults(nodeId: string): boolean {
  return pageResults.has(nodeId);
}

/** What this search block has found so far, empty before the first search. */
export function resultValue(nodeId: string): CorpusValue {
  const found = pageResults.get(nodeId);
  return { kind: "results", nodes: found?.nodes ?? [], edges: found?.edges ?? [] };
}
