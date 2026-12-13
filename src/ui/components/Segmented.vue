<script setup lang="ts" generic="T extends string">
import Icon, { type IconName } from './Icon.vue';

/** A segmented control for a few mutually exclusive choices. */
defineProps<{ options: readonly { value: T; label: string; icon?: IconName }[]; label: string }>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div class="seg" role="radiogroup" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      role="radio"
      :aria-checked="model === o.value"
      @click="model = o.value"
    >
      <Icon v-if="o.icon" :name="o.icon" :size="16" />
      {{ o.label }}
    </button>
  </div>
</template>

<style scoped>
.seg {
  flex: none;
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: var(--r-md);
  background: var(--hover);
}
button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-md);
  white-space: nowrap;
  cursor: pointer;
}
button[aria-checked='true'] {
  background: var(--grad);
  color: var(--on-accent);
  font-weight: 600;
  box-shadow: 0 6px 14px -8px var(--accent);
}
</style>
