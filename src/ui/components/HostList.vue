<script setup lang="ts">
import { ref } from 'vue';

/** Editable list of hostnames (or match patterns). */
const props = defineProps<{ placeholder?: string; normalize?: (raw: string) => string | null }>();
const model = defineModel<string[]>({ required: true });
const draft = ref('');

function add() {
  const raw = draft.value.trim();
  if (!raw) return;
  let value: string | null = raw;
  if (props.normalize) value = props.normalize(raw);
  else {
    try {
      value = new URL(raw.includes('://') ? raw : `https://${raw}`).hostname;
    } catch {
      value = null;
    }
  }
  if (value && !model.value.includes(value)) model.value = [...model.value, value];
  draft.value = '';
}
</script>

<template>
  <div class="hosts">
    <ul v-if="model.length">
      <li v-for="h in model" :key="h">
        <span dir="ltr">{{ h }}</span>
        <button type="button" class="btn" @click="model = model.filter((x) => x !== h)">حذف</button>
      </li>
    </ul>
    <form @submit.prevent="add">
      <input v-model="draft" type="text" dir="ltr" :placeholder="placeholder ?? 'example.com'" />
      <button class="btn" type="submit">افزودن</button>
    </form>
  </div>
</template>

<style scoped>
.hosts {
  padding: 4px 8px 8px;
}
ul {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
}
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 4px 4px 10px;
  padding-inline: 12px 4px;
  font-size: 13.5px;
}
li + li {
  border-top: 1px solid var(--border);
}
li .btn {
  height: 26px;
  background: transparent;
  color: var(--text-2);
}
form {
  display: flex;
  gap: 8px;
}
input {
  flex: 1;
}
</style>
