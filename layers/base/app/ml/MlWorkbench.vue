<script setup lang="ts">
// The student's ML workbench, opened one of two ways from the Models tab:
// "Train a model" starts at the wizard and goes on to training and then the
// model's page; opening a row starts at that model's page. The Models tab is
// the list, so the builder's own ModelList is not shown.
//
// What a model learns from is made by Get annotations and listed in the
// Training data tab; the wizard offers it. Annotation is left out on purpose:
// the platform has its own, and the builder's AnnotationWorkspace would call
// operations the platform does not forward.

import { onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import { ModelCreateWizard, ModelDetail, TrainingMonitor } from "vue-legal-ml-builder";
import type { MLAdapter } from "vue-legal-ml-builder";

const props = defineProps<{
  adapter: MLAdapter;
  /** Opens straight at this model's page, where it can be tried. */
  modelId?: string;
}>();
const emit = defineEmits<{ close: [] }>();

/**
 * The job each model was last started with. The wizard starts training itself
 * and reports only the model, and without the job the monitor cannot follow
 * the run, so the adapter remembers it on the way through.
 */
const jobs = new Map<string, string>();
const adapter: MLAdapter = {
  ...props.adapter,
  async startTraining(modelId, options) {
    const started = await props.adapter.startTraining(modelId, options);
    jobs.set(String(modelId), String(started.job_id));
    return started;
  },
};

// The builder's inner components (training curves, charts) find the adapter
// by injection rather than by prop.
provide("vmlb:adapter", adapter);
provide("vmlb:pollInterval", 3000);
provide("vmlb:hideAnnotation", true);

type View = { name: "create" } | { name: "train"; modelId: string } | { name: "detail"; modelId: string };

const view = ref<View>(props.modelId ? { name: "detail", modelId: props.modelId } : { name: "create" });

/** With one set of training data there is nothing to choose: it is picked already. */
const onlyDataset = ref<string>();
const ready = ref(!!props.modelId);
onMounted(async () => {
  if (props.modelId) return;
  const sets = await adapter.listDatasets().catch(() => []);
  if (sets.length === 1) onlyDataset.value = String(sets[0]!.id);
  ready.value = true;
});

// The monitor shows a run finishing but never says so (its "complete" event
// is declared and not emitted), so the model is asked instead, and its page
// opens when it is done: that is where it can be tried.
const FINISHED = new Set(["completed", "failed"]);
let poll: ReturnType<typeof setInterval> | undefined;
watch(
  view,
  (v) => {
    clearInterval(poll);
    if (v.name !== "train") return;
    poll = setInterval(async () => {
      const model = await adapter.getModel(v.modelId).catch(() => undefined);
      if (model && FINISHED.has(String(model.status))) view.value = { name: "detail", modelId: v.modelId };
    }, 3000);
  },
  { immediate: true },
);
onBeforeUnmount(() => clearInterval(poll));

function idOf(item: unknown): string {
  return String((item as { id: string | number }).id);
}
</script>

<template>
  <div class="vmlb-theme ml-workbench">
    <ModelCreateWizard
      v-if="view.name === 'create' && ready"
      :adapter="adapter"
      :dataset-id="onlyDataset"
      @created="(m) => (view = { name: 'train', modelId: idOf(m) })"
      @cancel="emit('close')"
    />
    <TrainingMonitor
      v-else-if="view.name === 'train'"
      :adapter="adapter"
      :model-id="view.modelId"
      :job-id="jobs.get(view.modelId)"
    />
    <ModelDetail
      v-else-if="view.name === 'detail'"
      :adapter="adapter"
      :model-id="view.modelId"
      @train="view = { name: 'train', modelId: (view as { modelId: string }).modelId }"
    />
  </div>
</template>

<style scoped>
/* The builder's tokens, pointed at the platform's, so it reads as part of the
   platform rather than a page embedded in it. */
.ml-workbench {
  --vmlb-canvas: var(--ground);
  --vmlb-surface: var(--ground);
  --vmlb-surface-sunken: var(--surface);
  --vmlb-border: var(--rule);
  --vmlb-border-strong: var(--field-edge);
  --vmlb-text: var(--ink);
  --vmlb-text-muted: var(--muted);
  --vmlb-text-subtle: var(--muted);
  --vmlb-accent: var(--accent-interactive);
  --vmlb-accent-strong: var(--accent-interactive);
  --vmlb-accent-soft: color-mix(in srgb, var(--accent-interactive) 14%, transparent);
  --vmlb-on-accent: var(--on-accent);
  --vmlb-success: var(--success);
  --vmlb-success-soft: color-mix(in srgb, var(--success) 14%, transparent);
  --vmlb-warning: var(--warning);
  --vmlb-warning-soft: color-mix(in srgb, var(--warning) 14%, transparent);
  --vmlb-error: var(--danger);
  --vmlb-error-soft: color-mix(in srgb, var(--danger) 14%, transparent);
  --vmlb-font-display: var(--font-display);
  --vmlb-font-sans: var(--font-body);
  --vmlb-font-mono: var(--font-mono);
  --vmlb-label-case: none;
  --vmlb-label-tracking: 0;
  --vmlb-radius-sm: var(--radius-sm);
  --vmlb-radius-md: var(--radius-md);
  --vmlb-radius-lg: var(--radius-lg);

  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  color: var(--ink);
  font-family: var(--font-body);
}

</style>
