<script setup lang="ts">
// Get annotations: what Train models learns from, made from an annotation
// task or from imported documents. The tables it makes are listed in the
// workspace's Training data tab, and offered when someone creates a model.

import DocumentsSource from "./DocumentsSource.vue";
import TaskSource from "./TaskSource.vue";

const emit = defineEmits<{ sent: [] }>();
</script>

<template>
  <div class="get-annotations">
    <TaskSource @sent="emit('sent')" />
    <DocumentsSource @sent="emit('sent')" />
  </div>
</template>

<style scoped>
.get-annotations {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  width: 100%;
  color: var(--ink);
  font-family: var(--font-body);
}
</style>
