<script setup lang="ts">
// Get annotations, from an annotation task.
//
// A document task trains text classification, a span task entity recognition.
// When annotators differ, the person chooses which label counts, and is told
// afterwards how many documents that left out and why.

import { onMounted, ref } from "vue";
import { getTrainableTasks, trainOnTask, type LabelRule, type SentTask, type TrainableTask } from "../api";

const emit = defineEmits<{ sent: [] }>();

const tasks = ref<TrainableTask[]>([]);
const rule = ref<Record<number, LabelRule>>({});
const annotator = ref<Record<number, number>>({});
const sending = ref<number | null>(null);
const result = ref<Record<number, SentTask>>({});
const error = ref("");

const RULES: { value: LabelRule; label: string }[] = [
  { value: "majority", label: "Majority vote" },
  { value: "agreement", label: "Only full agreement" },
  { value: "annotator", label: "One annotator" },
];

onMounted(async () => {
  try {
    tasks.value = await getTrainableTasks();
    for (const t of tasks.value) {
      rule.value[t.id] ??= "majority";
      annotator.value[t.id] ??= t.annotators[0]?.id ?? 0;
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
});

function learns(t: TrainableTask): string {
  return t.annotation_level === "document" ? "Text classification" : "Entity recognition";
}

function leftOut(sent: SentTask): string {
  const reasons = Object.entries(sent.skipped);
  if (!reasons.length) return `All ${sent.kept} documents went in.`;
  const total = reasons.reduce((n, [, count]) => n + count, 0);
  const why = reasons.map(([reason, count]) => `${reason} (${count})`).join(", ");
  return `${sent.kept} documents went in; ${total} left out: ${why}.`;
}

async function send(t: TrainableTask) {
  sending.value = t.id;
  error.value = "";
  try {
    const chosen = rule.value[t.id] ?? "majority";
    result.value[t.id] = await trainOnTask(t.id, chosen, chosen === "annotator" ? annotator.value[t.id] : undefined);
    emit("sent");
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    sending.value = null;
  }
}
</script>

<template>
  <section v-if="tasks.length || error" class="task-data">
    <h3>From your annotation tasks</h3>
    <p class="muted">
      A task annotated by document trains text classification; one annotated by word, sentence or paragraph trains
      entity recognition. Choose which label counts when annotators differ.
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <ul class="tables">
      <li v-for="t in tasks" :key="t.id">
        <div class="what">
          <strong>{{ t.name }}</strong>
          <span class="muted">
            {{ learns(t) }} · {{ t.documents.toLocaleString() }} documents · {{ t.done }} of {{ t.total }} assignments
            started
          </span>
          <span v-if="result[t.id]" class="sent" role="status">{{ leftOut(result[t.id]!) }}</span>
        </div>
        <div class="how">
          <label class="sr-only" :for="`rule-${t.id}`">Which label counts</label>
          <select :id="`rule-${t.id}`" v-model="rule[t.id]">
            <option v-for="r in RULES" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
          <template v-if="rule[t.id] === 'annotator'">
            <label class="sr-only" :for="`annotator-${t.id}`">Whose labels</label>
            <select :id="`annotator-${t.id}`" v-model="annotator[t.id]">
              <option v-for="a in t.annotators" :key="a.id" :value="a.id">{{ a.name }}</option>
            </select>
          </template>
          <button type="button" class="send" :disabled="sending !== null" @click="send(t)">
            {{ sending === t.id ? "Sending…" : "Get annotations" }}
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.task-data {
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

.tables {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
}

.tables li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm) var(--space-md);
  padding: var(--space-sm) var(--space-md);
  border-bottom: 1px solid var(--rule);
}

.tables li:last-child {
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
  align-items: center;
  gap: var(--space-sm);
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

.send:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

select {
  font: inherit;
  font-size: 0.9rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--field-edge);
  border-radius: var(--radius-sm);
  background: var(--ground);
  color: var(--ink);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
