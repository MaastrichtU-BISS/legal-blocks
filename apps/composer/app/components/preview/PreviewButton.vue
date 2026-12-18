<script setup lang="ts">
// Opens a block's screenshots. It sits inside a block that can be dragged and
// clicked itself, so nothing done to the button reaches the block. A block
// with no screenshots has no button.

import ModuleIcon from "../ModuleIcon.vue";
import { previewsOf } from "../../composables/blockPreviews";

defineProps<{ id: string; name: string }>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <button
    v-if="previewsOf(id).length"
    type="button"
    class="preview"
    draggable="false"
    :aria-label="`Preview ${name}`"
    @click.stop="emit('open')"
    @keydown.enter.stop
    @dragstart.prevent.stop
  >
    <ModuleIcon name="search" :size="12" /> Preview
  </button>
</template>

<style scoped>
/* A small teal secondary action (DESIGN.md): it opens a lightbox, it does
   not add the block, so it stops the click from reaching the row. */
.lb-ui .preview {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: var(--space-xs);
  padding: 2px 8px;
  border: 1px solid var(--accent-interactive);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--accent-interactive);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.lb-ui .preview:hover {
  background: var(--accent-interactive);
  color: var(--on-accent);
}

.preview:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
</style>
