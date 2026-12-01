// The platform being designed, and what it would take to export it.
//
// Separate from the screens because it is the part with opinions. Any block
// may go anywhere on the board; whether the result joins up is answered by
// `missing` and `joined`, and only export insists on it. None of that needs to
// know how anything looks.

import { computed, ref, type Ref } from "vue";
import type { Kind, Manifest, Node, Pipeline, Registry } from "@legal-blocks/manifest";
import { exportKind, joins, notReady } from "@legal-blocks/manifest";
import { configWithDefaults } from "@base/types";

const blank = (): Pipeline => ({ version: 1, name: "", kind: "pipeline", nodes: [] });

export interface Step {
  node: Node;
  manifest: Manifest | undefined;
}

export function usePlatformDraft(registry: Ref<Registry>) {
  /**
   * A pipeline unless somebody asks for storage.
   *
   * There is no screen asking which of two things you are building. The
   * difference is one capability — does this platform keep anything — so it is
   * offered the way every other capability is: a card you add. Not adding it
   * leaves a pipeline, the simpler thing, which is the right default for
   * somebody who has not decided.
   */
  const pipeline = ref<Pipeline>(blank());
  const selected = ref<string | null>(null);
  const problem = ref("");

  const kind = computed<Kind>(() => exportKind(pipeline.value));
  const stored = computed(() => kind.value === "workspace");

  const steps = computed<Step[]>(() =>
    pipeline.value.nodes.map((node) => ({ node, manifest: registry.value.modules[node.module] })),
  );

  /**
   * Why the design cannot be used as it stands: a tool whose input no other
   * tool provides, or one that needs sign-in where there is none. Export
   * waits until this is empty.
   */
  const missing = computed(() => notReady(pipeline.value, registry.value));

  /** Which steps read what the step before them produces, for the arrows. */
  const joined = computed(() => joins(pipeline.value, registry.value));

  /** One of each module per platform — nothing is scoped to a step. */
  function onBoard(m: Manifest): boolean {
    return pipeline.value.nodes.some((n) => n.module === m.id);
  }

  function nextId(moduleId: string): string {
    const base = moduleId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12) || "step";
    let n = 1;
    while (pipeline.value.nodes.some((node) => node.id === `${base}${n}`)) n++;
    return `${base}${n}`;
  }

  /**
   * Puts a module on the board at a position, anywhere. Whether the result
   * joins up is asked only at export (see `missing`): arranging first and
   * tidying after is easier than a board that refuses each move.
   */
  function insert(m: Manifest, at = pipeline.value.nodes.length) {
    if (onBoard(m)) return;
    const node: Node = {
      id: nextId(m.id),
      module: m.id,
      label: m.name,
      config: configWithDefaults(m, { id: "", module: m.id, label: "" }, kind.value),
    };
    pipeline.value.nodes.splice(Math.max(0, Math.min(at, pipeline.value.nodes.length)), 0, node);
    selected.value = node.id;
    problem.value = "";
  }

  function remove(index: number) {
    const [gone] = pipeline.value.nodes.splice(index, 1);
    if (gone && selected.value === gone.id) selected.value = null;
    problem.value = "";
  }

  /**
   * Moves a step so it ends up before the step now at `before` (or last, when
   * `before` is the length). Positions are counted before the step is lifted
   * out, which is how a drop target sees them.
   */
  function move(from: number, before: number) {
    const nodes = [...pipeline.value.nodes];
    const [moved] = nodes.splice(from, 1);
    if (!moved) return;
    nodes.splice(before > from ? before - 1 : before, 0, moved);
    pipeline.value.nodes = nodes;
    problem.value = "";
  }

  /**
   * Turning the database on and off. The board is the same line either way,
   * so the blocks stay; a block that only works in the other kind is listed
   * when exporting, like anything else that does not fit.
   */
  function toggleStorage() {
    pipeline.value = { ...pipeline.value, kind: stored.value ? "pipeline" : "workspace" };
    problem.value = "";
  }

  /**
   * Replaces the board with a design built elsewhere (the blueprint): these
   * modules in this order, sign-in or not, kept or not.
   */
  function adopt(modules: Manifest[], login: boolean, kind: Kind) {
    pipeline.value = { ...blank(), name: pipeline.value.name, kind, login: login || undefined };
    for (const m of modules) insert(m);
    selected.value = null;
  }

  function startOver() {
    if (
      pipeline.value.nodes.length > 0 &&
      !confirm("Start over? This clears what you have built.")
    ) {
      return;
    }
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
    missing,
    joined,
    onBoard,
    insert,
    remove,
    move,
    adopt,
    toggleStorage,
    startOver,
  };
}
