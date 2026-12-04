<script setup lang="ts">
// Build from blueprint: every connection the registry allows, drawn with the
// same blocks and arrows as the board (CanvasView), laid out in columns so
// every arrow can be followed (layoutBlueprint).
//
// Nothing here can be moved or removed. The person picks blocks: a block that
// needs nothing, then anything a pick feeds, so picks can branch (see
// blueprint.ts). A pick comes in connected from every pick that feeds it; an
// arrow is clicked to drop it, or a teal one to add it. Clicking a pick takes
// it back, with whatever only it fed. Sign-in can be switched on at any time. OK puts the picks on the board
// as the current design, laid out the same way, with a database when a pick
// only works with one or the picks are not one line.

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import type { Kind, Link, Manifest, Registry } from "@legal-blocks/manifest";
import CanvasView, { type CanvasItem } from "./CanvasView.vue";
import type { Mark } from "./CanvasBlock.vue";
import { CARD_W, heightOf } from "../composables/canvasGeometry";
import {
  blueprintGraph,
  kindFor,
  layoutBlueprint,
  nextChoices,
  NO_PICKS,
  pickBlock,
  pickedGraph,
  SIGN_IN,
  toggleLink,
  unpickBlock,
  type Picks,
  type Spot,
} from "../composables/blueprint";

const props = defineProps<{ registry: Registry }>();
const emit = defineEmits<{
  close: [];
  choose: [modules: Manifest[], login: boolean, kind: Kind, links: Link[], at: Map<string, Spot>];
}>();

const graph = computed(() => blueprintGraph(props.registry));
const picks = ref<Picks>(NO_PICKS);
const path = computed(() => picks.value.blocks);
const kept = computed(() => picks.value.links);
const login = ref(false);
const choices = computed(() => nextChoices(graph.value, path.value));
const picked = computed(() => path.value.map((id) => props.registry.modules[id]!));
const kind = computed(() => kindFor(picked.value, kept.value));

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
  if (kept.value.some((k) => k.from === l.from && k.to === l.to)) return "on-path";
  if (canKeep(l)) return "offered";
  return path.value.length ? "faint" : "plain";
}

/** An arrow from a pick to a block that is picked or can be. */
const canKeep = (l: Link) => path.value.includes(l.from) && (choices.value.has(l.to) || path.value.includes(l.to));
const clickable = (l: Link) => kept.value.some((k) => k.from === l.from && k.to === l.to) || canKeep(l);

function pick(id: string) {
  if (id === SIGN_IN) login.value = !login.value;
  else if (path.value.includes(id)) picks.value = unpickBlock(graph.value, picks.value, id);
  else picks.value = pickBlock(graph.value, picks.value, id);
}

function toggle(l: Link) {
  picks.value = toggleLink(graph.value, picks.value, l);
}

function startAgain() {
  picks.value = NO_PICKS;
  login.value = false;
}

function ok() {
  const own = pickedGraph(graph.value, picks.value);
  const at = layoutBlueprint(own, (n) => heightOf(n.manifest)).spots;
  emit("choose", picked.value, login.value, kind.value, kept.value, at);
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
            Every connection blocks can make. Click a starting block, then any block your picks feed: it connects
            to every pick that feeds it. Click an arrow to drop it, or a teal one to add it. Click a pick again to
            take it back.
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
          :link-clickable="clickable"
          :width="size.width"
          :height="size.height"
          @pick="pick"
          @select-link="toggle"
        />
      </div>

      <footer>
        <p class="summary">
          <template v-if="picked.length || login">
            <span v-if="login">Sign-in · </span>{{ picked.map((m) => m.name).join(", ") || "no blocks yet" }}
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
