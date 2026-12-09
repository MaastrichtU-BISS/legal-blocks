<script setup lang="ts">
// A new search: the form, then what it found in the blocks it feeds. The
// search itself is kept as it runs, so Done only closes the window.

import type { ResolveEnv } from "../runtime/resolve";
import BlockPanes from "./BlockPanes.vue";
import type { Block } from "./design";
import SearchResults from "./SearchResults.vue";

defineProps<{ env: ResolveEnv; search: Block; consumers: Block[] }>();
defineEmits<{ done: [] }>();
</script>

<template>
  <BlockPanes :blocks="[search]" :env="env" />
  <SearchResults :env="env" :node-id="search.node.id" :consumers="consumers" />
  <div class="lw-actions">
    <button class="lw-primary" @click="$emit('done')">Done</button>
  </div>
</template>
