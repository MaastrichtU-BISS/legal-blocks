<script setup lang="ts">
// Build from blueprint: every connection the registry allows, as a graph.
//
// The person clicks a path through it: a module that needs nothing first,
// then each time one the last pick feeds (see blueprint.ts). Clicking the last
// pick again takes it back. Sign-in can be switched on at any time. OK puts
// the path on the board as the current design, with a database when a picked
// module only works with one.

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import type { Kind, Manifest, Registry } from "@legal-blocks/manifest";
import ModuleIcon from "./ModuleIcon.vue";
import { blueprintGraph, kindFor, nextChoices, SIGN_IN, type BlueprintNode } from "../composables/blueprint";

const props = defineProps<{ registry: Registry }>();
const emit = defineEmits<{ close: []; choose: [modules: Manifest[], login: boolean, kind: Kind] }>();

const graph = computed(() => blueprintGraph(props.registry));
const path = ref<string[]>([]);
const login = ref(false);
const choices = computed(() => nextChoices(graph.value, path.value));
const picked = computed(() => path.value.map((id) => props.registry.modules[id]!));
const kind = computed(() => kindFor(picked.value));

const NODE_W = 156;
const NODE_H = 56;
const COL_GAP = 56;
const ROW_GAP = 18;
const PAD = 12;

const at = (n: BlueprintNode) => ({ x: PAD + n.rank * (NODE_W + COL_GAP), y: PAD + n.row * (NODE_H + ROW_GAP) });
const byId = computed(() => new Map(graph.value.nodes.map((n) => [n.id, n])));
const size = computed(() => ({
  width: PAD * 2 + (Math.max(...graph.value.nodes.map((n) => n.rank)) + 1) * (NODE_W + COL_GAP) - COL_GAP,
  height: PAD * 2 + (Math.max(...graph.value.nodes.map((n) => n.row)) + 1) * (NODE_H + ROW_GAP) - ROW_GAP,
}));

/** A curve from the right edge of one node to the left edge of the next. */
function curve(from: string, to: string): string {
  const a = at(byId.value.get(from)!);
  const b = at(byId.value.get(to)!);
  const x1 = a.x + NODE_W;
  const y1 = a.y + NODE_H / 2;
  const x2 = b.x;
  const y2 = b.y + NODE_H / 2;
  const bend = (x2 - x1) / 2;
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
}

type State = "picked" | "next" | "off";

function stateOf(n: BlueprintNode): State {
  if (n.id === SIGN_IN) return login.value ? "picked" : "next";
  if (path.value.includes(n.id)) return "picked";
  return choices.value.has(n.id) ? "next" : "off";
}

function edgeClass(from: string, to: string): string {
  const i = path.value.indexOf(from);
  if (i >= 0 && path.value[i + 1] === to) return "on-path";
  if (from === path.value.at(-1) && choices.value.has(to)) return "offered";
  if (!path.value.length) return "";
  return "faint";
}

function click(n: BlueprintNode) {
  if (n.id === SIGN_IN) {
    login.value = !login.value;
  } else if (path.value.at(-1) === n.id) {
    path.value = path.value.slice(0, -1);
  } else if (choices.value.has(n.id)) {
    path.value = [...path.value, n.id];
  }
}

function label(n: BlueprintNode): string {
  const s = stateOf(n);
  if (n.id === SIGN_IN) return `Sign-in, ${login.value ? "on: click to remove" : "off: click to add"}`;
  if (s === "picked") {
    const i = path.value.indexOf(n.id) + 1;
    return `${n.name}, step ${i}${path.value.at(-1) === n.id ? ": click to take it back" : ""}`;
  }
  return s === "next" ? `${n.name}: add as step ${path.value.length + 1}` : `${n.name}: cannot follow the last step`;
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
  dialog.value?.querySelector<HTMLButtonElement>(".node.next")?.focus();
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
        <div class="graph" :style="{ width: `${size.width}px`, height: `${size.height}px` }">
          <svg class="edges" :width="size.width" :height="size.height" aria-hidden="true">
            <defs>
              <marker
                v-for="m in ['', 'faint', 'offered', 'on-path']"
                :id="`bp-arrow-${m || 'plain'}`"
                :key="m"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M0 1 L7 4 L0 7 z" class="head" :class="m" />
              </marker>
            </defs>
            <path
              v-for="e in graph.edges"
              :key="`${e.from}-${e.to}`"
              :d="curve(e.from, e.to)"
              class="edge"
              :class="edgeClass(e.from, e.to)"
              :marker-end="`url(#bp-arrow-${edgeClass(e.from, e.to) || 'plain'})`"
            >
              <title>{{ e.type }}</title>
            </path>
          </svg>

          <button
            v-for="n in graph.nodes"
            :key="n.id"
            type="button"
            class="node"
            :class="stateOf(n)"
            :style="{ left: `${at(n).x}px`, top: `${at(n).y}px`, width: `${NODE_W}px`, height: `${NODE_H}px` }"
            :disabled="stateOf(n) === 'off'"
            :aria-pressed="stateOf(n) === 'picked'"
            :aria-label="label(n)"
            :title="label(n)"
            @click="click(n)"
          >
            <span v-if="stateOf(n) === 'picked'" class="badge">{{ n.id === SIGN_IN ? "✓" : path.indexOf(n.id) + 1 }}</span>
            <span class="ico"><ModuleIcon :name="n.icon" :size="18" /></span>
            <span class="name">{{ n.name }}</span>
          </button>
        </div>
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
  position: relative;
  margin: 0 auto;
}

.edges {
  position: absolute;
  inset: 0;
}

.edge {
  fill: none;
  stroke: var(--field-edge);
  stroke-width: 1.5;
}

.edge.faint {
  stroke: var(--rule);
}

.edge.offered {
  stroke: var(--accent-interactive);
  stroke-dasharray: 5 4;
}

.edge.on-path {
  stroke: var(--accent-live);
  stroke-width: 2.5;
}

.head {
  fill: var(--field-edge);
}

.head.faint {
  fill: var(--rule);
}

.head.offered {
  fill: var(--accent-interactive);
}

.head.on-path {
  fill: var(--accent-live);
}

.node {
  position: absolute;
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: 0 var(--space-md);
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-weight: 600;
  font-size: 0.85rem;
  text-align: left;
  cursor: pointer;
  box-shadow: 0 1px 2px var(--shadow-soft);
  transition: translate 120ms ease-out, border-color 120ms ease-out;
}

.node.next {
  border-color: var(--accent-interactive);
}

.node.next:hover {
  translate: 0 -1px;
}

/* DESIGN.md: the chosen node takes a coral border and ring, never a fill. */
.node.picked {
  border-color: var(--accent-live);
  box-shadow: 0 0 0 1px var(--accent-live);
  background: var(--ground);
}

.node.off {
  background: var(--disabled-fill);
  color: var(--disabled-ink);
  cursor: not-allowed;
  box-shadow: none;
}

.node:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.ico {
  display: inline-flex;
  color: var(--accent-interactive);
}

.node.off .ico {
  color: inherit;
}

.name {
  line-height: 1.2;
}

.badge {
  position: absolute;
  top: -0.6rem;
  left: -0.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.3rem;
  height: 1.3rem;
  border-radius: var(--radius-full);
  background: var(--accent-live-fill);
  color: var(--on-accent);
  font-size: 0.75rem;
  font-family: var(--font-mono);
}

.summary {
  margin: 0;
  font-size: 0.9rem;
}

.actions {
  display: flex;
  gap: var(--space-sm);
}

@media (prefers-reduced-motion: reduce) {
  .node.next:hover {
    translate: none;
  }
}
</style>
