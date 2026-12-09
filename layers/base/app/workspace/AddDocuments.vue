<script setup lang="ts">
// The Add documents window: a name for what is about to come in, then every
// block that brings documents in (an import, Get full text after it).
//
// The name is asked for here because the workspace cannot ask it: it does not
// know a dataset is made from files, which is why making one is a slot. It
// reaches the import through its context. The window is mounted afresh each
// time it opens, so the name and the drop zone always start empty.

import { computed, ref } from "vue";
import type { ResolveEnv } from "../runtime/resolve";
import BlockPanes from "./BlockPanes.vue";
import type { Block } from "./design";

const props = defineProps<{ env: ResolveEnv; blocks: Block[] }>();
defineEmits<{ done: [] }>();

const today = `Documents ${new Date().toISOString().slice(0, 10)}`;
const name = ref("");
const env = computed<ResolveEnv>(() => ({ ...props.env, datasetName: name.value.trim() || today }));
</script>

<template>
  <label class="name">
    Call these documents
    <input v-model="name" :placeholder="today" />
  </label>

  <BlockPanes :blocks="blocks" :env="env" headed />

  <!-- An import saves as it goes and has no way to say it finished, so this
       is the only thing that can. -->
  <div class="lw-actions">
    <button class="lw-primary" @click="$emit('done')">Done</button>
  </div>
</template>

<style scoped>
/* Colours stated, not inherited: a module's sheet may style every label on
   the page (the query builder's does). */
.name {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.9rem;
  max-width: 24rem;
  margin-bottom: 1rem;
  color: var(--ink);
}

.name input {
  font: inherit;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--field-edge);
  border-radius: var(--radius-sm, 2px);
  background: var(--ground);
  color: var(--ink);
}
</style>
