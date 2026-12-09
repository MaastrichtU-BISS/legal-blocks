<script setup lang="ts">
// This platform's workspace.
//
// vue-legal-workspace draws tabs and tables and knows nothing else. This says
// what the tabs are, what goes in each modal, and what opening a row means —
// which is where everything annotation-shaped lives.
//
// The tabs are computed rather than fixed, so a workspace offers exactly what
// it was composed to do. No module that brings documents in, no button to add
// them. No module that works on a task, no Tasks tab and no Labels tab either,
// because a labelset with nothing to apply it to is furniture.
//
// The composer decides which modules exist. The people using the platform
// decide which tasks. Neither knows about the other, and this file is where
// they meet.

import { computed, ref } from "vue";
import { LegalWorkspace } from "vue-legal-workspace";
import type { Row } from "vue-legal-workspace";
import "../assets/shell.css";

import ModuleHost from "../runtime/ModuleHost.vue";
import type { ResolveEnv } from "../runtime/resolve";
import type { Manifest, Pipeline, Registry } from "@legal-blocks/manifest";
import { keepsRequest, linksOf } from "@legal-blocks/manifest";
import type { DatasetSummary, LabelsetSummary, MlModelSummary, PublicationSummary, TaskSummary, TrainingSet } from "../api";
import { getDatasets, getLabelsets, getTasks, getTrainingSets, signedInId } from "../api";
import RemoveButton from "../components/RemoveButton.vue";
import NewLabelsetForm from "./NewLabelsetForm.vue";
import { REMOVE_COLUMN, withRemoval, type RemovableTab } from "./removal";
import { datasetRemoval, labelsetRemoval, modelRemoval, taskRemoval, trainingSetRemoval } from "./removals";
import { kindLabel, publicationsTab, publishedOn } from "./publications";
import { trainingTab } from "./training";
import { accuracy, modelsTab } from "./models";
import { readable } from "./readable";
import OpenTask from "./OpenTask.vue";
import NewTaskForm from "./NewTaskForm.vue";
import SearchResults from "./SearchResults.vue";
import { lastRun, searchesTab, searchesTabId } from "./searches";
import type { KeptRequest } from "../api";

const props = defineProps<{
  env: ResolveEnv;
  pipeline: Pipeline;
  registry: Registry;
  /** The current person's address, for adding themselves to a task. */
  me?: string;
}>();
const emit = defineEmits<{ changed: [] }>();

const blocks = computed(() =>
  props.pipeline.nodes.map((node) => ({ node, manifest: props.registry.modules[node.module] })),
);

/**
 * Blocks kept as what was asked (Port.keep), such as Search documents. Each
 * gets a tab of its own, and the blocks it feeds open from there with what it
 * finds now, so nothing it finds is stored.
 */
const keepers = computed(() => blocks.value.filter((b) => keepsRequest(b.manifest)));
const fedByKeeper = computed(() => {
  const keeperIds = new Set(keepers.value.map((k) => k.node.id));
  return new Set(
    linksOf(props.pipeline, props.registry)
      .filter((l) => keeperIds.has(l.from))
      .map((l) => l.to),
  );
});

/** The blocks a kept block feeds, in the order they were placed. */
function consumersOf(nodeId: string) {
  const to = new Set(linksOf(props.pipeline, props.registry).filter((l) => l.from === nodeId).map((l) => l.to));
  return blocks.value
    .filter((b) => to.has(b.node.id) && b.manifest)
    .map((b) => ({ node: b.node, manifest: b.manifest as Manifest }));
}

/** "Visualize" when a block after the search shows what it found; otherwise it only runs again. */
function rerunLabel(nodeId: string): string {
  return consumersOf(nodeId).some((c) => !c.manifest.outputs?.length) ? "Visualize" : "Run again";
}

/** The modules that bring documents in and store them: import, whatever comes next. */
const sources = computed(() =>
  blocks.value.filter((s) => s.manifest?.kind === "source" && !keepsRequest(s.manifest)),
);

/**
 * Steps that turn what a source found into documents: Get full text, after a
 * search. They read no task and are not sources themselves, so they sit in the
 * same window as the sources, below them.
 */
