<script setup lang="ts">
// An exported platform: a header, and the workspace below it.
//
// There is nothing here about annotation or metrics: the blocks come from
// pipeline.json and the modules from the registry, which is what makes this
// the same code for every platform the composer can produce.

import { computed, ref, watch } from "vue";
import ThemeToggle from "@base/components/ThemeToggle.vue";
import PlatformWorkspace from "../workspace/PlatformWorkspace.vue";
import ActingAs from "./ActingAs.vue";
import TestModeBanner from "./TestModeBanner.vue";
import type { ResolveEnv } from "./resolve";
import type { Pipeline, Registry } from "@legal-blocks/manifest";
import { actAs, getUsers, type User } from "../api";

const props = defineProps<{
  pipeline: Pipeline;
  registry: Registry;
  /** Whoever signed in, when the platform asks people to. */
  account?: User;
}>();

/**
 * Who is using the platform: the signed-in account, or, with no sign-in, the
 * person picked in Acting as. Either way a real row in the users table, so
 * everything downstream keys off the same id.
 */
const ANNOTATOR_KEY = "legal-blocks:user";
const users = ref<User[]>([]);
const annotator = ref(props.account?.id ?? (Number(localStorage.getItem(ANNOTATOR_KEY)) || 0));
watch(annotator, (value) => localStorage.setItem(ANNOTATOR_KEY, String(value)));

/** No sign-in: a platform for trying out, where the page picks who it acts as. */
const testMode = computed(() => !props.account);
if (testMode.value && annotator.value > 0) actAs(annotator.value);
watch(annotator, (id) => {
  if (testMode.value && id > 0) actAs(id);
});

/** The current identity's address, so they can add themselves to a task. */
const me = computed(
  () => props.account?.email ?? users.value.find((u) => u.id === annotator.value)?.email,
);

/** Everybody Acting as can pick from. With sign-in there is no picking. */
async function loadUsers() {
  if (props.account) return;
  users.value = await getUsers();
  if (!users.value.some((u) => u.id === annotator.value)) {
    // The owner first: they are who set the platform up.
    annotator.value = (users.value.find((u) => u.role === "admin") ?? users.value[0])?.id ?? 0;
  }
}

function added(person: User) {
  users.value = [...users.value, person];
  annotator.value = person.id;
}

void loadUsers();

// The workspace's views redraw themselves (each tab reloads its list, a
// search's consumers follow searchesRun), so there is nothing to bump here.
const env = computed<ResolveEnv>(() => ({
  pipeline: props.pipeline,
  registry: props.registry,
  annotator: annotator.value,
  refresh: () => {},
}));
</script>

<template>
  <div class="app">
    <!-- lb-ui goes on the header, not on .app: the shell's control styling
         must not reach the module mounted below it. -->
    <header class="lb-ui">
      <strong>{{ pipeline.name }}</strong>
      <ActingAs v-if="testMode" v-model="annotator" :users="users" @added="added" />

      <ThemeToggle />
      <slot name="account" />
    </header>
    <TestModeBanner v-if="testMode" />

    <!-- Keyed on who is acting, so every tab lists that person's things. -->
    <PlatformWorkspace
      :key="testMode ? annotator : 0"
      :env="env"
      :pipeline="pipeline"
      :registry="registry"
      :me="me"
      @changed="loadUsers()"
    />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

header {
  display: flex;
  align-items: center;
  gap: var(--space-md, 1rem);
  padding: var(--space-sm, 0.5rem) var(--space-md, 1rem);
  border-bottom: 1px solid var(--rule);
  background: var(--surface);
  flex-wrap: wrap;
  font-family: var(--font-body);
}

</style>
