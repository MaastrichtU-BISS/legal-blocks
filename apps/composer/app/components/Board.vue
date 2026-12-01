<script setup lang="ts">
// The middle of the composer, where blocks are dropped.
//
// In a pipeline, where a block lands is where it goes in the line: the nearest
// block decides, before it when dropped on its left, after it on its right
// (see dropPosition). A coral bar shows the place while dragging. In a
// workspace there is no order, so a drop anywhere puts the tool on the ring.
// Nothing is refused here; export says what does not join up.

import { computed, ref } from "vue";
import PipelineFlow from "./PipelineFlow.vue";
import WorkspaceRing from "./WorkspaceRing.vue";
import { insertionIndex, markerAt, type Box } from "../composables/dropPosition";
import { useBoardDrag } from "../composables/useBoardDrag";
import type { Step } from "../composables/usePlatformDraft";

const props = defineProps<{
  steps: Step[];
  joined: boolean[];
  selected: string | null;
  stored: boolean;
  login: boolean;
}>();

const emit = defineEmits<{
  insert: [moduleId: string, at: number];
  move: [from: number, before: number];
  addLogin: [];
  removeLogin: [];
  select: [id: string];
  remove: [i: number];
}>();

const { dragged, end } = useBoardDrag();
const board = ref<HTMLElement | null>(null);
const target = ref<number | null>(null);
const over = ref(false);

/** The step cards where they are now, relative to the board. */
function boxes(): Box[] {
  const root = board.value;
  if (!root) return [];
  const origin = root.getBoundingClientRect();
  return [...root.querySelectorAll<HTMLElement>("[data-step-index]")]
    .sort((a, b) => Number(a.dataset.stepIndex) - Number(b.dataset.stepIndex))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
    });
}

function onDragOver(e: DragEvent) {
  if (!dragged.value) return;
  e.preventDefault();
  over.value = true;
  if (props.stored || dragged.value.from === "sign-in") {
    target.value = null;
    return;
  }
  const origin = board.value!.getBoundingClientRect();
  target.value = insertionIndex(e.clientX - origin.left, e.clientY - origin.top, boxes());
}

function onDragLeave(e: DragEvent) {
  if (!board.value?.contains(e.relatedTarget as Node | null)) {
    over.value = false;
    target.value = null;
  }
}

function onDrop(e: DragEvent) {
  const what = dragged.value;
  if (!what) return;
  e.preventDefault();
  const at = props.stored ? props.steps.length : (target.value ?? props.steps.length);
  if (what.from === "sign-in") emit("addLogin");
  else if (what.from === "palette") emit("insert", what.moduleId, at);
  else if (!props.stored) emit("move", what.index, at);
  over.value = false;
  target.value = null;
  end();
}

const marker = computed(() => (target.value === null ? null : markerAt(target.value, boxes())));
</script>

<template>
  <section
    ref="board"
    class="board"
    :class="{ over: over && dragged }"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div v-if="steps.length === 0 && !login" class="empty-state">
      <h3>{{ stored ? "Empty application" : "No steps yet" }}</h3>
      <p>
        <template v-if="stored">
          Drag the tools this application should have here from the left. They do not connect
          to each other: everything reaches the same database.
        </template>
        <template v-else>
          Drag blocks here from the left. Drop one to the left of another to feed it, to the
          right to read from it. An arrow means the two join up.
        </template>
      </p>
      <p class="muted small">Tip: select a block in the list and press <kbd>Enter</kbd> to add it at the end.</p>
    </div>

    <WorkspaceRing
      v-else-if="stored"
      :steps="steps"
      :selected="selected"
      :login="login"
      @select="emit('select', $event)"
      @remove="emit('remove', $event)"
      @remove-login="emit('removeLogin')"
    />

    <PipelineFlow
      v-else
      :steps="steps"
      :joined="joined"
      :selected="selected"
      :login="login"
      @select="emit('select', $event)"
      @remove="emit('remove', $event)"
      @remove-login="emit('removeLogin')"
    />

    <span
      v-if="marker && dragged"
      class="marker"
      aria-hidden="true"
      :style="{ left: `${marker.left}px`, top: `${marker.top}px`, height: `${marker.height}px` }"
    />
  </section>
</template>

<style scoped>
.board {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: var(--space-md, 1rem);
  overflow: auto;
  outline: 2px dashed transparent;
  outline-offset: -8px;
  border-radius: var(--radius-lg);
}

/* Instant, like focus: a drop target either is one or is not. */
.board.over {
  outline-color: var(--accent-interactive);
}

/* DESIGN.md: centred headline, guidance, a shortcut hint. */
.empty-state {
  max-width: 28rem;
  margin: 0 auto;
  text-align: center;
  line-height: 1.5;
}

.empty-state h3 {
  font-family: var(--font-display);
  font-size: 1.25rem;
  margin: 0 0 var(--space-sm);
}

.empty-state p {
  margin: 0 0 var(--space-sm);
  color: var(--muted);
}

.small {
  font-size: 0.85rem;
}

.marker {
  position: absolute;
  width: 2px;
  background: var(--accent-live);
  border-radius: 1px;
  pointer-events: none;
}
</style>
