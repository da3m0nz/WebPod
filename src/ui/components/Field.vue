<script setup lang="ts">
import Icon, { type IconName } from './Icon.vue';
/** A settings row: label (and optional hint) at the start, its control at the end. */
defineProps<{ label: string; hint?: string; icon?: IconName; stack?: boolean }>();
</script>

<template>
  <div class="field" :class="{ stack }">
    <span v-if="icon" class="lead"><Icon :name="icon" :size="18" /></span>
    <div class="text">
      <span class="label">{{ label }}</span>
      <small v-if="hint">{{ hint }}</small>
    </div>
    <div class="control"><slot /></div>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 52px;
  padding: 8px 16px;
}
.field.stack {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding-block: 12px;
}
.lead {
  flex: none;
  display: grid;
  color: var(--icon);
}
.text {
  flex: 1;
  min-width: 0;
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
.control {
  display: flex;
  align-items: center;
  gap: 8px;
}
.control :deep(select),
.control :deep(input[type='text']),
.control :deep(input[type='url']),
.control :deep(input[type='password']) {
  min-width: 220px;
}
.stack .control :deep(*) {
  flex: 1;
}
</style>
