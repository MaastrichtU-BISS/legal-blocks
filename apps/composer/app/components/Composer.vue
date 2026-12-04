<script setup lang="ts">
// The composer: pick modules, arrange them, export.
//
// This file is the shell. What may go into a platform lives in
// usePlatformDraft; how it looks lives in the components beside it. Keeping the
// rules out of the screens is what makes them followable by reading: "can this
// module be added" is a question about a platform, not about a column.

import { computed, onBeforeUnmount, onMounted, provide, ref, toRef } from "vue";
import ConfigForm from "./ConfigForm.vue";
import ModulePalette from "./ModulePalette.vue";
import Board from "./Board.vue";
import BlueprintModal from "./BlueprintModal.vue";
import { usePlatformDraft, type Point } from "../composables/usePlatformDraft";
import { BLOCK_LOOK, blockLook } from "../composables/blockLook";
import ThemeToggle from "@base/components/ThemeToggle.vue";
import { exportPipeline } from "@base/api";
import type { Kind, Link, Manifest, Registry } from "@legal-blocks/manifest";
import { appliesIn as fieldAppliesIn } from "@legal-blocks/manifest";
import { fieldShown } from "@legal-blocks/manifest";

const props = defineProps<{ registry: Registry; initialName?: string }>();

const look = computed(() => blockLook(props.registry));
provide(BLOCK_LOOK, { colourOf: (id) => look.value.colourOf(id), studsOf: (t) => look.value.studsOf(t) });

const emit = defineEmits<{ back: []; docs: [] }>();

const {
  pipeline,
  selected,
  problem,
  kind,
  stored,
  steps,
  links,
  signInAt,
  missing,
  fits,
  adaptersFor,
  onBoard,
  insert,
  moveTo,
  remove,
  connect,
  disconnect,
  insertBetween,
  adopt,
  toggleStorage,
  startOver,
} = usePlatformDraft(toRef(props, "registry"));

if (props.initialName) pipeline.value.name = props.initialName;

const status = ref("");
const blueprint = ref(false);

/** The blueprint's picks become the board, after asking if that replaces work. */
function fromBlueprint(chosen: Manifest[], login: boolean, chosenKind: Kind, links: Link[], at: Map<string, Point>) {
  if ((steps.value.length || pipeline.value.login) && !confirm("Replace what is on the board with this design?")) return;
  adopt(chosen, login, chosenKind, links, at);
  triedExport.value = false;
  blueprint.value = false;
}

/**
 * Whether to show what keeps the board from exporting. Not while arranging:
 * a half-built board is not a mistake. From the first try to export until
 * everything joins up again, it is shown and kept current.
 */
const triedExport = ref(false);
const showMissing = computed(() => triedExport.value && missing.value.length > 0);

// Keyboard shortcuts for the composer shell.
function onKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
  if (e.key === "Escape") {
    selected.value = null;
    e.preventDefault();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "e") {
    if (steps.value.length > 0) {
      doExport();
      e.preventDefault();
    }
    return;
  }
}

onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));

const modules = computed(() =>
  Object.values(props.registry.modules).sort((a, b) => a.name.localeCompare(b.name)),
);

const selectedStep = computed(() => steps.value.find((s) => s.node.id === selected.value));

/**
 * Settings the composer owns in this mode; the rest belong to runtime users.
 * Of those, only the ones the step's other choices have not ruled out — the
 * template picker only in guided mode, say.
 */
const settingsFields = computed(() => {
  const all = (selectedStep.value?.manifest?.config ?? []).filter((f) =>
    fieldAppliesIn(f, kind.value),
  );
  const config = selectedStep.value?.node.config ?? {};
  return all.filter((f) => fieldShown(f, all, config));
});

async function doExport() {
  problem.value = "";
  triedExport.value = true;
  if (missing.value.length) {
    status.value = "";
    return;
  }
  status.value = "Building…";
  try {
    await exportPipeline(pipeline.value);
    status.value = "Downloaded.";
  } catch (e) {
    problem.value = e instanceof Error ? e.message : String(e);
    status.value = "";
  }
}
</script>

