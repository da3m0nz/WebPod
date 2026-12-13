<script setup lang="ts">
/** A settings card: an icon, a heading with an optional description and master toggle, then its rows. */
import Icon, { type IconName } from './Icon.vue';
defineProps<{ title: string; hint?: string; toggleLabel?: string; icon?: IconName }>();
const model = defineModel<boolean | undefined>({ default: undefined });
</script>

<template>
  <section class="card panel">
    <header>
      <span v-if="icon" class="tile"><Icon :name="icon" :size="18" /></span>
      <div class="text">
        <h2>{{ title }}</h2>
        <p v-if="hint">{{ hint }}</p>
      </div>
      <slot name="action">
        <input v-if="model !== undefined" v-model="model" class="toggle" type="checkbox" role="switch" :aria-label="toggleLabel ?? title" />
      </slot>
    </header>
    <div class="body rows" :class="{ off: model === false }">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.panel {
  overflow: hidden;
}
header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 16px 14px;
}
.text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.tile {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--grad);
  color: var(--on-accent);
  box-shadow: 0 6px 14px -8px var(--accent);
}
header:has(.tile) .text {
  min-height: 34px;
  justify-content: center;
}
h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
p {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-2);
}
.body:empty {
  display: none;
}
.body {
  border-top: 1px solid var(--border);
}
.body.off {
  opacity: 0.55;
  pointer-events: none;
}
</style>
