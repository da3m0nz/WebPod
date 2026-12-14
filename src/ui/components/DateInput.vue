<script setup lang="ts">
import { ref, watch } from 'vue';
import { CAL_NAMES, Cal, MONTHS, fromDay, toDay, type Ymd } from '@/shared/calendar';
import { toLatinDigits } from '@/shared/numbers';

/** A date as day, month and year in a chosen calendar; the model is a Julian day number (0 while the date is not valid). */
const props = defineProps<{ label: string; fixedCal?: Cal }>();
const day = defineModel<number>({ required: true });
const cal = defineModel<Cal>('cal', { default: Cal.Jalali });

const parts = ref<{ y: string; m: number; d: string }>({ y: '', m: 1, d: '' });

function load() {
  const t = day.value ? fromDay(cal.value, day.value) : null;
  if (t) parts.value = { y: String(t.y), m: t.m, d: String(t.d) };
}
load();
watch(cal, load);
watch(day, (j) => {
  const t = j ? fromDay(cal.value, j) : null;
  if (t && (String(t.y) !== toLatinDigits(parts.value.y) || t.m !== parts.value.m || String(t.d) !== toLatinDigits(parts.value.d))) load();
});
watch(
  parts,
  (p) => {
    const t: Ymd = { y: Number(toLatinDigits(p.y)), m: p.m, d: Number(toLatinDigits(p.d)) };
    day.value = toDay(cal.value, t);
  },
  { deep: true },
);
const id = `d${Math.random().toString(36).slice(2, 8)}`;
</script>

<template>
  <fieldset class="date">
    <legend>{{ props.label }}</legend>
    <div class="row">
      <input :id="`${id}-d`" v-model="parts.d" type="text" inputmode="numeric" class="num" aria-label="روز" placeholder="روز" />
      <select v-model="parts.m" aria-label="ماه">
        <option v-for="(name, i) in MONTHS[cal]" :key="i" :value="i + 1">{{ name }}</option>
      </select>
      <input v-model="parts.y" type="text" inputmode="numeric" class="num year" aria-label="سال" placeholder="سال" />
      <select v-if="fixedCal === undefined" v-model="cal" aria-label="تقویم" class="cal">
        <option v-for="(name, i) in CAL_NAMES" :key="i" :value="i">{{ name }}</option>
      </select>
    </div>
  </fieldset>
</template>

<style scoped>
.date {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
legend {
  padding: 0;
  margin-bottom: 6px;
  font-size: var(--fs-sm);
  color: var(--text-2);
}
.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.num {
  width: 72px;
  text-align: center;
}
.year {
  width: 92px;
}
select {
  min-width: 128px;
}
.cal {
  min-width: 96px;
}
</style>
