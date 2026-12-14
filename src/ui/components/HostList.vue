<script setup lang="ts">
import { ref } from 'vue';
import Icon from './Icon.vue';

/** Editable list of hostnames (or match patterns). */
const props = defineProps<{ placeholder?: string; normalize?: (raw: string) => string | null; empty?: string }>();
const model = defineModel<string[]>({ required: true });
const draft = ref('');
const invalid = ref(false);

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
  invalid.value = !value;
  if (!value) return;
  if (!model.value.includes(value)) model.value = [...model.value, value];
  draft.value = '';
}
</script>

<template>
  <div class="hosts">
    <form @submit.prevent="add">
      <input v-model="draft" type="text" dir="ltr" :placeholder="placeholder ?? 'example.com'" :aria-invalid="invalid" />
      <button class="btn soft" type="submit"><Icon name="plus" :size="16" />افزودن</button>
    </form>
    <p v-if="invalid" class="error">این نشانی معتبر نیست.</p>
    <ul v-if="model.length">
      <li v-for="h in model" :key="h">
        <Icon name="globe" :size="16" />
        <span dir="ltr">{{ h }}</span>
        <button type="button" class="icon-btn" :aria-label="`حذف ${h}`" @click="model = model.filter((x) => x !== h)">
          <Icon name="x" :size="16" />
        </button>
      </li>
    </ul>
    <p v-else-if="empty" class="muted empty">{{ empty }}</p>
  </div>
</template>

<style scoped>
.hosts {
  padding: 16px;
}
form {
  display: flex;
  gap: 8px;
}
input {
  flex: 1;
}
ul {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
li {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 42px;
  padding-inline: 12px 4px;
  border-radius: var(--r-md);
  background: var(--surface-2);
  border: 1px solid var(--border);
  color: var(--text-2);
}
li span {
  flex: 1;
  color: var(--text);
  font-size: var(--fs-base);
  text-align: start;
}
.icon-btn {
  width: 32px;
  height: 32px;
}
.error {
  margin: 8px 0 0;
  color: var(--danger);
  font-size: var(--fs-md);
}
.empty {
  margin: 12px 0 0;
}
</style>