const preparers = computed(() =>
  props.pipeline.nodes
    .map((node) => ({ node, manifest: props.registry.modules[node.module] }))
    .filter(
      ({ manifest }) =>
        manifest?.kind !== "source" &&
        (manifest?.inputs ?? []).some((p) => p.required) &&
        (manifest?.outputs ?? []).some((p) => p.type === "corpus@1"),
    )
    .filter(({ node }) => !fedByKeeper.value.has(node.id)),
);

/**
 * The modules that work on a task: annotating it, reporting agreement on it.
 * A module qualifies by speaking annotated-task@1, which is the same
 * declaration the composer uses to decide what may connect to what — so
 * nothing here names a module. Adapters do not: Get annotations reads tasks
 * too, but it has its own tab, Training data, and listing it in every open
 * task would be a second way to do the same thing.
 *
 * Deliberately not filtered by who is looking. Whether this platform has tasks
 * at all is a property of what it was composed from, and a Tasks tab that
 * disappears for its owner because they cannot open one of its steps would be
 * a workspace that forgets what it is.
 */
const taskModules = computed(() =>
  props.pipeline.nodes
    .map((node) => ({ node, manifest: props.registry.modules[node.module] }))
    .filter(({ manifest }) => {
      if (!manifest || manifest.kind === "source" || manifest.role === "adapter") return false;
      return [...(manifest.inputs ?? []), ...(manifest.outputs ?? [])].some(
        (p) => p.type === "annotated-task@1",
      );
    }),
);

/** The modules that implement a host contract, such as the ML workbench's. */
function modulesFor(host: string) {
  return props.pipeline.nodes
    .map((node) => ({ node, manifest: props.registry.modules[node.module] }))
    .filter(({ manifest }) => manifest?.host === host);
}

// By contract rather than by service: publishing uses the ML service too.
const mlModules = computed(() => modulesFor("MLAdapter"));
const publishers = computed(() => modulesFor("PublishingAdapter"));
const trainingSources = computed(() => modulesFor("TrainingSource"));

// Kept here as well as fetched by their tabs, because the Tasks tab has to
// know whether there is anything to make a task from before either of the
// other two has ever been opened.
const datasets = ref<DatasetSummary[]>([]);
const labelsets = ref<LabelsetSummary[]>([]);
// The same for training data, which decides whether a model can be trained.
const trainingSets = ref<TrainingSet[]>([]);

async function listDatasets(): Promise<DatasetSummary[]> {
  datasets.value = await getDatasets();
  return datasets.value;
}

async function listLabelsets(): Promise<LabelsetSummary[]> {
  labelsets.value = await getLabelsets();
  return labelsets.value;
}

async function listTrainingSets(): Promise<TrainingSet[]> {
  trainingSets.value = await getTrainingSets();
  return trainingSets.value;
}

// Everybody may make documents, labels and tasks; the platform lists each
// person only their own.
void listDatasets();
void listLabelsets();
if (trainingSources.value.length) void listTrainingSets();

/** Why a task cannot be made yet, named precisely enough to act on. */
const taskBlocked = computed(() => {
  const missing: string[] = [];
  if (!datasets.value.length) missing.push("documents");
  if (!labelsets.value.length) missing.push("labels");
  if (!missing.length) return undefined;
  return `A task needs documents and labels: add ${missing.join(" and ")} first.`;
});

/** Get annotations needs a task or documents to read; a model, training data. */
const annotationsBlocked = computed(() =>
  datasets.value.length ? undefined : "Training data is made from documents: add some in Documents first.",
);
const modelBlocked = computed(() =>
  trainingSources.value.length && !trainingSets.value.length
    ? "A model learns from training data: get annotations in Training data first."
    : undefined,
);

const me = ref<number | undefined>();
void signedInId().then((id) => (me.value = id));

