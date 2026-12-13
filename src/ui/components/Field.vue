<script setup lang="ts">
/** One settings row: label (and optional hint) on the start side, control on the end side. */
defineProps<{ label: string; hint?: string }>();
</script>

<template>
  <div class="field">
    <div class="text">
      <span>{{ label }}</span>
      <small v-if="hint">{{ hint }}</small>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  padding: 4px 8px;
}
.text {
  display: flex;
  flex-direction: column;
}
small {
  font-size: 12.5px;
  line-height: 18px;
  color: var(--text-2);
}
</style>
