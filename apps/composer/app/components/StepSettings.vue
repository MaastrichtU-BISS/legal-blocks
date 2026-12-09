<script setup lang="ts">
// The chosen block's settings: its name, then whatever its manifest asks for,
// without the settings its other choices have ruled out (the template picker
// only in guided mode, say).

import { computed } from "vue";
import { fieldShown } from "@legal-blocks/manifest";
import type { Step } from "../composables/usePlatformDraft";
import ConfigForm from "./ConfigForm.vue";

const props = defineProps<{ step?: Step }>();

const fields = computed(() => {
  const all = props.step?.manifest?.config ?? [];
  const config = props.step?.node.config ?? {};
  return all.filter((f) => fieldShown(f, all, config));
});
</script>

<template>
  <section class="settings">
    <h2>Settings</h2>
    <template v-if="step?.manifest">
      <label class="field">
        <span>Step name</span>
        <input v-model="step.node.label" />
      </label>
      <!-- ConfigForm says so itself when there is nothing to show. -->
      <ConfigForm
        :fields="fields"
        :model-value="step.node.config ?? {}"
        @update:model-value="step.node.config = $event"
      />
    </template>
    <p v-else class="muted small">Select a step to configure it.</p>
  </section>
</template>

<style scoped>
.settings {
  padding: var(--space-md, 1rem);
  overflow: auto;
  background: var(--surface);
  border-left: 1px solid var(--rule);
}

@media (max-width: 1024px) {
  .settings {
    border-left: 0;
    border-top: 1px solid var(--rule);
  }
}

h2 {
  font-family: var(--font-body);
  font-size: 13px;
  color: var(--muted);
  margin: 0 0 var(--space-md, 0.8rem);
  font-weight: 600;
}

.field {
  display: block;
  margin-bottom: var(--space-md, 0.9rem);
}

.field span {
  display: block;
  margin-bottom: var(--space-xs, 0.25rem);
  font-weight: 600;
  font-family: var(--font-body);
  font-size: 13px;
  color: var(--muted);
}

.small {
  font-size: 0.9em;
}
</style>
