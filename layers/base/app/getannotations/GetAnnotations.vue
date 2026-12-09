<script setup lang="ts">
// Get annotations: what Train models learns from, made from an annotation
// task or from imported documents. The tables it makes are listed in the
// workspace's Training data tab, and offered when someone creates a model.
// Each source shows only when the design links its kind of block in.

import DocumentsSource from "./DocumentsSource.vue";
import TaskSource from "./TaskSource.vue";

withDefaults(defineProps<{ fromTasks?: boolean; fromDocuments?: boolean }>(), {
  fromTasks: true,
  fromDocuments: true,
});
const emit = defineEmits<{ sent: [] }>();
</script>

<template>
  <div class="get-annotations">
    <TaskSource v-if="fromTasks" @sent="emit('sent')" />
    <DocumentsSource v-if="fromDocuments" @sent="emit('sent')" />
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