<template>
  <div class="app lb-ui">
    <header>
      <nav class="top-nav">
        <button class="nav-link" @click="emit('back')">Projects</button>
        <button class="nav-link" @click="emit('docs')">Docs</button>
      </nav>
      <span class="platform-name">{{ pipeline.name || "Untitled platform" }}</span>

      <div class="row modes">
        <button @click="blueprint = true">Build from blueprint</button>
        <span class="muted">{{ stored ? "With database" : "Without database" }}</span>
        <button :class="{ primary: !stored }" @click="toggleStorage">
          {{ stored ? "Remove database" : "Add database" }}
        </button>
        <button @click="startOver">Start over</button>
      </div>

      <div class="row">
        <span v-if="status" class="muted">{{ status }}</span>
        <button
          class="primary"
          :disabled="steps.length === 0"
          @click="doExport"
        >
          Export platform
        </button>
        <ThemeToggle />
      </div>
    </header>

    <p v-if="problem" class="error pad">{{ problem }}</p>
    <div v-if="showMissing" class="error pad missing" role="alert">
      <p class="missing-head">Not ready to export yet:</p>
      <p v-for="m in missing" :key="m">{{ m }}</p>
    </div>

    <div class="columns">
      <ModulePalette
        :modules="modules"
        :login="!!pipeline.login"
        :on-board="onBoard"
        @add="insert"
        @add-login="pipeline.login = true"
      />

      <Board
        :steps="steps"
        :links="links"
        :selected="selected"
        :stored="stored"
        :login="!!pipeline.login"
        :sign-in-at="signInAt"
        :fits="fits"
        :adapters-for="adaptersFor"
        @insert="(id, at) => insert(registry.modules[id]!, at)"
        @move="moveTo"
        @connect="connect"
        @disconnect="disconnect"
        @insert-between="insertBetween"
        @add-login="(at) => { pipeline.login = true; signInAt = at; }"
        @move-login="signInAt = $event"
        @remove-login="pipeline.login = false"
        @select="selected = $event"
        @remove="remove"
      />

      <section class="settings">
        <h2>Settings</h2>
        <template v-if="selectedStep?.manifest">
          <label class="field">
            <span>Step name</span>
            <input v-model="selectedStep.node.label" />
          </label>
          <!-- ConfigForm says so itself when there is nothing to show. -->
          <ConfigForm
            :fields="settingsFields"
            :model-value="selectedStep.node.config ?? {}"
            @update:model-value="selectedStep.node.config = $event"
          />
        </template>
        <p v-else class="muted small">Select a step to configure it.</p>
      </section>
    </div>
    <BlueprintModal v-if="blueprint" :registry="registry" @close="blueprint = false" @choose="fromBlueprint" />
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

header {
  display: flex;
  align-items: center;
  gap: var(--space-md, 1rem);
  padding: var(--space-sm, 0.6rem) var(--space-md, 1rem);
  border-bottom: 1px solid var(--rule);
  background: var(--surface);
  flex-wrap: wrap;
}

.top-nav {
  display: flex;
  align-items: center;
  gap: var(--space-xs, 4px);
}

.top-nav .nav-link {
  background: transparent;
  border: 0;
  font-family: var(--font-body);
  font-weight: 600;
  font-size: 13px;
  color: var(--ink);
  cursor: pointer;
  padding: 8px;
  border-radius: var(--radius-sm, 8px);
  box-shadow: none;
}

.top-nav .nav-link:hover {
  background: var(--ground);
  color: var(--accent-interactive);
}

header strong {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 18px;
  color: var(--ink);
}

.platform-name {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 16px;
  color: var(--ink);
}

.modes {
  margin-left: auto;
  font-family: var(--font-body);
  font-size: 13px;
  color: var(--muted);
}

.modes button {
  padding: 8px 12px;
  font-size: 13px;
  white-space: nowrap;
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
  .settings {
    border-left: 0;
    border-top: 1px solid var(--rule);
  }
}

.settings {
  padding: var(--space-md, 1rem);
  overflow: auto;
}

.settings {
  background: var(--surface);
  border-left: 1px solid var(--rule);
}

h2 {
  font-family: var(--font-body);
  font-size: 13px;
  color: var(--muted);
  margin: 0 0 var(--space-md, 0.8rem);
  font-weight: 600;
}

.empty {
  max-width: 26rem;
  line-height: 1.5;
  align-self: flex-start;
  color: var(--muted);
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

.missing {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.missing p {
  margin: 0;
}

.missing-head {
  font-weight: 600;
}
</style>
