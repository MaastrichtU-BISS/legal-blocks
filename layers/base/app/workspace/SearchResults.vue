<script setup lang="ts">
// The blocks a search feeds (Explore documents, Get full text), shown once it
// has results on this page. Given a kept request, it runs that again first, so
// what is drawn is what the search finds now.

import { computed, onMounted, ref, watch } from "vue";
import ModuleHost from "../runtime/ModuleHost.vue";
import type { ResolveEnv } from "../runtime/resolve";
import type { Manifest, Node } from "@legal-blocks/manifest";
import { rerunSearch } from "../runtime/bindings/documentSearch";
import { hasResults, searchesRun } from "../runtime/bindings/searchResults";
import { requestRan, type KeptRequest } from "../api";

const props = defineProps<{
  env: ResolveEnv;
  nodeId: string;
  consumers: { node: Node; manifest: Manifest }[];
  /** A saved search to run again; without one, the search just made on this page. */
  kept?: KeptRequest;
}>();

const running = ref(false);
const error = ref("");
const revision = ref(0);
const ready = computed(() => !running.value && hasResults(props.nodeId));
watch(searchesRun, () => revision.value++);

onMounted(async () => {
  if (!props.kept) return;
  running.value = true;
  try {
    const found = await rerunSearch(props.nodeId, props.kept.request);
    void requestRan(props.kept.id, found);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    running.value = false;
  }
});
</script>

<template>
  <p v-if="running" class="muted">Running the search again…</p>
  <p v-else-if="error" class="error">{{ error }}</p>
  <template v-else-if="ready">
    <div v-for="c in consumers" :key="c.node.id" class="pane">
      <h3>{{ c.node.label || c.manifest.name }}</h3>
      <ModuleHost :env="env" :node="c.node" :manifest="c.manifest" :revision="revision" />
    </div>
  </template>
</template>

<style scoped>
.pane {
  margin-top: 1rem;
  width: 100%;
}

h3 {
  font-size: 0.95rem;
  margin: 0 0 0.5rem;
}

.error {
  color: var(--danger);
}
</style>
