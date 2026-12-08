<script setup lang="ts">
// Test mode's "Acting as": pick who this page is, or make up somebody new to
// show how work moves between people. Without sign-in nothing proves who
// anyone is, and the banner beside this says so.

import { ref } from "vue";
import { addPerson, type User } from "../api";

defineProps<{ users: User[] }>();
const chosen = defineModel<number>({ required: true });
const emit = defineEmits<{ added: [person: User] }>();

const adding = ref(false);
const name = ref("");
const error = ref("");

function label(u: User): string {
  if (u.role !== "admin") return u.name || u.email;
  return u.name.toLowerCase() === "owner" ? "Owner" : `${u.name} (owner)`;
}

async function add() {
  error.value = "";
  try {
    const person = await addPerson(name.value);
    name.value = "";
    adding.value = false;
    emit("added", person);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}
</script>

<template>
  <div class="acting">
    <label>
      Acting as
      <select v-model.number="chosen">
        <option v-for="u in users" :key="u.id" :value="u.id">
          {{ label(u) }}
        </option>
      </select>
    </label>
    <form v-if="adding" class="add" @submit.prevent="add">
      <input v-model="name" placeholder="Name, e.g. Student 1" aria-label="New person's name" autofocus />
      <button type="submit">Add</button>
      <button type="button" @click="adding = false">Cancel</button>
    </form>
    <button v-else type="button" @click="adding = true">Add a person</button>
    <span v-if="error" class="error" role="alert">{{ error }}</span>
  </div>
</template>

<style scoped>
.acting,
.add,
label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}

label {
  color: var(--muted);
  white-space: nowrap;
}

select,
input {
  width: auto;
}

.error {
  color: var(--danger);
  font-size: 0.85rem;
}
</style>
