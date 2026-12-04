<script setup lang="ts">
// Everything that can go into a platform. Blocks are dragged onto the board;
// where they are dropped is where they go. Any block may be dragged at any
// time: whether the board joins up is checked when exporting.
//
// Sign-in is first because it is part of every platform that has it. It is not
// a registry module (no package, nothing to mount) but it is dragged the same
// way. Enter on a block adds it at the end, for whoever is not using a mouse,
// and so does a tap on a touch screen, where browsers do not drag.
//
// Adapters (blocks that only convert one kind of data into another) are
// listed apart and drawn like their pieces on the board, dashed.
//
// Each block is a brick in its own colour, studs on top for what it takes and
// below for what it makes, in the same places as on the board (blockLook.ts).

import { computed } from "vue";
import BlockStuds from "./BlockStuds.vue";
import ModuleIcon from "./ModuleIcon.vue";
import { inputType, outputType, useBlockLook } from "../composables/blockLook";
import { useBoardDrag } from "../composables/useBoardDrag";
import type { Manifest } from "@legal-blocks/manifest";

const props = defineProps<{
  modules: Manifest[];
  login: boolean;
  onBoard: (m: Manifest) => boolean;
}>();

const emit = defineEmits<{ add: [m: Manifest]; addLogin: [] }>();
const { start, end } = useBoardDrag();
const look = useBlockLook();

const groups = computed(() => [
  { title: "", list: props.modules.filter((m) => m.role !== "adapter") },
  {
    title: "Adapters",
    note: "Pieces that turn one kind of data into another. Put one between two blocks that do not connect directly.",
    list: props.modules.filter((m) => m.role === "adapter"),
  },
]);

/** A finger, not a mouse: no drag-and-drop there, so a tap adds. */
const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

function ports(m: Manifest): string {
  const reads = m.inputs?.find((p) => p.required)?.type;
  const makes = m.outputs?.[0]?.type;
  return [reads && `reads ${reads}`, makes && `makes ${makes}`].filter(Boolean).join(" · ");
}
</script>

<template>
  <section class="palette">
    <h2>Blocks</h2>
    <p class="muted small lead">Drag a block onto the board.</p>

    <div
      class="module"
      :class="{ placed: login }"
      :draggable="!login"
      :tabindex="login ? -1 : 0"
      role="button"
      :aria-disabled="login"
      :aria-label="login ? 'Sign-in, on the board' : 'Sign-in: drag onto the board, or press Enter to add'"
      :style="{ '--block': look.colourOf('sign-in') }"
      @dragstart="start({ from: 'sign-in' }, $event)"
      @dragend="end"
      @keydown.enter.prevent="!login && emit('addLogin')"
      @click="touch && !login && emit('addLogin')"
    >
      <div class="row">
        <span class="ico"><ModuleIcon name="user" /></span>
        <strong>Sign-in</strong>
        <span v-if="login" class="placed-note">On the board</span>
      </div>
      <p class="muted small">
        People create an account with their email and a password before they can use the
        platform. Whoever creates the first account owns it.
      </p>
    </div>

    <template v-for="g in groups" :key="g.title">
      <template v-if="g.list.length">
        <h2 v-if="g.title" class="group">{{ g.title }}</h2>
        <p v-if="g.note" class="muted small lead">{{ g.note }}</p>
        <div
          v-for="m in g.list"
          :key="m.id"
          class="module"
          :class="{ placed: onBoard(m), adapter: m.role === 'adapter' }"
          :draggable="!onBoard(m)"
          :tabindex="onBoard(m) ? -1 : 0"
          role="button"
          :aria-disabled="onBoard(m)"
          :aria-label="onBoard(m) ? `${m.name}, on the board` : `${m.name}: drag onto the board, or press Enter to add`"
          :style="{ '--block': look.colourOf(m.id) }"
          @dragstart="start({ from: 'palette', moduleId: m.id }, $event)"
          @dragend="end"
          @keydown.enter.prevent="!onBoard(m) && emit('add', m)"
          @click="touch && !onBoard(m) && emit('add', m)"
        >
          <BlockStuds side="top" kind="in" :at="look.studsOf(inputType(m))" />
          <BlockStuds side="bottom" kind="out" :at="look.studsOf(outputType(m))" />
          <div class="row">
            <span class="ico"><ModuleIcon :name="m.icon" /></span>
            <strong>{{ m.name }}</strong>
            <span v-if="m.storage" class="db-badge" title="Stores data in the database when persistent storage is on">
              <ModuleIcon name="database" :size="12" /> DB
            </span>
            <span v-if="onBoard(m)" class="placed-note">On the board</span>
          </div>
          <p v-if="ports(m)" class="ports">{{ ports(m) }}</p>
          <p class="muted small">{{ m.description }}</p>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.palette {
  padding: var(--space-md, 1rem);
  overflow: auto;
  background: var(--surface);
  border-right: 1px solid var(--rule);
  font-family: var(--font-body);
}

h2 {
  font-family: var(--font-body);
  font-size: 13px;
  color: var(--muted);
  margin: 0 0 var(--space-md, 0.8rem);
  font-weight: 600;
}


.module .row {
  gap: var(--space-sm, 0.5rem);
  align-items: center;
}

/* A brick to pick up, in its own colour; it lifts on hover, like a node. The
   gap below leaves room for the studs. */
.module {
  position: relative;
  cursor: grab;
  border-radius: var(--radius-sm, 8px);
  padding: var(--space-sm, 0.5rem);
  margin-bottom: var(--space-md, 1rem);
  border: 2px solid var(--block);
  background: var(--ground);
  transition: translate 120ms ease-out, border-color 120ms ease-out;
}

.module:hover:not(.placed) {
  translate: 0 -1px;
}

.module:active:not(.placed) {
  cursor: grabbing;
}

.module:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.module.placed {
  cursor: default;
  opacity: 0.55;
}

@media (prefers-reduced-motion: reduce) {
  .module:hover:not(.placed) {
    translate: none;
  }
}

.group {
  margin-top: var(--space-lg, 1.5rem);
}

/* As on the board: an adapter is a dashed, lighter piece. */
.module.adapter {
  border-style: dashed;
}

.placed-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}

.lead {
  margin: calc(-1 * var(--space-sm, 0.5rem)) 0 var(--space-md, 1rem);
  font-size: 12px;
}

.module .ports {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--muted);
}

.module p {
  margin: var(--space-xs, 0.2rem) 0 0;
  line-height: 1.45;
  font-size: 12px;
  color: var(--muted);
}

.ico {
  display: inline-flex;
  color: var(--block);
}

.db-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-family: var(--font-body);
  font-size: 12px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm, 8px);
  padding: 0 4px;
}

.small {
  font-size: 0.9em;
}

strong {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 14px;
  color: var(--ink);
}
</style>
