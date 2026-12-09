// What a composed platform *is*: an ordered list of module instances. A
// pipeline.json plus the platform image is the entire exported product, which
// is why nothing here is specific to any one module.
//
// The person draws the connections, so a design carries `links`, and each
// node a `position` on the board. Export keeps the links and drops the
// positions (see links.ts).

import type { Manifest } from "./manifest.js";
import type { Registry } from "./registry.js";

/**
 * One instance of a module in a pipeline. Two annotate steps in the same
 * pipeline are two nodes sharing a module.
 */
export interface Node {
  id: string;
  module: string;
  label?: string;
  config?: Record<string, unknown>;
  /** Where the block sits on the composer's board. Design only; not exported. */
  position?: { x: number; y: number };
}

/** A connection the person drew: `from`'s output feeds `to`'s input. Node ids. */
export interface Link {
  from: string;
  to: string;
}

/** The exported platform's definition. */
export interface Pipeline {
  version: number;
  name: string;
  /**
   * Files written when a platform could keep nothing say "pipeline" or
   * "workspace" here. Every platform has a database now, so it is read only
   * to catch a typo.
   */
  kind?: "pipeline" | "workspace";
  /** Whether people have to sign in with an email and password. */
  login?: boolean;
  /** The blocks. */
  nodes: Node[];
  /** The connections drawn in the composer: which block feeds which. */
  links?: Link[];
}

/** Whether this platform asks people to sign in. Absent means it does not. */
export function requiresLogin(p: Pipeline): boolean {
  return p.login === true;
}

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

/**
 * Reads and validates a pipeline against a registry.
 *
 * Throws with the message the user should see: these are read by whoever is
 * composing, and "cannot connect a to b" is the whole feedback loop.
 */
export function parsePipeline(raw: unknown, reg: Registry): Pipeline {
  const p = migrate((typeof raw === "string" ? JSON.parse(raw) : raw) as Pipeline);
  validatePipeline(p, reg);
  return p;
}

/**
 * Brings a pipeline written when this was a graph up to the ordered list.
 *
 * An export's compose file invites upgrading in place by changing an image
 * tag, so a pipeline.json written by an older composer will meet a newer
 * platform. Back then the runtime laid steps out in dependency order rather
 * than array order, and the two could differ — so reading such a file means
 * putting the nodes in the order its edges implied, then forgetting them.
 *
 * Anything that is already a list passes through untouched.
 */
function migrate(p: Pipeline): Pipeline {
  const legacy = (p as { edges?: { from?: { node?: string }; to?: { node?: string } }[] }).edges;
  if (!Array.isArray(legacy) || legacy.length === 0 || !Array.isArray(p.nodes)) return p;

  const deps = new Map<string, string[]>();
  for (const e of legacy) {
    const to = e?.to?.node;
    const from = e?.from?.node;
    if (typeof to === "string" && typeof from === "string") {
      deps.set(to, [...(deps.get(to) ?? []), from]);
    }
  }

  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const ordered: Node[] = [];
  const seen = new Set<string>();
  const walk = (id: string): void => {
    // A cycle in a hand-edited legacy file stops here rather than looping: the
    // result is still a list, which is the only shape that can run now.
    if (seen.has(id)) return;
    seen.add(id);
    for (const dep of deps.get(id) ?? []) walk(dep);
    const node = byId.get(id);
    if (node) ordered.push(node);
  };
  for (const n of p.nodes) walk(n.id);

  const { edges: _dropped, ...rest } = p as Pipeline & { edges?: unknown };
  return { ...rest, nodes: ordered };
}

/**
 * Checks that every node names a known module and has a usable id. Whether the
 * blocks join up is chainProblems' question, asked by the composer at export.
 */
function validatePipeline(p: Pipeline, reg: Registry): void {
  if (!p || !Array.isArray(p.nodes) || p.nodes.length === 0) {
    throw new Error("pipeline has no nodes");
  }

  // Either word opens the same platform; anything else is a typo.
  if (p.kind !== undefined && p.kind !== "pipeline" && p.kind !== "workspace") {
    throw new Error(`unknown kind "${p.kind}" — expected pipeline or workspace`);
  }
  if (p.login !== undefined && typeof p.login !== "boolean") {
    throw new Error(`login must be true or false, not ${JSON.stringify(p.login)}`);
  }

  const ids = new Set<string>();
  for (const n of p.nodes) {
    if (!ID_PATTERN.test(n.id ?? "")) {
      throw new Error(`node id "${n.id}" must be alphanumeric, dash or underscore`);
    }
    if (ids.has(n.id)) {
      throw new Error(`duplicate node id "${n.id}"`);
    }
    if (!reg.modules[n.module]) {
      throw new Error(`node "${n.id}" references unknown module "${n.module}"`);
    }
    ids.add(n.id);
  }
}

/** Node ids in the order they are written in. */
export function order(p: Pipeline): string[] {
  return p.nodes.map((n) => n.id);
}

/**
 * The services the pipeline's modules require, so the platform mounts only
 * what is actually used.
 */
export function serviceIds(p: Pipeline, reg: Registry): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const n of p.nodes) {
    for (const s of reg.modules[n.module]?.services ?? []) {
      if (!seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
  }
  return out;
}

/** The manifest for a node, or undefined if the registry does not have it. */
export function moduleOf(p: Pipeline, reg: Registry, nodeId: string): Manifest | undefined {
  const node = p.nodes.find((n) => n.id === nodeId);
  return node ? reg.modules[node.module] : undefined;
}
