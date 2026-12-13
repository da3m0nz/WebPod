<script setup lang="ts">
defineProps<{ label: string; disabled?: boolean }>();
const model = defineModel<boolean>({ required: true });
</script>

<template>
  <label class="row" :class="{ disabled }">
    <span>{{ label }}</span>
    <input v-model="model" type="checkbox" role="switch" :disabled="disabled" />
  </label>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 32px;
  padding: 0 8px;
  border-radius: 8px;
  cursor: pointer;
}
.row:hover {
  background: var(--hover);
}
.disabled {
  opacity: 0.5;
  cursor: default;
}
input {
  appearance: none;
  flex: none;
  width: 28px;
  height: 16px;
  margin: 0;
  border-radius: 999px;
  background: var(--border);
  position: relative;
  cursor: inherit;
  transition: background 0.15s;
}
input::after {
  content: '';
  position: absolute;
  top: 2px;
  inset-inline-start: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  transition: inset-inline-start 0.15s;
}
input:checked {
  background: var(--primary);
}
input:checked::after {
  inset-inline-start: 14px;
  background: var(--on-primary);
}
</style>
