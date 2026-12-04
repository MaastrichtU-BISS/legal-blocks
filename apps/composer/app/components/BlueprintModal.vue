<script setup lang="ts">
// Build from blueprint: every connection the registry allows, drawn with the
// same blocks and arrows as the board (CanvasView), laid out in columns so
// every arrow can be followed (layoutBlueprint).
//
// Nothing here can be moved, connected or removed. The person clicks a path
// through it: a block that needs nothing first, then each time one the last
// pick feeds (see blueprint.ts). Clicking the last pick again takes it back.
// Sign-in can be switched on at any time. OK puts the path on the board as the
// current design, with a database when a picked block only works with one.

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import type { Kind, Link, Manifest, Registry } from "@legal-blocks/manifest";
import CanvasView, { type CanvasItem } from "./CanvasView.vue";
import type { Mark } from "./CanvasBlock.vue";
import { CARD_W, heightOf } from "../composables/canvasGeometry";
import { blueprintGraph, kindFor, layoutBlueprint, nextChoices, SIGN_IN } from "../composables/blueprint";

const props = defineProps<{ registry: Registry }>();
const emit = defineEmits<{ close: []; choose: [modules: Manifest[], login: boolean, kind: Kind] }>();

const graph = computed(() => blueprintGraph(props.registry));
const path = ref<string[]>([]);
const login = ref(false);
const choices = computed(() => nextChoices(graph.value, path.value));
const picked = computed(() => path.value.map((id) => props.registry.modules[id]!));
const kind = computed(() => kindFor(picked.value));

const layout = computed(() => layoutBlueprint(graph.value, (n) => heightOf(n.manifest)));
const spots = computed(() => layout.value.spots);
const lanesOf = (l: Link) => layout.value.lanes.get(`${l.from}>${l.to}`);

const items = computed<CanvasItem[]>(() =>
  graph.value.nodes.map((n) => ({
    step: {
      node: { id: n.id, module: n.id, label: n.name },
      manifest: n.manifest ?? ({ id: SIGN_IN, name: n.name, icon: n.icon } as Manifest),
    },
    at: spots.value.get(n.id)!,
  })),
);
const links = computed<Link[]>(() => graph.value.edges.map((e) => ({ from: e.from, to: e.to })));

const size = computed(() => ({
  width: Math.max(...items.value.map((i) => i.at.x + CARD_W)) + 24,
  height: Math.max(...items.value.map((i) => i.at.y + heightOf(i.step.manifest))) + 24,
}));

function markOf(id: string): Mark {
  if (id === SIGN_IN) return login.value ? "picked" : "next";
  if (path.value.includes(id)) return "picked";
  return choices.value.has(id) ? "next" : "off";
}

function badgeOf(id: string): string | undefined {
  if (id === SIGN_IN) return login.value ? "✓" : undefined;
  const i = path.value.indexOf(id);
  return i >= 0 ? String(i + 1) : undefined;
}

function linkClass(l: Link): string {
  const i = path.value.indexOf(l.from);
  if (i >= 0 && path.value[i + 1] === l.to) return "on-path";
  if (l.from === path.value.at(-1) && choices.value.has(l.to)) return "offered";
  return path.value.length ? "faint" : "plain";
}

function pick(id: string) {
  if (id === SIGN_IN) login.value = !login.value;
  else if (path.value.at(-1) === id) path.value = path.value.slice(0, -1);
  else if (choices.value.has(id)) path.value = [...path.value, id];
}

function startAgain() {
  path.value = [];
  login.value = false;
}

function ok() {
  emit("choose", picked.value, login.value, kind.value);
}

const dialog = ref<HTMLElement | null>(null);
function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") emit("close");
}
onMounted(async () => {
  window.addEventListener("keydown", onKey);
  await nextTick();
  dialog.value?.querySelector<HTMLButtonElement>(".block.next .pick")?.focus();
});
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>
<template>
  <div class="overlay" @click.self="emit('close')">
    <section ref="dialog" class="dialog lb-ui" role="dialog" aria-modal="true" aria-labelledby="blueprint-title">
      <header>
        <div>
          <h2 id="blueprint-title">Build from blueprint</h2>
          <p class="muted">
            Every connection blocks can make. Click a starting block, then each next one it feeds; click the
            last one again to take it back.
          </p>
        </div>
        <button class="close" aria-label="Close" @click="emit('close')">×</button>
      </header>

      <div class="canvas">
        <CanvasView
          class="graph"
          :items="items"
          :links="links"
          :link-class="linkClass"
          :mark-of="markOf"
          :badge-of="badgeOf"
          :lanes-of="lanesOf"
          :width="size.width"
          :height="size.height"
          @pick="pick"
        />
      </div>

      <footer>
        <p class="summary">
          <template v-if="picked.length || login">
            <span v-if="login">Sign-in · </span>{{ picked.map((m) => m.name).join(" → ") || "no blocks yet" }}
            <span class="muted"> · {{ kind === "workspace" ? "with database" : "without database" }}</span>
          </template>
          <span v-else class="muted">Nothing picked yet.</span>
        </p>
        <div class="actions">
          <button :disabled="!picked.length && !login" @click="startAgain">Start again</button>
          <button @click="emit('close')">Cancel</button>
          <button class="primary" :disabled="!picked.length" @click="ok">OK</button>
        </div>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-md);
  background: rgb(15 17 21 / 0.55);
}

.dialog {
  display: flex;
  flex-direction: column;
  width: min(72rem, 100%);
  max-height: 100%;
  border: 1px solid var(--rule);
  border-radius: var(--radius-lg);
  background: var(--ground);
  color: var(--ink);
  font-family: var(--font-body);
  box-shadow: 0 2px 4px var(--shadow-soft);
}

header,
footer {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg);
}

header {
  border-bottom: 1px solid var(--rule);
}

footer {
  align-items: center;
  flex-wrap: wrap;
  border-top: 1px solid var(--rule);
}

h2 {
  margin: 0 0 var(--space-xs);
  font-family: var(--font-display);
  font-size: 1.5rem;
}

header p {
  margin: 0;
  max-width: 48rem;
  font-size: 0.9rem;
}

.muted {
  color: var(--muted);
}

.close {
  border: 0;
  background: transparent;
  font-size: 1.4rem;
  line-height: 1;
  color: var(--muted);
  cursor: pointer;
}

.canvas {
  overflow: auto;
  padding: var(--space-md) var(--space-lg);
}

.graph {
  margin: 0 auto;
}

.summary {
  margin: 0;
  font-size: 0.9rem;
}

.actions {
  display: flex;
  gap: var(--space-sm);
}
</style>
