<script setup lang="ts">
// Everything that can go into a platform. Blocks are dragged onto the board;
// where they are dropped is where they go. Any block may be dragged at any
// time: whether the board joins up is checked when exporting.
//
// Each block is drawn with the board's own card (StepCard, wide), studs on its
// sides as on the board, with its description under its name. Sign-in is first
// because it is part of every platform that has it. It is not a registry
// module (no package, nothing to mount) but it is dragged the same way. Enter
// on a block adds it at the end, for whoever is not using a mouse, and so does
// a tap on a touch screen, where browsers do not drag.
//
// Adapters (blocks that only convert one kind of data into another) are
// listed apart. Above the list, and not scrolling with it: Build from
// blueprint, the quickest way in, and a search over names, ids and descriptions.

import { computed, ref } from "vue";
import ModuleIcon from "./ModuleIcon.vue";
import PreviewButton from "./preview/PreviewButton.vue";
import PreviewLightbox from "./preview/PreviewLightbox.vue";
import StepCard from "./StepCard.vue";
import { matchesSearch } from "../composables/blockSearch";
import { useBoardDrag } from "../composables/board/useBoardDrag";
import type { Manifest } from "@legal-blocks/manifest";
import type { Step } from "../composables/usePlatformDraft";

const props = defineProps<{
  modules: Manifest[];
  login: boolean;
  onBoard: (m: Manifest) => boolean;
}>();

const emit = defineEmits<{ add: [m: Manifest]; addLogin: []; blueprint: [] }>();
const { start, end } = useBoardDrag();

const SIGN_IN_TEXT =
  "People create an account with their email and a password before they can use the platform. Whoever creates the first account owns it.";

const signIn: Step = {
  node: { id: "sign-in", module: "sign-in", label: "Sign-in" },
  manifest: { id: "sign-in", name: "Sign-in", icon: "user" } as Manifest,
};
const stepOf = (m: Manifest): Step => ({ node: { id: m.id, module: m.id, label: m.name }, manifest: m });

const query = ref("");
const shown = (m: Manifest) => matchesSearch(query.value, m.name, m.id, m.description);
const showSignIn = computed(() => matchesSearch(query.value, "Sign-in", SIGN_IN_TEXT));

const groups = computed(() => [
  { title: "", list: props.modules.filter((m) => m.role !== "adapter" && shown(m)) },
  {
    title: "Adapters",
    note: "Pieces that turn one kind of data into another. Put one between two blocks that do not connect directly.",
    list: props.modules.filter((m) => m.role === "adapter" && shown(m)),
  },
]);
const nothingFound = computed(() => !showSignIn.value && groups.value.every((g) => !g.list.length));

