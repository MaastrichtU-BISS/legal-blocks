<script setup lang="ts">
// One block on the canvas, where it was put, with the dots it connects by.
//
// The dot on the left is its input, the one on the right its output. On the
// board (editable) the card is dragged to move it, the dots connect it (click
// one then the other, or press on the output and let go on an input), and
// while a connection is being drawn the input dot says whether it would take
// what is coming: filled when it fits, a dashed ring when it would through an
// adapter, faded when not. In the blueprint (not editable) the dots only
// show, and a click picks the block; its mark says whether it is picked, can
// be picked next, or not.
//
// An adapter (a block that only converts) is drawn as a shorter, lighter
// connector piece.

import { computed, ref } from "vue";
import StepCard from "../StepCard.vue";
import { heightOf, isAdapter } from "../../composables/board/canvasGeometry";
import type { Point, Step } from "../../composables/usePlatformDraft";

export type InputState = "fits" | "via" | "off" | null;
export type Mark = "picked" | "next" | "off" | null;

const props = defineProps<{
  step: Step;
  at: Point;
  editable: boolean;
  selected: boolean;
  mark: Mark;
  badge?: string;
  hasInput: boolean;
  hasOutput: boolean;
  /** While connecting: what this block's input would make of it. */
  inputState: InputState;
  /** The adapter that would make it fit, for the "via" state. */
  via?: string;
  /** This block's output is where the connection being drawn starts. */
  connectingFrom: boolean;
}>();

const emit = defineEmits<{
  select: [];
  remove: [];
  move: [to: Point];
  /** pressed: by a pointer, which may drag to an input; otherwise a key. */
  startConnect: [pressed: boolean];
  endConnect: [];
}>();

const adapter = computed(() => isAdapter(props.step.manifest));
const height = computed(() => heightOf(props.step.manifest));

/** Past this many pixels a press is a drag, not a click. */
const THRESHOLD = 4;
const dragging = ref(false);

function onPointerDown(e: PointerEvent) {
  if (!props.editable || e.button !== 0 || (e.target as HTMLElement).closest(".port, .close")) return;
  const start = { x: e.clientX, y: e.clientY };
  const origin = { ...props.at };
  let moved = false;

  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - start.x;
    const dy = ev.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < THRESHOLD) return;
    moved = true;
    dragging.value = true;
    emit("move", { x: origin.x + dx, y: origin.y + dy });
  };
  const onUp = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    // A drag ends with a click on the card; swallow it so the drag does not
    // also select.
    if (moved) window.addEventListener("click", (ev) => ev.stopPropagation(), { capture: true, once: true });
    dragging.value = false;
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
}

const inputTitle = () =>
  props.inputState === "fits"
    ? "Connect here"
    : props.inputState === "via"
      ? `Does not fit directly: put ${props.via} in between`
      : props.inputState === "off"
        ? "Cannot take this"
        : `${props.step.node.label}'s input`;
</script>

<template>
  <div
    class="block"
    :class="[mark, { dragging, adapter, editable }]"
    :style="{ left: `${at.x}px`, top: `${at.y}px`, height: `${height}px` }"
    @pointerdown="onPointerDown"
  >
    <template v-if="hasInput">
      <button
        v-if="editable"
        type="button"
        class="port in"
        :class="inputState"
        :title="inputTitle()"
        :aria-label="`${step.node.label}: input. ${inputTitle()}`"
        :data-input-of="step.node.id"
        @click.stop="emit('endConnect')"
      />
      <span v-else class="port in" aria-hidden="true" />
    </template>
    <StepCard
      :step="step"
      :selected="selected || mark === 'picked'"
      :variant="adapter ? 'adapter' : undefined"
      :removable="editable"
      :disabled="mark === 'off'"
      :remove-title="step.node.id === 'sign-in' ? 'Remove sign-in' : 'Remove this block'"
      @select="emit('select')"
      @remove="emit('remove')"
    />
    <template v-if="hasOutput">
      <button
        v-if="editable"
        type="button"
        class="port out"
        :class="{ active: connectingFrom }"
        :title="connectingFrom ? 'Choose an input to connect to, or press Escape' : 'Connect from here'"
        :aria-label="`${step.node.label}: output. Connect from here`"
        @pointerdown.stop.prevent="$event.button === 0 && emit('startConnect', true)"
        @click.stop="$event.detail === 0 && emit('startConnect', false)"
      />
      <span v-else class="port out" aria-hidden="true" />
    </template>
    <span v-if="badge" class="badge">{{ badge }}</span>
    <span v-if="inputState === 'via'" class="via">via {{ via }}</span>
  </div>
</template>

<style scoped>
.block {
  position: absolute;
}

.block.editable {
  cursor: grab;
  touch-action: none;
}

.block.dragging {
  cursor: grabbing;
  z-index: 2;
}

/* The card fills the block, so the dots sit at the middle of its edges. */
.block :deep(.card) {
  height: 100%;
  min-height: 0;
}


.port {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  margin-top: -7px;
  padding: 0;
  border: 2px solid var(--field-edge);
  border-radius: var(--radius-full);
  background: var(--ground);
  z-index: 1;
}

button.port {
  cursor: crosshair;
}

/* A wider, invisible target around the small dot. */
button.port::after {
  content: "";
  position: absolute;
  inset: -9px;
  border-radius: var(--radius-full);
}

.port.in {
  left: -7px;
}

.port.out {
  right: -7px;
}

button.port:hover,
.port.out.active {
  border-color: var(--ink);
  background: var(--ink);
}

/* While connecting: what this input would make of it. Instant, like focus. */
.port.in.fits {
  border-color: var(--accent-interactive);
  background: var(--accent-interactive);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent-interactive) 30%, transparent);
}

.port.in.via {
  border-style: dashed;
  border-color: var(--accent-interactive);
}

.port.in.off {
  opacity: 0.35;
  cursor: not-allowed;
}

.port:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.badge {
  position: absolute;
  top: -0.6rem;
  left: -0.6rem;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.3rem;
  height: 1.3rem;
  padding: 0 0.3rem;
  border-radius: var(--radius-full);
  background: var(--accent-interactive);
  color: var(--on-accent);
  font-size: 0.75rem;
  font-family: var(--font-mono);
}

.via {
  position: absolute;
  left: 0;
  top: calc(100% + 4px);
  font-size: 11px;
  font-family: var(--font-mono);
  color: var(--accent-interactive);
  white-space: nowrap;
}
</style>
