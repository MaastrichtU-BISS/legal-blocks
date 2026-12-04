// The connections of a design, and what fits.
//
// A block's input is fed by one other block's output, along a link the person
// drew. A link fits when that output is something the input reads. When it
// does not, an adapter block may convert one into the other.

import type { Manifest, Port, Registry } from "./manifest.js";
import { canConnect } from "./manifest.js";
import type { Link, Node, Pipeline } from "./pipeline.js";
import { exportKind } from "./pipeline.js";

/** The input a block cannot work without, if any. */
export function inputOf(m: Manifest | undefined): Port | undefined {
  return m?.inputs?.find((p) => p.required);
}

/** Whether something of type `out` can go into `port`. */
export function accepts(reg: Registry, out: string, port: Port): boolean {
  return [port.type, ...(port.alsoAccepts ?? [])].some((t) => canConnect(reg, out, t));
}

/** Whether `from` produces something `to` reads. */
export function feeds(reg: Registry, from: Manifest | undefined, to: Manifest | undefined): boolean {
  const input = inputOf(to);
  return !!input && (from?.outputs ?? []).some((o) => accepts(reg, o.type, input));
}

/** Adapter blocks that would make `from` feed `to`: `from` → adapter → `to`. */
export function adaptersBetween(reg: Registry, from: Manifest | undefined, to: Manifest | undefined): Manifest[] {
  return Object.values(reg.modules)
    .filter((a) => a.role === "adapter" && a.id !== from?.id && a.id !== to?.id)
    .filter((a) => feeds(reg, from, a) && feeds(reg, a, to))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The design's links. A design written before links existed has none, and is
 * read the way it was meant then: in a pipeline each step fed by the one
 * before it, in a workspace each tool by the first other tool that provides
 * what it needs.
 */
export function linksOf(p: Pipeline, reg: Registry): Link[] {
  if (p.links) return p.links;
  if (exportKind(p) === "pipeline") {
    return p.nodes.slice(1).map((n, i) => ({ from: p.nodes[i]!.id, to: n.id }));
  }
  return p.nodes.flatMap((n) => {
    if (!inputOf(reg.modules[n.module])) return [];
    const from = p.nodes.find((o) => o.id !== n.id && feeds(reg, reg.modules[o.module], reg.modules[n.module]));
    return from ? [{ from: from.id, to: n.id }] : [];
  });
}

/** Whether one link fits. */
export function linkFits(p: Pipeline, reg: Registry, link: Link): boolean {
  const module = (id: string) => reg.modules[p.nodes.find((n) => n.id === id)?.module ?? ""];
  return feeds(reg, module(link.from), module(link.to));
}

/**
 * The design as the platform reads it: a pipeline's steps in the order their
 * links run, and no links or positions. Call it on a design that is ready
 * (notReady is empty); otherwise the order is whatever it was.
 */
export function forExport(p: Pipeline, reg: Registry): Pipeline {
  const { links: _links, ...rest } = p;
  const nodes = (exportKind(p) === "pipeline" ? chainOrder(p, reg) : null) ?? p.nodes;
  return { ...rest, nodes: nodes.map(({ position: _position, ...n }) => n) };
}

/** A pipeline's nodes along its links, when they form one line covering every node. */
export function chainOrder(p: Pipeline, reg: Registry): Node[] | null {
  const links = linksOf(p, reg);
  const next = new Map(links.map((l) => [l.from, l.to]));
  const fed = new Set(links.map((l) => l.to));
  const starts = p.nodes.filter((n) => !fed.has(n.id));
  if (starts.length !== 1) return null;
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const order: Node[] = [];
  for (let id: string | undefined = starts[0]!.id; id && order.length <= p.nodes.length; id = next.get(id)) {
    order.push(byId.get(id)!);
  }
  return order.length === p.nodes.length ? order : null;
}