const tasksTab = computed<RemovableTab>(() => withRemoval({
  id: "tasks",
  label: "Tasks",
  columns: [
    { key: "name", label: "Name" },
    { key: "dataset_name", label: "Documents" },
    { key: "labelset_name", label: "Labels" },
    { key: "annotation_level", label: "By" },
    { key: "annotators", label: "Annotators", align: "end" },
    { key: "progress", label: "Progress", align: "end" },
  ],
  list: getTasks,
  createLabel: "New task",
  createTitle: "New task",
  createBlocked: taskBlocked.value,
  openable: true,
  openLabel: "See",
  empty: "No tasks yet. Make one and give it to somebody, or wait to be given one.",
}, taskRemoval(() => me.value)));

/**
 * The tab a workspace opens on: its tasks when it has any, else its models,
 * so an ML classroom does not open on an empty Documents tab.
 */
const firstTab = computed(() =>
  taskModules.value.length
    ? "tasks"
    : mlModules.value.length
      ? "models"
      : keepers.value.length
        ? searchesTabId(keepers.value[0]!.node.id)
        : "datasets",
);

/** Whether anything here makes or reads stored documents. */
const storesDocuments = computed(
  () =>
    sources.value.length > 0 ||
    preparers.value.length > 0 ||
    // Get full text after a search saves documents.
    keepers.value.some((k) => consumersOf(k.node.id).some((c) => outputsCorpus(c.manifest))) ||
    taskModules.value.length > 0 ||
    trainingSources.value.length > 0,
);

function outputsCorpus(m: Manifest): boolean {
  return (m.outputs ?? []).some((p) => p.type === "corpus@1");
}

function searchLabel(k: { node: { label?: string }; manifest?: Manifest }): string {
  return keepers.value.length > 1 ? k.node.label || k.manifest?.name || "Searches" : "Searches";
}

/** The ML module's context, opened at one model. */
function modelEnv(row: Row): ResolveEnv {
  return { ...props.env, itemId: String((row as MlModelSummary).id) };
}

/** A module's context in a window it can close: when it is finished, so is the window. */
function closingEnv(done: () => void): ResolveEnv {
  return { ...props.env, finished: done };
}

/** Where documents come from here, for a Documents tab with nothing in it. */
const documentsEmpty = computed(() => {
  if (sources.value.length) return "No documents yet. Everything else here is made from these.";
  if (keepers.value.length) return "No documents yet. Search in Searches, then save the judgments you want with Get full text.";
  return "No documents yet.";
});

// In the order the work goes: find or bring documents in, label them, train
// on them, publish what was trained.
const tabs = computed<RemovableTab[]>(() => {
  const out: RemovableTab[] = keepers.value.map((k) => searchesTab(k.node.id, searchLabel(k), rerunLabel(k.node.id)));
  if (storesDocuments.value) out.push(
    withRemoval({
      id: "datasets",
      label: "Documents",
      columns: [
        { key: "name", label: "Name" },
        { key: "documents", label: "Documents", align: "end" },
        { key: "task_count", label: "Tasks", align: "end" },
      ],
      list: listDatasets,
      // No module brings documents in, so there is nothing to press.
      createLabel: sources.value.length ? "Add documents" : undefined,
      createTitle: "Add documents",
      empty: documentsEmpty.value,
    }, datasetRemoval),
  );

  if (taskModules.value.length) out.push(
    withRemoval({
      id: "labelsets",
      label: "Labels",
      columns: [
        { key: "name", label: "Name" },
        { key: "labels", label: "Labels" },
        { key: "task_count", label: "Tasks", align: "end" },
      ],
      list: listLabelsets,
      createLabel: "New labelset",
      createTitle: "New labelset",
      empty: "No labelsets yet. A labelset is what annotators can apply.",
    }, labelsetRemoval),
    tasksTab.value,
  );

  if (trainingSources.value.length) {
    out.push(withRemoval(trainingTab(listTrainingSets, annotationsBlocked.value), trainingSetRemoval));
  }
  if (mlModules.value.length) out.push(withRemoval(modelsTab(modelBlocked.value), modelRemoval));
  if (publishers.value.length) out.push(publicationsTab);
  return out;
});

/**
 * What the documents about to be uploaded will be called.
 *
 * The workspace cannot ask this: it does not know a dataset is made from
 * files, which is the whole reason making one is a slot. So the name is asked
 * for here, next to the thing that produces the documents, and handed to the
 * source module through its config.
 */
