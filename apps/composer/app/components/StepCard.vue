<script setup lang="ts">
// One block: a module, or Sign-in, which is drawn the same way. Like a brick,
// it has its own colour and studs on its sides: hollow on the left for what it
// takes, solid on the right for what it makes (blockLook.ts). An adapter (a
// block that only converts one kind of data into another) is a shorter,
// lighter piece with a dashed edge, labelled as one.
//
// The block list draws the same card wide, as a row with its description
// under the name (the default slot). There the whole row is what is dragged
// and chosen, so the card is a picture, not a button of its own.

import { computed } from "vue";
import BlockStuds from "./BlockStuds.vue";
import ModuleIcon from "./ModuleIcon.vue";
import { inputType, outputType, useBlockLook } from "../composables/blockLook";
import type { Step } from "../composables/usePlatformDraft";

// removable defaults to true explicitly: Vue turns an omitted boolean prop into
// false, which would leave a card that never passes it without its ×.
const props = withDefaults(
  defineProps<{
    step: Step;
    selected: boolean;
    /** Whether it has a ×. The blueprint's blocks do not. */
    removable?: boolean;
    removeTitle?: string;
    variant?: "adapter";
    /** Greyed and not clickable: the blueprint's blocks that cannot be picked now. */
    disabled?: boolean;
    /** The block list's form: as wide as its column, a row, not a button. */
    wide?: boolean;
  }>(),
  { removable: true, disabled: false, wide: false },
);

const emit = defineEmits<{ select: []; remove: [] }>();

const look = useBlockLook();
/** Greyed when it cannot be picked: an inline colour would beat a class. */
const colour = computed(() =>
  props.disabled
    ? "var(--disabled-ink)"
    : look.colourOf(props.step.node.id === "sign-in" ? "sign-in" : props.step.manifest?.id ?? ""),
);
const takes = computed(() => look.studsOf(inputType(props.step.manifest)));
const makes = computed(() => look.studsOf(outputType(props.step.manifest)));
</script>

<template>
  <!-- The whole card is one button, so a keyboard user can reach and choose
       a step; the × stays a separate button beside it, never inside it. -->
  <div class="card" :class="[variant, { selected, disabled, wide }]" :style="{ '--block': colour }">
    <BlockStuds side="left" kind="in" :at="takes" />
    <BlockStuds side="right" kind="out" :at="makes" />
    <component
      :is="wide ? 'div' : 'button'"
      :type="wide ? undefined : 'button'"
      class="pick"
      :aria-pressed="wide ? undefined : selected"
      :disabled="wide ? undefined : disabled"
      @click="!wide && emit('select')"
    >
      <span class="ico"><ModuleIcon :name="step.manifest?.icon" :size="variant === 'adapter' || wide ? 18 : 26" /></span>
      <span class="names">
        <strong>{{ step.node.label }}</strong>
        <span class="muted small">{{ variant === "adapter" ? "adapter" : step.manifest?.id }}</span>
        <slot />
      </span>
    </component>
    <button
      v-if="removable"
      type="button"
      class="close"
      :title="removeTitle ?? 'Remove'"
      :aria-label="removeTitle ?? 'Remove'"
      @click.stop="emit('remove')"
    >
      ×
    </button>
  </div>
</template>

<style scoped>
.card {
  position: relative;
  width: 9.5rem;
  min-height: 6.5rem;
  display: flex;
  border: 2px solid var(--block);
  border-radius: var(--radius-sm, 8px);
  background: var(--surface);
  cursor: pointer;
  font-family: var(--font-body);
  font-weight: 600;
  box-shadow: 0 1px 2px var(--shadow-soft);
  transition: translate 120ms ease-out, border-color 120ms ease-out;
}

/* DESIGN.md: nodes lift 1px on hover; the chosen one stays in its own colour:
   a heavier border, a faint wash of that colour and a soft shadow. */
/* Reset the shell's button look: the card draws the frame. */
.lb-ui .card .pick {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  text-align: center;
  padding: 0.9rem 0.6rem;
  border: 0;
  border-radius: inherit;
  background: transparent;
  box-shadow: none;
  color: inherit;
  font-weight: 600;
  transform: none;
}

.lb-ui .card .pick:hover:not(:disabled) {
  color: inherit;
}

/* `translate`, not `transform`, so a parent that positions the card with
   transform keeps it under the cursor while it lifts. */
/* The shared stylesheet turns a hovered .card teal; a brick keeps its colour. */
.card:hover,
.lb-ui .card:hover {
  translate: 0 -1px;
  border-color: var(--block);
}

.card.selected {
  background: color-mix(in srgb, var(--block) 12%, var(--ground));
  box-shadow:
    inset 0 0 0 1px var(--block),
    0 4px 12px var(--shadow-soft);
}

@media (prefers-reduced-motion: reduce) {
  .card:hover {
    translate: none;
  }
}

.names {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
}

/* An adapter: shorter, lighter, dashed, laid out in a row. */
.card.adapter {
  border-style: dashed;
  background: var(--ground);
  box-shadow: none;
}

.lb-ui .card.adapter .pick {
  flex-direction: row;
  gap: 0.5rem;
  padding: 0.4rem 0.6rem;
  text-align: left;
}

.card.adapter .names {
  align-items: flex-start;
}

.card.adapter strong {
  font-size: 0.8125rem;
}

.card.adapter .small {
  font-size: 0.75rem;
}

/* The block list's row: as wide as the column, icon beside the text. */
.card.wide {
  cursor: inherit;
  width: 100%;
  min-height: 0;
}

.lb-ui .card.wide .pick {
  flex-direction: row;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  text-align: left;
  cursor: inherit;
}

.card.wide .names {
  flex: 1;
  min-width: 0;
  align-items: stretch;
}

.card.selected.adapter {
  border-style: solid;
}

.card.disabled {
  background: var(--disabled-fill);
  color: var(--disabled-ink);
  box-shadow: none;
  cursor: not-allowed;
}

.card.disabled:hover {
  translate: none;
}

.card.disabled .ico,
.card.disabled .small {
  color: inherit;
}

.lb-ui .card .pick:disabled {
  cursor: not-allowed;
}

.card strong {
  font-size: 0.9rem;
  line-height: 1.2;
  font-family: var(--font-display);
  font-weight: 600;
}

.ico {
  display: inline-flex;
  color: var(--block);
}

.small {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--muted);
}

/* Only on hover or when chosen: eight cards each showing a × is a wall of
   crosses, and the one that matters is the one under the cursor. */
.close {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  width: 1.2rem;
  height: 1.2rem;
  padding: 0;
  line-height: 1;
  border: 0;
  border-radius: var(--radius-full, 9999px);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  opacity: 0;
  font-family: var(--font-body);
}

.card:hover .close,
.card.selected .close,
.card:focus-within .close,
.close:focus-visible {
  opacity: 1;
}

.close:hover:not(:disabled) {
  background: var(--rule);
  color: var(--danger);
}

</style>
