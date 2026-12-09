<script setup lang="ts">
// A publication's DOI, linking to its record. Clicking it does not open the row.

import type { PublicationSummary } from "../api";

defineProps<{ publication: PublicationSummary }>();
</script>

<template>
  <a class="doi" :href="publication.record_url" target="_blank" rel="noopener" @click.stop>
    {{ publication.doi }}
  </a>
</template>

<style scoped>
.doi {
  color: var(--accent-interactive);
  font-family: var(--font-mono);
  font-size: 0.85rem;
}
</style>
