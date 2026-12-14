<script setup lang="ts">
import Icon, { type IconName } from './Icon.vue';
/** A settings row with a toggle at the end. */
defineProps<{ label: string; hint?: string; icon?: IconName; disabled?: boolean }>();
const model = defineModel<boolean>({ required: true });
</script>

<template>
  <label class="row" :class="{ disabled }">
    <span v-if="icon" class="lead"><Icon :name="icon" :size="18" /></span>
    <span class="text">
      <span class="label">{{ label }}</span>
      <small v-if="hint">{{ hint }}</small>
    </span>
    <input v-model="model" class="toggle" type="checkbox" role="switch" :disabled="disabled" />
  </label>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 52px;
  padding: 8px 16px;
  cursor: pointer;
}
.lead {
  flex: none;
  display: grid;
  color: var(--icon);
}
.text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.label {
  font-weight: 500;
}
small {
  font-size: var(--fs-md);
  line-height: var(--lh);
  color: var(--text-2);
}
.disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
