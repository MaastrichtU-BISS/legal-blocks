<script setup lang="ts">
// A pipeline is a line: each card reads what the one before it made, so they
// are drawn in order. An arrow joins two cards only when the second reads what
// the first produces; where it does not, there is a gap and the export lists
// why. It wraps, because a chain of six on a laptop is not one row.
//
// Cards are dragged to move them; the board decides where they land.

import StepCard from "./StepCard.vue";
import SignInCard from "./SignInCard.vue";
import { useBoardDrag } from "../composables/useBoardDrag";
import type { Step } from "../composables/usePlatformDraft";

const props = defineProps<{
  steps: Step[];
  /** joined[i]: whether step i reads what step i - 1 produces. */
  joined: boolean[];
  selected: string | null;
  /** Sign-in is always the first thing anyone meets, so it leads the line. */
  login: boolean;
}>();

const emit = defineEmits<{ select: [id: string]; remove: [i: number]; removeLogin: [] }>();

const { dragged, start, end } = useBoardDrag();

function gapTitle(i: number): string {
  const before = props.steps[i - 1]?.node.label ?? "the step before";
  return `${props.steps[i]?.node.label ?? "This step"} does not read what ${before} produces`;
}
</script>

<template>
  <div class="flow">
    <template v-if="login">
      <SignInCard @remove="emit('removeLogin')" />
      <span v-if="steps.length" class="arrow">→</span>
    </template>
    <template v-for="(step, i) in steps" :key="step.node.id">
      <!-- The type is the reason two steps join; no type, no arrow. -->
      <span v-if="i > 0 && joined[i]" class="arrow" :title="steps[i - 1]?.manifest?.outputs?.[0]?.type">→</span>
      <span v-else-if="i > 0" class="gap" :title="gapTitle(i)" />
      <div
        class="step-wrap"
        :class="{ dragging: dragged?.from === 'board' && dragged.index === i }"
        :data-step-index="i"
        draggable="true"
        @dragstart="start({ from: 'board', index: i }, $event)"
        @dragend="end"
      >
        <StepCard
          :step="step"
          :selected="step.node.id === selected"
          remove-title="Remove this step"
          @select="emit('select', step.node.id)"
          @remove="emit('remove', i)"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.step-wrap {
  cursor: grab;
}

.step-wrap.dragging {
  opacity: 0.4;
  cursor: grabbing;
}

.arrow,
.gap {
  width: 1.2rem;
  text-align: center;
  color: var(--accent-live);
  font-size: 1.2rem;
  user-select: none;
  font-family: var(--font-mono);
}
</style>
