// The platform being designed, and what it would take to export it.
//
// Separate from the screens because it is the part with opinions. Blocks sit
// where they were dropped and connect however the person links them; whether
// that adds up to something that can run is answered by `missing`, and only
// export insists on it. None of this needs to know how anything looks.

import { computed, ref, type Ref } from "vue";
import type { Kind, Link, Manifest, Node, Pipeline, Registry } from "@legal-blocks/manifest";
import { adaptersBetween, exportKind, linkFits, notReady } from "@legal-blocks/manifest";
import { configWithDefaults } from "@base/types";

const blank = (): Pipeline => ({ version: 1, name: "", kind: "pipeline", nodes: [], links: [] });

export interface Step {
  node: Node;
  manifest: Manifest | undefined;
}

export interface Point {
  x: number;
  y: number;
}

/** Where blocks go when nobody says: along a row, left to right. */
const SPACING = 220;
/** A block's footprint on the board, with room around it (StepCard: 152 × 104). */
const FOOT_W = 172;
const FOOT_H = 124;
const ROW_Y = 120;
const MARGIN = 40;

export function usePlatformDraft(registry: Ref<Registry>) {
  /**
   * A pipeline unless somebody asks for storage: the simpler thing, and the
   * right default for somebody who has not decided.
   */
  const pipeline = ref<Pipeline>(blank());
  const selected = ref<string | null>(null);
  const problem = ref("");
  /** Sign-in's place on the board. It is a block on the board, not a module. */
  const signInAt = ref<Point>({ x: MARGIN, y: MARGIN });

  const kind = computed<Kind>(() => exportKind(pipeline.value));
  const stored = computed(() => kind.value === "workspace");
  const links = computed<Link[]>(() => pipeline.value.links ?? []);

  const steps = computed<Step[]>(() =>
    pipeline.value.nodes.map((node) => ({ node, manifest: registry.value.modules[node.module] })),
  );

  /** What keeps the design from exporting, in words. Export waits until it is empty. */
  const missing = computed(() => notReady(pipeline.value, registry.value));

  const moduleOf = (id: string) => registry.value.modules[pipeline.value.nodes.find((n) => n.id === id)?.module ?? ""];

  function fits(link: Link): boolean {
    return linkFits(pipeline.value, registry.value, link);
  }

  /** Adapters that would make a link that does not fit work. */
  function adaptersFor(from: string, to: string): Manifest[] {
    return adaptersBetween(registry.value, moduleOf(from), moduleOf(to));
  }

  /** One of each module per platform: nothing is scoped to a step. */
  function onBoard(m: Manifest): boolean {
    return pipeline.value.nodes.some((n) => n.module === m.id);
  }

  function nextId(moduleId: string): string {
    const base = moduleId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12) || "step";
    let n = 1;
    while (pipeline.value.nodes.some((node) => node.id === `${base}${n}`)) n++;
    return `${base}${n}`;
  }

  function nextFree(): Point {
    const right = Math.max(MARGIN - SPACING, ...pipeline.value.nodes.map((n) => n.position?.x ?? 0));
    return { x: right + SPACING, y: ROW_Y };
  }

  /**
   * Puts a module on the board where it was dropped, and leaves it there.
   * Returns the new node's id.
   */
  function insert(m: Manifest, at: Point = nextFree()): string | undefined {
    if (onBoard(m)) return undefined;
    const node: Node = {
      id: nextId(m.id),
      module: m.id,
      label: m.name,
      config: configWithDefaults(m, { id: "", module: m.id, label: "" }, kind.value),
      position: { x: Math.max(0, Math.round(at.x)), y: Math.max(0, Math.round(at.y)) },
    };
    pipeline.value.nodes.push(node);
    selected.value = node.id;
    problem.value = "";
    return node.id;
  }

  function moveTo(id: string, to: Point) {
    const node = pipeline.value.nodes.find((n) => n.id === id);
    if (node) node.position = { x: Math.max(0, Math.round(to.x)), y: Math.max(0, Math.round(to.y)) };
  }

  function remove(id: string) {
    pipeline.value.nodes = pipeline.value.nodes.filter((n) => n.id !== id);
    pipeline.value.links = links.value.filter((l) => l.from !== id && l.to !== id);
    if (selected.value === id) selected.value = null;
    problem.value = "";
  }

  /**
   * Draws a connection from one block's output to another's input. An input
   * may take several: in a database platform Annotate can have documents from
   * both an import and Get full text. A pipeline runs as one line, so export
   * asks it for one. Links that do not fit are drawn too; the board says what
   * would fix them.
   */
  function connect(from: string, to: string) {
    if (from === to || links.value.some((l) => l.from === from && l.to === to)) return;
    pipeline.value.links = [...links.value, { from, to }];
    problem.value = "";
  }

  function disconnect(link: Link) {
    pipeline.value.links = links.value.filter((l) => !(l.from === link.from && l.to === link.to));
  }

  /** The first free spot at or below a point, so a new block covers nothing. */
  function clearOf(at: Point): Point {
    const spot = { ...at };
    const hits = () =>
      pipeline.value.nodes.some(
        (n) => n.position && Math.abs(n.position.x - spot.x) < FOOT_W && Math.abs(n.position.y - spot.y) < FOOT_H,
      );
    while (hits()) spot.y += FOOT_H;
    return spot;
  }

  /**
   * Puts an adapter into a link: from → adapter → to. It goes halfway between
   * the two blocks, moved down until it covers none, or is reused when it is
   * already on the board.
   */
  function insertBetween(link: Link, adapter: Manifest) {
    const a = pipeline.value.nodes.find((n) => n.id === link.from)?.position ?? nextFree();
    const b = pipeline.value.nodes.find((n) => n.id === link.to)?.position ?? nextFree();
    const existing = pipeline.value.nodes.find((n) => n.module === adapter.id)?.id;
    const id = existing ?? insert(adapter, clearOf({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
    if (!id) return;
    disconnect(link);
    connect(link.from, id);
    connect(id, link.to);
  }

  /**
   * Turning the database on and off. The blocks and links stay; a block that
   * only works in the other kind is listed when exporting.
   */
  function toggleStorage() {
    pipeline.value = { ...pipeline.value, kind: stored.value ? "pipeline" : "workspace" };
    problem.value = "";
  }

  /**
   * Replaces the board with a design built elsewhere (the blueprint): these
   * modules where it put them, connected as it connected them (links name
   * modules), sign-in below them, kept or not.
   */
  function adopt(modules: Manifest[], login: boolean, chosenKind: Kind, moduleLinks: Link[], at: Map<string, Point>) {
    pipeline.value = { ...blank(), name: pipeline.value.name, kind: chosenKind, login: login || undefined };
    const ids = new Map<string, string>();
    for (const m of modules) {
      const p = at.get(m.id) ?? nextFree();
      const id = insert(m, { x: p.x + MARGIN, y: p.y + MARGIN });
      if (id) ids.set(m.id, id);
    }
    for (const l of moduleLinks) {
      const from = ids.get(l.from);
      const to = ids.get(l.to);
      if (from && to) connect(from, to);
    }
    const bottom = Math.max(0, ...pipeline.value.nodes.map((n) => (n.position?.y ?? 0) + FOOT_H));
    signInAt.value = { x: MARGIN, y: modules.length ? bottom + MARGIN : MARGIN };
    selected.value = null;
  }

  function startOver() {
    if (pipeline.value.nodes.length > 0 && !confirm("Start over? This clears what you have built.")) return;
    pipeline.value = blank();
    selected.value = null;
    problem.value = "";
  }

  return {
    pipeline,
    selected,
    problem,
    kind,
    stored,
    steps,
    links,
    signInAt,
    missing,
    fits,
    adaptersFor,
    onBoard,
    insert,
    moveTo,
    remove,
    connect,
    disconnect,
    insertBetween,
    adopt,
    toggleStorage,
    startOver,
  };
}