const datasetName = ref("");
const defaultName = () => `Documents ${new Date().toISOString().slice(0, 10)}`;

// Remounts the upload module after a dataset is made, so the drop zone comes
// back empty rather than still showing the files that were just stored.
const uploadRevision = ref(0);

/** The source module's context, with the name the person just typed. */
function sourceEnv(): ResolveEnv {
  return { ...props.env, datasetName: datasetName.value.trim() || defaultName() };
}

function progress(row: Row): string {
  const t = row as TaskSummary;
  if (t.total === 0) return "no documents";
  if (t.done === t.total) return "complete";
  return `${t.done} of ${t.total}`;
}

const workspace = ref<{ reload(): void } | null>(null);
const removable = computed(() => tabs.value.filter((t) => t.removal));

function removed() {
  workspace.value?.reload();
  void listDatasets();
  void listLabelsets();
  if (trainingSources.value.length) void listTrainingSets();
  emit("changed");
}

function created() {
  datasetName.value = "";
  uploadRevision.value++;
  void listDatasets();
  void listLabelsets();
  if (trainingSources.value.length) void listTrainingSets();
  emit("changed");
}
</script>

<template>
  <LegalWorkspace ref="workspace" :tabs="tabs" :tab="firstTab" @created="created">
    <!-- Every tab that allows removing gets the same button in its last column. -->
    <template v-for="t in removable" :key="t.id" #[`cell-${t.id}-${REMOVE_COLUMN}`]="{ item }">
      <RemoveButton
        v-if="t.removal!.allowed?.(item) ?? true"
        :name="t.removal!.name(item)"
        :consequence="t.removal!.consequence?.(item)"
        :blocked="t.removal!.blocked?.(item)"
        :remove="() => t.removal!.remove(item)"
        @removed="removed"
      />
    </template>

    <!-- However this platform gets documents. Usually one module; a platform
         built with both upload and search shows both. -->
    <template #create-datasets="{ done }">
      <label class="name">
        Call these documents
        <input v-model="datasetName" :placeholder="defaultName()" />
      </label>

      <div v-for="s in sources" :key="s.node.id" class="pane">
        <h3>{{ s.node.label || s.manifest?.name }}</h3>
        <ModuleHost
          :env="sourceEnv()"
          :node="s.node"
          :manifest="s.manifest as Manifest"
          :revision="uploadRevision"
          @mounted="void 0"
        />
      </div>

      <div v-for="p in preparers" :key="p.node.id" class="pane">
        <h3>{{ p.node.label || p.manifest?.name }}</h3>
        <ModuleHost
          :env="sourceEnv()"
          :node="p.node"
          :manifest="p.manifest as Manifest"
          :revision="uploadRevision"
        />
      </div>

      <!-- A source module saves as it goes and has no way to say it finished,
           so this is the only thing that can. -->
      <div class="lw-actions">
        <button class="lw-primary" @click="done">Done</button>
      </div>
    </template>

    <!-- A new search: the form, then what it found in the blocks it feeds.
         The search itself is kept as it runs. -->
    <template v-for="k in keepers" :key="`create-${k.node.id}`" #[`create-${searchesTabId(k.node.id)}`]="{ done }">
      <div class="pane">
        <ModuleHost :env="env" :node="k.node" :manifest="k.manifest as Manifest" :revision="0" />
      </div>
      <SearchResults :env="env" :node-id="k.node.id" :consumers="consumersOf(k.node.id)" />
      <div class="lw-actions">
        <button class="lw-primary" @click="done">Done</button>
      </div>
    </template>

    <!-- A saved search, run again: what it finds now, in the blocks it feeds. -->
    <template v-for="k in keepers" :key="`open-${k.node.id}`" #[`open-${searchesTabId(k.node.id)}`]="{ item }">
      <SearchResults
        :key="(item as KeptRequest).id"
        :env="env"
        :node-id="k.node.id"
        :consumers="consumersOf(k.node.id)"
        :kept="item as KeptRequest"
      />
    </template>

    <template v-for="k in keepers" :key="`found-${k.node.id}`" #[`cell-${searchesTabId(k.node.id)}-found`]="{ item }">
      {{ (item as KeptRequest).found ?? "–" }}
    </template>

    <template v-for="k in keepers" :key="`run-${k.node.id}`" #[`cell-${searchesTabId(k.node.id)}-run_at`]="{ item }">
      {{ lastRun(item as KeptRequest) }}
    </template>

    <!-- A new model: the wizard, then its training, then its page. Closing
         reloads the tab, so the model shows up here. -->
    <template #create-models="{ done }">
      <div v-for="m in mlModules" :key="m.node.id" class="pane">
        <ModuleHost :env="closingEnv(done)" :node="m.node" :manifest="m.manifest as Manifest" :revision="0" />
      </div>
    </template>

    <!-- One model, opened: its scores and a box to try it on new text. -->
    <template #open-models="{ item }">
      <div v-for="m in mlModules" :key="m.node.id" class="pane">
        <ModuleHost
          :env="modelEnv(item)"
          :node="m.node"
          :manifest="m.manifest as Manifest"
          :revision="0"
          :instance-key="(item as MlModelSummary).id"
        />
      </div>
    </template>

    <template #cell-models-model_type="{ item }">
      {{ readable(item.model_type) }}
    </template>
    <template #cell-training-task_type="{ item }">
      {{ readable(item.task_type) }}
    </template>
    <template #cell-models-accuracy="{ item }">
      {{ accuracy(item) }}
    </template>

    <!-- Get annotations: training data from an annotation task or documents. -->
    <template #create-training="{ done }">
      <div v-for="t in trainingSources" :key="t.node.id" class="pane">
        <ModuleHost :env="closingEnv(done)" :node="t.node" :manifest="t.manifest as Manifest" :revision="0" />
      </div>
    </template>

    <!-- Publishing: connect a Zenodo account, then publish a dataset or model. -->
    <template #create-publications>
      <div v-for="p in publishers" :key="p.node.id" class="pane">
        <ModuleHost :env="env" :node="p.node" :manifest="p.manifest as Manifest" :revision="0" />
      </div>
    </template>

    <template #cell-publications-kind="{ item }">
      {{ kindLabel(item as PublicationSummary) }}
    </template>

    <template #cell-publications-doi="{ item }">
      <a class="doi" :href="(item as PublicationSummary).record_url" target="_blank" rel="noopener" @click.stop>
        {{ (item as PublicationSummary).doi }}
      </a>
    </template>

    <template #cell-publications-published_at="{ item }">
      {{ publishedOn(item as PublicationSummary) }}
    </template>

    <template #create-labelsets="{ done, close }">
      <NewLabelsetForm @created="done" @cancel="close" />
    </template>

    <template #create-tasks="{ done, close }">
      <NewTaskForm
        :datasets="datasets"
        :labelsets="labelsets"
        :me="me"
        @created="done"
        @cancel="close"
      />
    </template>

    <!-- Labels read better as themselves than as a list of names. -->
    <template #cell-labelsets-labels="{ item }">
      <span class="lw-chips">
        <span
          v-for="label in (item as LabelsetSummary).labels"
          :key="label.name"
          class="lw-chip"
          :style="label.color ? { background: label.color, color: 'var(--label-ink)' } : undefined"
        >
          {{ label.name }}
        </span>
      </span>
    </template>

    <template #cell-tasks-annotators="{ item }">
      <!-- Optional: switching tabs, the shell briefly renders another tab's row here. -->
      {{ (item as TaskSummary).annotators?.length }}
    </template>

    <template #cell-tasks-progress="{ item }">
      {{ progress(item) }}
    </template>

    <!-- A task, open. What it offers depends on who opened it — see OpenTask. -->
    <template #open-tasks="{ item }">
      <OpenTask
        :task="item as TaskSummary"
        :modules="taskModules"
        :env="env"
        @changed="emit('changed')"
      />
    </template>
  </LegalWorkspace>
</template>

<style scoped>
.pane {
  margin-bottom: 1rem;
  width: 100%;
}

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

h3 {
  font-size: 0.95rem;
  margin: 0 0 0.5rem;
}

.doi {
  color: var(--accent-interactive);
  font-family: var(--font-mono);
  font-size: 0.85rem;
}
</style>
