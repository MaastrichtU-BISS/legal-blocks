<script setup lang="ts">
// What went wrong exporting, and what the design still needs before it can.

defineProps<{ problem: string; missing: string[] }>();
</script>

<template>
  <p v-if="problem" class="error pad">{{ problem }}</p>
  <div v-if="missing.length" class="error pad missing" role="alert">
    <p class="missing-head">Not ready to export yet:</p>
    <p v-for="m in missing" :key="m">{{ m }}</p>
  </div>
</template>

<style scoped>
.missing {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.missing p {
  margin: 0;
}

.missing-head {
  font-weight: 600;
}
</style>
