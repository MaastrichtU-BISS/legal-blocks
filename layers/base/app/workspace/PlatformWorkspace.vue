<script setup lang="ts">
// This platform's workspace.
//
// vue-legal-workspace draws tabs and tables and knows nothing else. This file
// fills them in: which tabs there are (tabs/), what goes in each window, and
// what opening a row means. The design decides which blocks exist (design.ts);
// the people using the platform decide which tasks. This is where they meet.

import { computed, ref } from "vue";
import { LegalWorkspace } from "vue-legal-workspace";
import "../assets/shell.css";

import type { ResolveEnv } from "../runtime/resolve";
import { signedInId } from "../api";
import type { KeptRequest, LabelsetSummary, MlModelSummary, PublicationSummary, TaskSummary, TrainingSet } from "../api";
import RemoveButton from "../components/RemoveButton.vue";
import AddDocuments from "./AddDocuments.vue";
import BlockPanes from "./BlockPanes.vue";
import { readDesign } from "./design";
import DoiLink from "./DoiLink.vue";
import LabelChips from "./LabelChips.vue";
import NewLabelsetForm from "./NewLabelsetForm.vue";
import NewSearch from "./NewSearch.vue";
import NewTaskForm from "./NewTaskForm.vue";
import OpenTask from "./OpenTask.vue";
import SearchResults from "./SearchResults.vue";
import { useLists } from "./useLists";
import { firstTab, workspaceTabs } from "./tabs";
import { accuracy } from "./tabs/models";
import { kindLabel, publishedOn } from "./tabs/publications";
import { readable } from "./tabs/readable";
import { REMOVE_COLUMN } from "./tabs/removal";
import { lastRun, searchesTabId } from "./tabs/searches";
import { progress } from "./tabs/tasks";

const props = defineProps<{
  env: ResolveEnv;
  /** The current person's address, for adding themselves to a task. */
  myEmail?: string;
}>();
const emit = defineEmits<{ changed: [] }>();

const design = computed(() => readDesign(props.env.pipeline, props.env.registry));
const lists = useLists(design.value.trainingSources.length > 0);

const myId = ref<number>();
void signedInId().then((id) => (myId.value = id));

const tabs = computed(() => workspaceTabs(design.value, { ...lists, counts: lists.counts.value, me: () => myId.value }));
const removable = computed(() => tabs.value.filter((t) => t.removal));

/** A module's context in a window it can close: when it is finished, so is the window. */
const closing = (done: () => void): ResolveEnv => ({ ...props.env, finished: done });
const openedAt = (item: { id: string | number }): ResolveEnv => ({ ...props.env, itemId: String(item.id) });

const workspace = ref<{ reload(): void }>();

/** Something was made or removed: every list, and whoever is listening, may have changed. */
function changed() {
  lists.refresh();
  emit("changed");
}

function removed() {
  workspace.value?.reload();
  changed();
}
</script>

<template>
  <LegalWorkspace ref="workspace" :tabs="tabs" :tab="firstTab(design)" @created="changed">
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

    <!-- Searches: one tab per search block. -->
    <template v-for="k in design.keepers" :key="`create-${k.node.id}`" #[`create-${searchesTabId(k.node.id)}`]="{ done }">
      <NewSearch :env="env" :search="k" :consumers="design.consumersOf(k.node.id)" @done="done" />
    </template>
    <!-- A saved search, run again: what it finds now, in the blocks it feeds. -->
    <template v-for="k in design.keepers" :key="`open-${k.node.id}`" #[`open-${searchesTabId(k.node.id)}`]="{ item }">
      <SearchResults
        :key="item.id"
        :env="env"
        :node-id="k.node.id"
        :consumers="design.consumersOf(k.node.id)"
        :kept="item as KeptRequest"
      />
    </template>
    <template v-for="k in design.keepers" :key="`found-${k.node.id}`" #[`cell-${searchesTabId(k.node.id)}-found`]="{ item }">
      {{ (item as KeptRequest).found ?? "–" }}
    </template>
    <template v-for="k in design.keepers" :key="`run-${k.node.id}`" #[`cell-${searchesTabId(k.node.id)}-run_at`]="{ item }">
      {{ lastRun(item as KeptRequest) }}
    </template>

    <!-- Documents -->
    <template #create-datasets="{ done }">
      <AddDocuments :env="env" :blocks="[...design.sources, ...design.preparers]" @done="done" />
    </template>

    <!-- Labels -->
    <template #create-labelsets="{ done, close }">
      <NewLabelsetForm @created="done" @cancel="close" />
    </template>
    <template #cell-labelsets-labels="{ item }">
      <LabelChips :labels="(item as LabelsetSummary).labels" />
    </template>

    <!-- Tasks. An open task offers what its viewer can do with it: see OpenTask. -->
    <template #create-tasks="{ done, close }">
      <NewTaskForm
        :datasets="lists.datasets.value"
        :labelsets="lists.labelsets.value"
        :me="myEmail"
        @created="done"
        @cancel="close"
      />
    </template>
    <template #open-tasks="{ item }">
      <OpenTask :task="item as TaskSummary" :modules="design.taskModules" :env="env" @changed="emit('changed')" />
    </template>
    <template #cell-tasks-annotators="{ item }">
      <!-- Optional: switching tabs, the shell briefly renders another tab's row here. -->
      {{ (item as TaskSummary).annotators?.length }}
    </template>
    <template #cell-tasks-progress="{ item }">
      {{ progress(item as TaskSummary) }}
    </template>

    <!-- Training data: Get annotations closes its window once a table is made. -->
    <template #create-training="{ done }">
      <BlockPanes :blocks="design.trainingSources" :env="closing(done)" />
    </template>
    <template #cell-training-task_type="{ item }">
      {{ readable((item as TrainingSet).task_type) }}
    </template>

    <!-- Models: a new one goes wizard, training, then its page; an opened one is its page. -->
    <template #create-models="{ done }">
      <BlockPanes :blocks="design.mlModules" :env="closing(done)" />
    </template>
    <template #open-models="{ item }">
      <BlockPanes :blocks="design.mlModules" :env="openedAt(item)" :instance-key="item.id" />
    </template>
    <template #cell-models-model_type="{ item }">
      {{ readable((item as MlModelSummary).model_type) }}
    </template>
    <template #cell-models-accuracy="{ item }">
      {{ accuracy(item as MlModelSummary) }}
    </template>

    <!-- Publications: connect a Zenodo account, then publish a dataset or model. -->
    <template #create-publications>
      <BlockPanes :blocks="design.publishers" :env="env" />
    </template>
    <template #cell-publications-kind="{ item }">
      {{ kindLabel(item as PublicationSummary) }}
    </template>
    <template #cell-publications-doi="{ item }">
      <DoiLink :publication="item as PublicationSummary" />
    </template>
    <template #cell-publications-published_at="{ item }">
      {{ publishedOn(item as PublicationSummary) }}
    </template>
  </LegalWorkspace>
</template>
