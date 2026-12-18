<script setup lang="ts">
// The composer: pick modules, arrange them, export.
//
// This file is the shell. What may go into a platform lives in
// usePlatformDraft; how it looks lives in the components it composes. Keeping
// the rules out of the screens is what makes them followable by reading: "can
// this module be added" is a question about a platform, not about a column.

import { computed, provide, ref, toRef } from "vue";
import type { Link, Manifest, Registry } from "@legal-blocks/manifest";
import { BLOCK_LOOK, blockLook } from "../composables/blockLook";
import { useExport } from "../composables/useExport";
import { useKeys } from "../composables/useKeys";
import type { Project } from "../composables/projects/store";
import { useSavedBoard } from "../composables/projects/useSavedBoard";
import { usePlatformDraft, type Point } from "../composables/usePlatformDraft";
import BlueprintModal from "./BlueprintModal.vue";
import Board from "./board/Board.vue";
import ComposerHeader from "./ComposerHeader.vue";
import ExportProblems from "./ExportProblems.vue";
import ModulePalette from "./ModulePalette.vue";
import StepSettings from "./StepSettings.vue";

const props = defineProps<{ registry: Registry; project: Project }>();
const emit = defineEmits<{ back: []; docs: [] }>();

const look = computed(() => blockLook(props.registry));
provide(BLOCK_LOOK, { colourOf: (id) => look.value.colourOf(id), studsOf: (t) => look.value.studsOf(t) });

const draft = usePlatformDraft(toRef(props, "registry"), props.project);
const { pipeline, selected, problem, steps, links, signInAt, missing } = draft;
const { saveProblem } = useSavedBoard(props.project.id, pipeline, signInAt, props.registry);

const exporting = useExport(pipeline, missing, problem);

const modules = computed(() => Object.values(props.registry.modules).sort((a, b) => a.name.localeCompare(b.name)));
const selectedStep = computed(() => steps.value.find((s) => s.node.id === selected.value));

const blueprintOpen = ref(false);

/** The blueprint's picks become the board, after asking if that replaces work. */
function fromBlueprint(chosen: Manifest[], login: boolean, chosenLinks: Link[], at: Map<string, Point>) {
  const replacing = steps.value.length > 0 || pipeline.value.login;
  if (replacing && !confirm("Replace what is on the board with this design?")) return;
  draft.adopt(chosen, login, chosenLinks, at);
  exporting.reset();
  blueprintOpen.value = false;
}

function addLogin(at: Point) {
  pipeline.value.login = true;
  signInAt.value = at;
}

useKeys((e) => {
  if (e.key === "Escape") {
    selected.value = null;
    e.preventDefault();
  }
  const exportShortcut = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "e";
  if (exportShortcut && steps.value.length > 0) {
    void exporting.run();
    e.preventDefault();
  }
});
</script>

<template>
  <div class="app lb-ui">
    <ComposerHeader
      :name="pipeline.name"
      :status="exporting.status.value"
      :can-export="steps.length > 0"
      @back="emit('back')"
      @docs="emit('docs')"
      @start-over="draft.startOver"
      @export="exporting.run"
    />
    <ExportProblems :problem="saveProblem || problem" :missing="exporting.showMissing.value ? missing : []" />

    <div class="columns">
      <ModulePalette
        :modules="modules"
        :login="!!pipeline.login"
        :on-board="draft.onBoard"
        @add="draft.insert"
        @add-login="pipeline.login = true"
        @blueprint="blueprintOpen = true"
      />

      <Board
        :steps="steps"
        :links="links"
        :selected="selected"
        :login="!!pipeline.login"
        :sign-in-at="signInAt"
        :fits="draft.fits"
        :adapters-for="draft.adaptersFor"
        @insert="(id, at) => draft.insert(registry.modules[id]!, at)"
        @move="draft.moveTo"
        @connect="draft.connect"
        @disconnect="draft.disconnect"
        @insert-between="draft.insertBetween"
        @add-login="addLogin"
        @move-login="signInAt = $event"
        @remove-login="pipeline.login = false"
        @select="selected = $event"
        @remove="draft.remove"
      />

      <StepSettings :step="selectedStep" />
    </div>
    <BlueprintModal v-if="blueprintOpen" :registry="registry" @close="blueprintOpen = false" @choose="fromBlueprint" />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  font-family: var(--font-body);
  background: var(--ground);
  color: var(--ink);
}

.columns {
  display: grid;
  grid-template-columns: 20rem 1fr 20rem;
  flex: 1;
  min-height: 0;
}

@media (max-width: 1024px) {
  .columns {
    grid-template-columns: 1fr;
  }
}
</style>
