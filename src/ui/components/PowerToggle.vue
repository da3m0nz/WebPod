<script setup lang="ts">
import Icon from './Icon.vue';

/**
 * WebPod's on/off switch, a sibling of the theme switch: the knob carries the
 * power sign and turns as it slides, the track lights up in the accent, and
 * three short text lines inside move from left-aligned to right-aligned.
 * Mirrored for right-to-left like the other switches: on is the left side.
 */
defineProps<{ label: string }>();
const on = defineModel<boolean>({ required: true });
</script>

<template>
  <button
    type="button"
    role="switch"
    class="pt"
    :class="{ on }"
    :aria-checked="on"
    :aria-label="label"
    :title="label"
    @click="on = !on"
  >
    <span class="lines" aria-hidden="true"><i /><i /><i /></span>
    <span class="knob" aria-hidden="true"><Icon name="power" :size="13" /></span>
  </button>
</template>

<style scoped>
.pt {
  --w: 54px;
  --h: 28px;
  --pad: 3px;
  --k: calc(var(--h) - 2 * var(--pad));
  position: relative;
  flex: none;
  inline-size: var(--w);
  block-size: var(--h);
  padding: 0;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-full);
  overflow: hidden;
  background: var(--hover);
  cursor: pointer;
  direction: ltr;
  transition: border-color 0.4s;
}
/* The lit track fades in over the plain one. */
.pt::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--grad);
  opacity: 0;
  transition: opacity 0.4s;
}
.pt.on {
  border-color: transparent;
}
.pt.on::before {
  opacity: 1;
}
.pt.on::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  animation: pt-glow 0.7s ease-out;
  pointer-events: none;
}

/* Knob: right when off, left when on. */
.knob {
  position: absolute;
  inset-block-start: var(--pad);
  left: calc(var(--w) - var(--k) - var(--pad) - 2px);
  display: grid;
  place-items: center;
  inline-size: var(--k);
  block-size: var(--k);
  border-radius: var(--r-full);
  background: #fff;
  color: var(--text-3);
  box-shadow: 0 1px 3px rgb(15 23 42 / 0.25);
  transition:
    left 0.5s cubic-bezier(0.34, 1.4, 0.64, 1),
    color 0.4s,
    inline-size 0.2s;
}
.knob :deep(svg) {
  transition: transform 0.5s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.on .knob {
  left: var(--pad);
  color: #2563c9;
}
.on .knob :deep(svg) {
  transform: rotate(-360deg);
}
.pt:active .knob {
  inline-size: calc(var(--k) + 5px);
}
.pt.on:active .knob {
  left: var(--pad);
}
.pt:not(.on):active .knob {
  left: calc(var(--w) - var(--k) - var(--pad) - 7px);
}

/* Text lines: left-aligned while off, right-aligned once on. */
.lines i {
  position: absolute;
  block-size: 2px;
  border-radius: var(--r-full);
  background: var(--text-3);
  transition:
    left 0.45s cubic-bezier(0.34, 1.3, 0.64, 1),
    background 0.4s;
}
.lines i:nth-child(1) { top: 8px; inline-size: 14px; left: 8px; }
.lines i:nth-child(2) { top: 12px; inline-size: 9px; left: 8px; transition-delay: 0.05s; }
.lines i:nth-child(3) { top: 16px; inline-size: 12px; left: 8px; transition-delay: 0.1s; }
.on .lines i {
  background: color-mix(in srgb, var(--on-accent) 55%, transparent);
}
.on .lines i:nth-child(1) { left: calc(var(--w) - 8px - 2px - 14px); }
.on .lines i:nth-child(2) { left: calc(var(--w) - 8px - 2px - 9px); }
.on .lines i:nth-child(3) { left: calc(var(--w) - 8px - 2px - 12px); }

@keyframes pt-glow {
  from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 55%, transparent); }
  to { box-shadow: 0 0 0 8px transparent; }
}
.pt:focus-visible {
  outline: none;
  box-shadow: var(--focus);
}
</style>
