<script setup lang="ts">
// Publishing, as one screen: connect a Zenodo account, then publish a dataset
// or model with the package's wizard. What has been published is the
// workspace's Publications tab.
//
// The config is fetched once here and handed to both components, which would
// otherwise fetch it each.

import { onMounted, ref } from "vue";
import { PublishWizard, RepositoryToken } from "vue-fair-publisher";
import type { PublishingAdapter, PublishingConfig } from "vue-fair-publisher";

const props = defineProps<{ adapter: PublishingAdapter }>();
const emit = defineEmits<{ published: [] }>();

const config = ref<PublishingConfig>();
const error = ref("");
/** Remounts the wizard once a token is saved, so it stops asking for one. */
const revision = ref(0);

onMounted(async () => {
  try {
    config.value = await props.adapter.getConfig();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
});
</script>

<template>
  <div class="publisher">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template v-else-if="config">
      <RepositoryToken :adapter="adapter" :config="config" @change="revision++" />
      <PublishWizard :key="revision" :adapter="adapter" :config="config" @published="emit('published')" />
    </template>
    <p v-else class="muted">Loading…</p>
  </div>
</template>

<style scoped>
.publisher {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
}

.error {
  color: var(--danger);
}

.muted {
  color: var(--muted);
}
</style>
