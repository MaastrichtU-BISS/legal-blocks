<script setup lang="ts">
// Some of the design's blocks, mounted one below the other in a modal or an
// opened row. Headed by their names when there may be more than one kind.

import ModuleHost from "../runtime/ModuleHost.vue";
import type { ResolveEnv } from "../runtime/resolve";
import type { Block } from "./design";

withDefaults(
  defineProps<{
    blocks: Block[];
    env: ResolveEnv;
    headed?: boolean;
    /** Changes when each module must start over, such as a different model opened. */
    instanceKey?: string | number;
  }>(),
  { headed: false, instanceKey: undefined },
);
</script>

<template>
  <div v-for="b in blocks" :key="b.node.id" class="pane">
    <h3 v-if="headed">{{ b.node.label || b.manifest.name }}</h3>
    <ModuleHost :env="env" :node="b.node" :manifest="b.manifest" :revision="0" :instance-key="instanceKey" />
  </div>
</template>

<style scoped>
.pane {
  margin-bottom: 1rem;
  width: 100%;
}

h3 {
  font-size: 0.95rem;
  margin: 0 0 0.5rem;
}
</style>
