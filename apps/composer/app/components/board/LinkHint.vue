<script setup lang="ts">
// A note pinned to the middle of one arrow. A link that does not fit says so
// and offers the adapter that would make it; a chosen link offers removing it.

import type { Manifest } from "@legal-blocks/manifest";
import type { Point } from "../../composables/usePlatformDraft";

defineProps<{
  at: Point;
  /** "X cannot feed Y directly", for a link that does not fit. */
  problem?: string;
  /** The adapter that would make it fit. */
  fix?: Manifest;
}>();
defineEmits<{ insert: [adapter: Manifest]; remove: [] }>();
</script>

<template>
  <div class="hint" :class="{ chosen: !problem }" :style="{ left: `${at.x}px`, top: `${at.y}px` }" @click.stop>
    <template v-if="problem">
      <span>{{ problem }}</span>
      <button v-if="fix" type="button" class="fix" @click="$emit('insert', fix)">Put {{ fix.name }} in between</button>
      <button type="button" class="drop" title="Remove this connection" @click="$emit('remove')">×</button>
    </template>
    <button v-else type="button" class="drop" @click="$emit('remove')">Remove connection</button>
  </div>
</template>

<style scoped>
.hint {
  position: absolute;
  z-index: 3;
  transform: translate(-50%, -50%);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  width: max-content;
  max-width: 17rem;
  padding: var(--space-xs) var(--space-sm);
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  background: var(--surface);
  box-shadow: 0 1px 2px var(--shadow-soft);
  font-size: 12px;
  line-height: 1.35;
  color: var(--ink);
}

.hint > span {
  flex: 1 1 100%;
}

.fix {
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--accent-interactive);
  border-radius: var(--radius-sm);
  background: var(--accent-interactive);
  color: var(--on-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.drop {
  flex: none;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--muted);
  font: inherit;
  cursor: pointer;
}

.drop:hover {
  color: var(--danger);
}

.chosen .drop {
  border-color: var(--rule);
  color: var(--ink);
}
</style>
