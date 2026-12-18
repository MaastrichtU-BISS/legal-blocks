<script setup lang="ts">
// The question a CSV import pauses on: which column holds each row's full
// text. Mounted once by the platform; shown while an import is asking.

import { ref, watch } from "vue";
import { columnQuestion } from "../sources/columnPrompt";

const chosen = ref("");
watch(columnQuestion, (q) => {
  if (q) chosen.value = q.preset;
});

const preview = (text: string | undefined) => {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  return t.length > 70 ? `${t.slice(0, 70)}…` : t || "(empty)";
};
</script>

<template>
  <div v-if="columnQuestion" class="overlay lb-ui">
    <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="column-title">
      <h2 id="column-title">Which column is the text?</h2>
      <p class="muted">
        {{ columnQuestion.file }} becomes one document per row. Choose the column that holds each
        row's full text; the others are kept with it, for labels and training.
      </p>
      <fieldset>
        <legend class="sr-only">Text column</legend>
        <label v-for="c in columnQuestion.columns" :key="c" class="option" :class="{ on: chosen === c }">
          <input v-model="chosen" type="radio" name="text-column" :value="c" />
          <span class="name">{{ c }}</span>
          <span class="sample">{{ preview(columnQuestion.sample[c]) }}</span>
        </label>
      </fieldset>
      <div class="actions">
        <button type="button" @click="columnQuestion.cancel()">Cancel</button>
        <button type="button" class="primary" :disabled="!chosen" @click="columnQuestion.answer(chosen)">
          Use {{ chosen || "this column" }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-md);
  background: rgb(15 17 21 / 0.55);
}

.dialog {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: min(36rem, 100%);
  max-height: 100%;
  overflow: auto;
  padding: var(--space-lg);
  border: 1px solid var(--rule);
  border-radius: var(--radius-lg);
  background: var(--ground);
  color: var(--ink);
  font-family: var(--font-body);
}

h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.25rem;
}

p {
  margin: 0;
}

.muted {
  color: var(--muted);
  font-size: 0.9rem;
}

fieldset {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  margin: 0;
  padding: 0;
  border: 0;
}

.option {
  display: grid;
  grid-template-columns: auto minmax(6rem, max-content) 1fr;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-sm);
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.option.on {
  border-color: var(--accent-interactive);
  box-shadow: 0 0 0 1px var(--accent-interactive);
}

.option input {
  accent-color: var(--accent-interactive);
}

.name {
  font-weight: 600;
  font-family: var(--font-mono);
  font-size: 0.85rem;
}

.sample {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--muted);
  font-size: 0.85rem;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