const lightbox = ref<InstanceType<typeof PreviewLightbox>>();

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
    <div class="top">
      <button type="button" class="blueprint" @click="emit('blueprint')">
        <ModuleIcon name="blueprint" :size="20" />
        <span>
          <strong>Build from blueprint</strong>
          <span class="sub">Pick from every connection blocks can make</span>
        </span>
      </button>
      <label class="search">
        <span class="visually-hidden">Search blocks</span>
        <ModuleIcon name="search" :size="16" />
        <input v-model="query" type="search" placeholder="Search blocks and adapters…" />
      </label>
    </div>

    <div class="list">
      <h2>Blocks</h2>
      <p class="muted small lead">Drag a block onto the board.</p>

      <p v-if="nothingFound" class="none">No block or adapter matches “{{ query }}”.</p>

      <div
        v-if="showSignIn"
        class="module"
        :class="{ placed: login }"
        :draggable="!login"
        :tabindex="login ? -1 : 0"
        role="button"
        :aria-disabled="login"
        :aria-label="login ? 'Sign-in, on the board' : 'Sign-in: drag onto the board, or press Enter to add'"
        @dragstart="start({ from: 'sign-in' }, $event)"
        @dragend="end"
        @keydown.enter.prevent="!login && emit('addLogin')"
        @click="touch && !login && emit('addLogin')"
      >
        <StepCard :step="signIn" :selected="false" :removable="false" wide>
          <span v-if="login" class="placed-note">On the board</span>
          <span class="about">{{ SIGN_IN_TEXT }}</span>
          <PreviewButton id="sign-in" name="Sign-in" @open="lightbox?.show('sign-in', 'Sign-in')" />
        </StepCard>
      </div>

      <template v-for="g in groups" :key="g.title">
        <template v-if="g.list.length">
          <h2 v-if="g.title" class="group">{{ g.title }}</h2>
          <p v-if="g.note" class="muted small lead">{{ g.note }}</p>
          <div
            v-for="m in g.list"
            :key="m.id"
            class="module"
            :class="{ placed: onBoard(m) }"
            :draggable="!onBoard(m)"
            :tabindex="onBoard(m) ? -1 : 0"
            role="button"
            :aria-disabled="onBoard(m)"
            :aria-label="onBoard(m) ? `${m.name}, on the board` : `${m.name}: drag onto the board, or press Enter to add`"
            @dragstart="start({ from: 'palette', moduleId: m.id }, $event)"
            @dragend="end"
            @keydown.enter.prevent="!onBoard(m) && emit('add', m)"
            @click="touch && !onBoard(m) && emit('add', m)"
          >
            <StepCard
              :step="stepOf(m)"
              :selected="false"
              :removable="false"
              :variant="m.role === 'adapter' ? 'adapter' : undefined"
              wide
            >
              <span v-if="m.storage || onBoard(m)" class="tags">
                <span v-if="m.storage" class="db-badge" title="Keeps its work in the platform's database">
                  <ModuleIcon name="database" :size="12" /> DB
                </span>
                <span v-if="onBoard(m)" class="placed-note">On the board</span>
              </span>
              <span v-if="ports(m)" class="ports">{{ ports(m) }}</span>
              <span class="about">{{ m.description }}</span>
              <PreviewButton :id="m.id" :name="m.name" @open="lightbox?.show(m.id, m.name)" />
            </StepCard>
          </div>
        </template>
      </template>
    </div>

    <PreviewLightbox ref="lightbox" />
  </section>
</template>

<style scoped>
.palette {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--surface);
  border-right: 1px solid var(--rule);
  font-family: var(--font-body);
}

/* Stays put while the list under it scrolls. */
.top {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding: var(--space-md);
  border-bottom: 1px solid var(--rule);
}

/* The way in: outlined, so that Export stays the one filled button. */
.lb-ui .blueprint {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--accent-interactive);
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--accent-interactive) 8%, var(--ground));
  color: var(--accent-interactive);
  text-align: left;
  box-shadow: 0 1px 2px var(--shadow-soft);
}

.lb-ui .blueprint:hover:not(:disabled) {
  border-color: var(--accent-interactive);
  background: color-mix(in srgb, var(--accent-interactive) 16%, var(--ground));
  color: var(--accent-interactive);
}

.blueprint strong {
  display: block;
  font-size: 14px;
  font-weight: 600;
}

.blueprint .sub {
  display: block;
  font-size: 12px;
  font-weight: 400;
  color: var(--ink);
}

.search {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  padding: 0 0.6rem;
  border: 1px solid var(--field-edge);
  border-radius: var(--radius-sm);
  background: var(--ground);
  color: var(--muted);
}

.search:focus-within {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.search input {
  flex: 1;
  min-width: 0;
  padding: 0.45rem 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  outline: none;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  /* Room on the sides for the studs. */
  padding: var(--space-md) calc(var(--space-md) + 4px);
}

h2 {
  font-family: var(--font-body);
  font-size: 13px;
  color: var(--muted);
  margin: 0 0 var(--space-md);
  font-weight: 600;
}

.group {
  margin-top: var(--space-lg);
}

.lead {
  margin: calc(-1 * var(--space-sm)) 0 var(--space-md);
  font-size: 12px;
}

.none {
  margin: 0 0 var(--space-md);
  font-size: 13px;
  color: var(--muted);
}

/* The row around the card: what is dragged and focused. */
.module {
  margin-bottom: var(--space-sm);
  border-radius: var(--radius-sm);
  cursor: grab;
}

.module:active:not(.placed) {
  cursor: grabbing;
}

.module:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 4px;
}

.module.placed {
  cursor: default;
  opacity: 0.55;
}

.module.placed :deep(.card:hover) {
  translate: none;
}

.tags {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  margin-top: 2px;
}

.db-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  padding: 0 4px;
}

.placed-note {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
}

.ports {
  margin-top: 4px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 400;
  color: var(--muted);
}

.about {
  margin-top: 4px;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.45;
  color: var(--muted);
}
</style>
