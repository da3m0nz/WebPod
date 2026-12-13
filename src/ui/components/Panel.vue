<script setup lang="ts">
/** A settings card: a heading with an optional description and master toggle, then its rows. */
defineProps<{ title: string; hint?: string; toggleLabel?: string }>();
const model = defineModel<boolean | undefined>({ default: undefined });
</script>

<template>
  <section class="card panel">
    <header>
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
  justify-content: space-between;
  gap: 16px;
  padding: 16px 16px 14px;
}
.text {
  display: flex;
  flex-direction: column;
  gap: 2px;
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
