<script setup lang="ts">
import { computed } from 'vue';
import { SITES } from '@/modules/rtl/sites';
import Icon, { type IconName } from './Icon.vue';

/** One group of built-in sites as toggle chips, with an "x of y on" count. */
const props = defineProps<{ title: string; keys: readonly string[]; disabled?: boolean; icon?: IconName }>();
const model = defineModel<Record<string, boolean>>({ required: true });

const on = (k: string) => model.value[k] !== false;
const count = computed(() => props.keys.filter(on).length);
const fa = (n: number) => n.toLocaleString('fa');
const toggle = (k: string) => (model.value = { ...model.value, [k]: !on(k) });
const setAll = (v: boolean) => (model.value = { ...model.value, ...Object.fromEntries(props.keys.map((k) => [k, v])) });
</script>

<template>
  <section class="group" :class="{ disabled }">
    <header>
      <span v-if="icon" class="gicon"><Icon :name="icon" :size="18" /></span>
      <h3>{{ title }}</h3>
      <span class="badge neutral">{{ fa(count) }} از {{ fa(keys.length) }} فعال</span>
      <button type="button" class="link" :disabled="disabled" @click="setAll(count < keys.length)">
        {{ count < keys.length ? 'همه' : 'هیچ‌کدام' }}
      </button>
    </header>
    <div class="chips">
      <button
        v-for="k in keys"
        :key="k"
        type="button"
        class="chip"
        :aria-pressed="on(k)"
        :disabled="disabled"
        @click="toggle(k)"
      >
        <span class="dot" />
        <span>{{ SITES[k]!.label }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.gicon {
  flex: none;
  display: grid;
  color: var(--accent);
}
.group {
  padding: 16px;
}
.group.disabled {
  opacity: 0.55;
}
header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.link {
  margin-inline-start: auto;
  border: 0;
  background: none;
  color: var(--accent-strong);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}
.chip {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text-2);
  font: inherit;
  font-size: 13.5px;
  text-align: start;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.chip span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--border-strong);
}
.chip[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--text);
}
.chip[aria-pressed='true'] .dot {
  background: var(--accent);
}
.chip:disabled {
  cursor: default;
}
</style>
