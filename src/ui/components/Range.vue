<script setup lang="ts">
import { computed } from 'vue';

/** A slider with its value shown beside it; the track fills up to the value. */
const props = defineProps<{ min: number; max: number; step: number; label: string; format?: (v: number) => string }>();
const model = defineModel<number>({ required: true });
const fill = computed(() => `${((model.value - props.min) / (props.max - props.min)) * 100}%`);
const shown = computed(() => (props.format ? props.format(model.value) : model.value.toLocaleString('fa')));
</script>

<template>
  <span class="range">
    <input v-model.number="model" type="range" :min="min" :max="max" :step="step" :aria-label="label" :style="{ '--fill': fill }" />
    <output>{{ shown }}</output>
  </span>
</template>

<style scoped>
.range {
  display: flex;
  align-items: center;
  gap: 12px;
}
input {
  flex: 0 1 200px;
  width: 200px;
  min-width: 0;
}
output {
  min-width: 44px;
  padding: 2px 8px;
  border-radius: var(--r-sm);
  background: var(--surface-2);
  border: 1px solid var(--border);
  font-size: var(--fs-md);
  font-variant-numeric: tabular-nums;
  text-align: center;
}
</style>
