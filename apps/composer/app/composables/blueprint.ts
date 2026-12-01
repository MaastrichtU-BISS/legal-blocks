// Every connection the registry allows, as a graph to build a platform from.
//
// A node is a module, plus Sign-in. An edge runs from A to B when something A
// produces is what B needs to work on. Columns are topological ranks: a
// module sits one column right of the furthest module that can feed it, so
// every arrow points rightwards. Building is a path through it: start at a
// module that needs nothing, then pick, each time, one the last pick feeds.
// Sign-in has no edges and can be picked at any time.

import type { Kind, Manifest, Registry } from "@legal-blocks/manifest";
import { canConnect, supportsKind } from "@legal-blocks/manifest";

export const SIGN_IN = "sign-in";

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

const needs = (m: Manifest) => m.inputs?.find((p) => p.required);

export function blueprintGraph(reg: Registry): Blueprint {
  const modules = Object.values(reg.modules).sort((a, b) => a.name.localeCompare(b.name));
  const edges: BlueprintEdge[] = [];
  for (const a of modules) {
    for (const b of modules) {
      const input = needs(b);
      if (a.id === b.id || !input) continue;
      const out = (a.outputs ?? []).find((o) => canConnect(reg, o.type, input.type));
      if (out) edges.push({ from: a.id, to: b.id, type: input.type });
    }
  }

  // Longest path from a module that needs nothing. A registry with a cycle
  // would never settle, so it stops after one pass per module.
  const rank = new Map<string, number>(modules.map((m) => [m.id, 0]));
  for (let pass = 0; pass < modules.length; pass++) {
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

  const nodes: BlueprintNode[] = [
    { id: SIGN_IN, name: "Sign-in", icon: "user", rank: 0, row: 0 },
    ...modules.map((m) => ({ id: m.id, name: m.name, icon: m.icon, rank: rank.get(m.id)!, row: 0, manifest: m })),
  ];
  const rows = new Map<number, number>();
  for (const n of nodes) {
    n.row = rows.get(n.rank) ?? 0;
    rows.set(n.rank, n.row + 1);
  }
  return { nodes, edges };
}

/** What may be picked next on the path: a starting module, then whatever the last pick feeds. */
export function nextChoices(graph: Blueprint, path: string[]): Set<string> {
  const last = path.at(-1);
  if (!last) {
    return new Set(graph.nodes.filter((n) => n.manifest && !needs(n.manifest)).map((n) => n.id));
  }
  return new Set(graph.edges.filter((e) => e.from === last && !path.includes(e.to)).map((e) => e.to));
}

/** A database when any picked module works only with one. */
export function kindFor(picked: Manifest[]): Kind {
  return picked.some((m) => !supportsKind(m, "pipeline")) ? "workspace" : "pipeline";
}
