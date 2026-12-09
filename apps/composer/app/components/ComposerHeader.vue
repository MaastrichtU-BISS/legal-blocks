<script setup lang="ts">
// The composer's top bar: where to go, what is being built, and Export.

import ThemeToggle from "@base/components/ThemeToggle.vue";

defineProps<{ name: string; status: string; canExport: boolean }>();
defineEmits<{ back: []; docs: []; startOver: []; export: [] }>();
</script>

<template>
  <header>
    <nav class="top-nav">
      <button class="nav-link" @click="$emit('back')">Projects</button>
      <button class="nav-link" @click="$emit('docs')">Docs</button>
    </nav>
    <span class="platform-name">{{ name || "Untitled platform" }}</span>

    <button class="start-over" @click="$emit('startOver')">Start over</button>

    <div class="row">
      <span v-if="status" class="muted">{{ status }}</span>
      <button class="primary" :disabled="!canExport" @click="$emit('export')">Export platform</button>
      <ThemeToggle />
    </div>
  </header>
</template>

<style scoped>
header {
  display: flex;
  align-items: center;
  gap: var(--space-md, 1rem);
  padding: var(--space-sm, 0.6rem) var(--space-md, 1rem);
  border-bottom: 1px solid var(--rule);
  background: var(--surface);
  flex-wrap: wrap;
}

.top-nav {
  display: flex;
  align-items: center;
  gap: var(--space-xs, 4px);
}

.nav-link {
  background: transparent;
  border: 0;
  font-family: var(--font-body);
  font-weight: 600;
  font-size: 13px;
  color: var(--ink);
  cursor: pointer;
  padding: 8px;
  border-radius: var(--radius-sm, 8px);
  box-shadow: none;
}

.nav-link:hover {
  background: var(--ground);
  color: var(--accent-interactive);
}

.platform-name {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 16px;
  color: var(--ink);
}

.start-over {
  margin-left: auto;
  padding: 8px 12px;
  font-size: 13px;
  white-space: nowrap;
}
</style>
