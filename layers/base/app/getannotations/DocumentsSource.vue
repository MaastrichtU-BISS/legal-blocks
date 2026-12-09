<script setup lang="ts">
// Get annotations, from imported documents such as a CSV.
//
// Each Documents dataset is a table: its text and the columns it was imported
// with. The person picks what the model should learn, then which of those
// columns fills each column that task needs. A column with the same name is
// chosen to begin with, so text and label are already right when they exist;
// otherwise the first column not chosen for another.

import { computed, onMounted, ref } from "vue";
import {
  getDocumentTables,
  getTaskTypes,
  trainOnDocuments,
  type DocumentTable,
  type TaskType,
} from "../api";
import { distinctTaskTypes } from "./taskTypes";

const emit = defineEmits<{ sent: [] }>();

const tables = ref<DocumentTable[]>([]);
const taskTypes = ref<TaskType[]>([]);
const task = ref<Record<number, string>>({});
const columns = ref<Record<number, Record<string, string>>>({});
const sending = ref<number | null>(null);
const sent = ref<Record<number, string>>({});
const error = ref("");
const loading = ref(true);

const needed = (type: TaskType | undefined) => type?.required_columns ?? ["text"];
const typeOf = (t: DocumentTable) => taskTypes.value.find((x) => x.value === task.value[t.id]);

/** For each column the task needs: the same-named one, else the first not chosen yet. */
function defaults(t: DocumentTable, type: TaskType | undefined): Record<string, string> {
  const want = needed(type);
  const chosen: Record<string, string> = {};
  for (const col of want) {
    const same = t.columns.find((c) => c.toLowerCase() === col.toLowerCase());
    if (same) chosen[col] = same;
  }
  for (const col of want) {
    if (chosen[col]) continue;
    const taken = new Set([...Object.values(chosen), ...want]);
    chosen[col] = t.columns.find((c) => !taken.has(c)) ?? t.columns[0]!;
  }
  return Object.fromEntries(want.map((col) => [col, chosen[col]!]));
}

function chooseTask(t: DocumentTable, value: string) {
  task.value[t.id] = value;
  columns.value[t.id] = defaults(t, typeOf(t));
}

onMounted(async () => {
  try {
    const [docs, types] = await Promise.all([getDocumentTables(), getTaskTypes()]);
    tables.value = docs;
    taskTypes.value = distinctTaskTypes(types);
    for (const t of docs) chooseTask(t, taskTypes.value.find((x) => x.value === "classification")?.value ?? taskTypes.value[0]?.value ?? "");
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
});

async function send(t: DocumentTable) {
  sending.value = t.id;
  error.value = "";
  try {
    const { dataset } = await trainOnDocuments(t.id, task.value[t.id]!, columns.value[t.id]!);
    sent.value[t.id] = `Ready for training as “${dataset.name}”.`;
    emit("sent");
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    sending.value = null;
  }
}

const empty = computed(() => !loading.value && !error.value && !tables.value.length);
</script>

<template>
  <section class="source">
    <h3>From your documents</h3>
    <p class="muted">
      A CSV imported in Documents is one row per example. Choose what the model learns, then which
      columns hold what it needs.
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="loading" class="muted">Loading your documents…</p>
    <p v-else-if="empty" class="empty">No documents yet. Import some in the Documents tab first.</p>

    <ul v-else-if="tables.length" class="rows">
      <li v-for="t in tables" :key="t.id">
        <div class="what">
          <strong>{{ t.name }}</strong>
          <span class="muted">{{ t.rows.toLocaleString() }} rows · columns: {{ t.columns.join(", ") }}</span>
          <span v-if="sent[t.id]" class="sent" role="status">{{ sent[t.id] }}</span>
        </div>
        <div class="how">
          <label class="pick">
            <span>Learn</span>
            <select :value="task[t.id]" @change="chooseTask(t, ($event.target as HTMLSelectElement).value)">
              <option v-for="type in taskTypes" :key="type.value" :value="type.value">{{ type.label }}</option>
            </select>
          </label>
          <label v-for="col in needed(typeOf(t))" :key="col" class="pick">
            <span>{{ col }} from</span>
            <select v-model="columns[t.id]![col]">
              <option v-for="c in t.columns" :key="c" :value="c">{{ c === "text" ? "text (the document)" : c }}</option>
            </select>
          </label>
          <button type="button" class="send" :disabled="sending !== null" @click="send(t)">
            {{ sending === t.id ? "Sending…" : "Get annotations" }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.source {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

h3 {
  margin: 0;
  font-size: 1.05rem;
}

p {
  margin: 0;
}

.muted {
  color: var(--muted);
  font-size: 0.9rem;
}

.error {
  color: var(--danger);
}

.sent {
  color: var(--ink);
  font-size: 0.9rem;
}

.empty {
  padding: var(--space-md);
  border: 1px dashed var(--rule);
  border-radius: var(--radius-sm);
  color: var(--muted);
}

.rows {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
}

.rows li {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding: var(--space-sm) var(--space-md);
  border-bottom: 1px solid var(--rule);
}

.rows li:last-child {
  border-bottom: none;
}

.what {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.how {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-sm);
}

.pick {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}

select {
  font: inherit;
  font-size: 0.9rem;
  font-weight: 400;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--field-edge);
  border-radius: var(--radius-sm);
  background: var(--ground);
  color: var(--ink);
}

.send {
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  padding: 0.4rem 1rem;
  border: 1px solid var(--accent-interactive);
  border-radius: var(--radius-sm);
  background: var(--accent-interactive);
  color: var(--on-accent);
  cursor: pointer;
}

.send:disabled {
  border-color: var(--disabled-fill);
  background: var(--disabled-fill);
  color: var(--disabled-ink);
  cursor: not-allowed;
}

.send:focus-visible,
select:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
</style>
