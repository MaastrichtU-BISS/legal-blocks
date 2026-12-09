<script setup lang="ts">
// A labelset's labels, each in its own colour: they read better as themselves
// than as a list of names.

import type { LabelsetSummary } from "../api";

defineProps<{ labels: LabelsetSummary["labels"] }>();
</script>

<template>
  <span class="lw-chips">
    <span
      v-for="label in labels"
      :key="label.name"
      class="lw-chip"
      :style="label.color ? { background: label.color, color: 'var(--label-ink)' } : undefined"
    >
      {{ label.name }}
    </span>
  </span>
</template>
