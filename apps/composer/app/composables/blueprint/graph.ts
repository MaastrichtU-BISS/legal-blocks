// Every connection the registry allows, as a graph to build a platform from.
//
// A node is a module, plus Sign-in. An edge runs from A to B when something A
// produces is what B needs to work on. Columns are ranks: a module sits one
// column right of the furthest module that can feed it, so every arrow points
// rightwards. Sign-in has no edges.

import type { Manifest, Registry } from "@legal-blocks/manifest";
import { accepts, feeds, inputOf } from "@legal-blocks/manifest";
import { SIGN_IN_ID } from "../board/signIn";

export const SIGN_IN = SIGN_IN_ID;

export interface BlueprintNode {
  id: string;
  name: string;
  icon?: string;
  /** Column: 0 for modules that need nothing. */
  rank: number;
  /** Position within the column. */
  row: number;
  /** Absent for Sign-in. */
  manifest?: Manifest;
}

export interface BlueprintEdge {
  from: string;
  to: string;
  /** What flows along it, such as corpus@1. */
  type: string;
}

export interface Blueprint {
  nodes: BlueprintNode[];
  edges: BlueprintEdge[];
}

export function blueprintGraph(reg: Registry): Blueprint {
  const modules = Object.values(reg.modules).sort((a, b) => a.name.localeCompare(b.name));
  const edges: BlueprintEdge[] = [];
  for (const a of modules) {
    for (const b of modules) {
      const input = inputOf(b);
      if (a.id === b.id || !input || !feeds(reg, a, b)) continue;
      const out = (a.outputs ?? []).find((o) => accepts(reg, o.type, input))!;
      edges.push({ from: a.id, to: b.id, type: out.type });
    }
  }

  const rank = ranks(modules.map((m) => m.id), edges);
  const nodes: BlueprintNode[] = [
    { id: SIGN_IN, name: "Sign-in", icon: "user", rank: 0, row: 0 },
    ...modules.map((m) => ({ id: m.id, name: m.name, icon: m.icon, rank: rank.get(m.id)!, row: 0, manifest: m })),
  ];
  // Each node's place within its column, in name order.
  const rows = new Map<number, number>();
  for (const n of nodes) {
    n.row = rows.get(n.rank) ?? 0;
    rows.set(n.rank, n.row + 1);
  }
  return { nodes, edges };
}

/**
 * Each node's column: the longest path to it from a node nothing feeds. A
 * graph with a cycle would never settle, so it stops after one pass per node.
 */
export function ranks(ids: string[], edges: { from: string; to: string }[]): Map<string, number> {
  const rank = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const e of edges) {
      const next = rank.get(e.from)! + 1;
      if (next > rank.get(e.to)!) {
        rank.set(e.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return rank;
}
