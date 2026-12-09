<script setup lang="ts">
// The line above the canvas: what the export will be, or, while an arrow is
// being drawn, how to finish it.

defineProps<{
  login: boolean;
  /** The block an arrow is being drawn from, by name. */
  connectingFrom?: string;
}>();
</script>

<template>
  <p v-if="connectingFrom" class="notice connect-hint" role="status">
    Connecting from {{ connectingFrom }}: let go on, or click, a lit input. Escape cancels.
  </p>
  <p v-else-if="login" class="notice">Everyone signs in, so this is ready to host for real people.</p>
  <p v-else class="notice test">
    No Sign-in: this exports a test platform where anyone can act as anyone. Add Sign-in before hosting it
    for real people.
  </p>
</template>

<style scoped>
.notice {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  margin: 0 0 var(--space-sm);
  font-size: 13px;
  color: var(--muted);
}

/* No Sign-in: said plainly, marked like the platform's own test-mode banner. */
.notice.test {
  padding-left: var(--space-sm);
  border-left: 3px solid var(--warning);
  color: var(--ink);
}

/* Floats, so the canvas does not shift under the pointer mid-connection. */
.connect-hint {
  position: sticky;
  top: 0;
  left: 0;
  z-index: 4;
  height: 0;
  margin: 0;
  overflow: visible;
  color: var(--ink);
}
</style>
