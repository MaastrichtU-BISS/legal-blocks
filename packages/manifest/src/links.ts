// The connections of a design, and what fits.
//
// A block's input is fed by one other block's output, along a link the person
// drew. A link fits when that output is something the input reads. When it
// does not, an adapter block may convert one into the other.

import type { Manifest } from "./manifest.js";
import type { Port } from "./port.js";
import { canConnect, type Registry } from "./registry.js";
import type { Link, Pipeline } from "./pipeline.js";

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
 * The design's links. A design written before links existed has none, and
 * each block is read as fed by the first other block that provides what it
 * needs.
 */
export function linksOf(p: Pipeline, reg: Registry): Link[] {
  if (p.links) return p.links;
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
 * The design as the platform reads it: its blocks and the arrows between
 * them, without where they sat on the board. The arrows say which blocks a
 * search hands its results to.
 */
export function forExport(p: Pipeline, _reg: Registry): Pipeline {
  const { kind: _kind, ...rest } = p;
  return { ...rest, nodes: p.nodes.map(({ position: _position, ...n }) => n) };
}
