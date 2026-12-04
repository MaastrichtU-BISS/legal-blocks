<script setup lang="ts">
// One block on the canvas, where it was put, with the dots it connects by.
//
// The dot on the left is its input, the one on the right its output. While a
// connection is being drawn, the input dot says whether it would take what is
// coming: teal when it fits, a dashed coral ring when it would through an
// adapter, faded when not. The card itself is dragged to move it; a press
// without a drag still selects it.

import { ref } from "vue";
import StepCard from "./StepCard.vue";
import type { Point, Step } from "../composables/usePlatformDraft";

export type InputState = "fits" | "via" | "off" | null;

const props = defineProps<{
  step: Step;
  at: Point;
  selected: boolean;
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
  startConnect: [];
  endConnect: [];
}>();

/** Past this many pixels a press is a drag, not a click. */
const THRESHOLD = 4;
const dragging = ref(false);

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0 || (e.target as HTMLElement).closest(".port, .close")) return;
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
    :class="{ dragging, adapter: step.manifest?.role === 'adapter' }"
    :style="{ left: `${at.x}px`, top: `${at.y}px` }"
    @pointerdown="onPointerDown"
  >
    <button
      v-if="hasInput"
      type="button"
      class="port in"
      :class="inputState"
      :title="inputTitle()"
      :aria-label="`${step.node.label}: input. ${inputTitle()}`"
      @click.stop="emit('endConnect')"
    />
    <StepCard
      :step="step"
      :selected="selected"
      :remove-title="step.node.id === 'sign-in' ? 'Remove sign-in' : 'Remove this block'"
      @select="emit('select')"
      @remove="emit('remove')"
    />
    <button
      v-if="hasOutput"
      type="button"
      class="port out"
      :class="{ active: connectingFrom }"
      :title="connectingFrom ? 'Choose an input to connect to, or press Escape' : 'Connect from here'"
      :aria-label="`${step.node.label}: output. Connect from here`"
      @click.stop="emit('startConnect')"
    />
    <span v-if="inputState === 'via'" class="via">via {{ via }}</span>
  </div>
</template>

<style scoped>
.block {
  position: absolute;
  cursor: grab;
  touch-action: none;
}

.block.dragging {
  cursor: grabbing;
  z-index: 2;
}

/* Adapters only convert, so they are drawn as a lighter connector piece. */
.block.adapter :deep(.card) {
  border-style: dashed;
  background: var(--ground);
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
  cursor: crosshair;
  z-index: 1;
}

/* A wider, invisible target around the small dot. */
.port::after {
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

.port:hover,
.port.out.active {
  border-color: var(--accent-live);
  background: var(--accent-live);
}

/* While connecting: what this input would make of it. Instant, like focus. */
.port.in.fits {
  border-color: var(--accent-interactive);
  background: var(--accent-interactive);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent-interactive) 30%, transparent);
}

.port.in.via {
  border-style: dashed;
  border-color: var(--accent-live);
}

.port.in.off {
  opacity: 0.35;
  cursor: not-allowed;
}

.port:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.via {
  position: absolute;
  left: 0;
  top: calc(100% + 4px);
  font-size: 11px;
  font-family: var(--font-mono);
  color: var(--accent-live);
  white-space: nowrap;
}
</style>
