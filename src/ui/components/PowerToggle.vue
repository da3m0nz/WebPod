<script setup lang="ts">
import Icon from './Icon.vue';

/**
 * WebPod's on/off switch, a sibling of the theme switch: the knob carries the
 * power sign and turns as it slides, the track lights up in the accent, and
 * three short text lines inside move from left-aligned to right-aligned.
 * Mirrored for right-to-left like the other switches: on is the left side.
 */
withDefaults(defineProps<{ label: string; large?: boolean; disabled?: boolean }>(), { large: false, disabled: false });
const on = defineModel<boolean>({ required: true });
</script>

<template>
  <button
    type="button"
    role="switch"
    class="pt"
    :class="{ on, large }"
    :aria-checked="on"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    @click="on = !on"
  >
    <span class="lines" aria-hidden="true"><i /><i /><i /></span>
    <span class="knob" aria-hidden="true"><Icon name="power" :size="large ? 34 : 13" /></span>
  </button>
</template>

<style scoped>
.pt {
  /* Every size is a multiple of --u, so the large switch is the small one scaled. */
  --u: 1px;
  --w: calc(54 * var(--u));
  --h: calc(28 * var(--u));
  --pad: calc(3 * var(--u));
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
  transition: border-color 0.4s, transform 0.15s;
}
.pt.large {
  --u: 2.6px;
  border-width: 1.5px;
  box-shadow: var(--shadow);
}
.pt:disabled {
  opacity: 0.5;
  cursor: default;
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
  left: calc(var(--w) - var(--k) - var(--pad) - 2 * var(--u));
  display: grid;
  place-items: center;
  inline-size: var(--k);
  block-size: var(--k);
  border-radius: var(--r-full);
  background: #fff;
  color: var(--text-3);
  box-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) rgb(15 23 42 / 0.25);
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
.pt:active:not(:disabled) .knob {
  inline-size: calc(var(--k) + 5 * var(--u));
}
.pt.on:active:not(:disabled) .knob {
  left: var(--pad);
}
.pt:not(.on):active:not(:disabled) .knob {
  left: calc(var(--w) - var(--k) - var(--pad) - 7 * var(--u));
}

/* Text lines: left-aligned while off, right-aligned once on. */
.lines i {
  position: absolute;
  block-size: calc(2 * var(--u));
  border-radius: var(--r-full);
  background: var(--text-3);
  transition:
    left 0.45s cubic-bezier(0.34, 1.3, 0.64, 1),
    background 0.4s;
}
.lines i { left: calc(8 * var(--u)); }
.lines i:nth-child(1) { top: calc(8 * var(--u)); inline-size: calc(14 * var(--u)); }
.lines i:nth-child(2) { top: calc(12 * var(--u)); inline-size: calc(9 * var(--u)); transition-delay: 0.05s; }
.lines i:nth-child(3) { top: calc(16 * var(--u)); inline-size: calc(12 * var(--u)); transition-delay: 0.1s; }
.on .lines i {
  background: color-mix(in srgb, var(--on-accent) 55%, transparent);
}
.on .lines i:nth-child(1) { left: calc(var(--w) - 24 * var(--u)); }
.on .lines i:nth-child(2) { left: calc(var(--w) - 19 * var(--u)); }
.on .lines i:nth-child(3) { left: calc(var(--w) - 22 * var(--u)); }

/* The large switch also sends a ring out when it turns on. */
.large.on::after {
  animation: pt-glow 0.8s ease-out;
}
.pt.large.on {
  box-shadow:
    0 0 0 calc(3 * var(--u)) var(--accent-soft),
    0 12px 28px -12px var(--accent);
}
.pt:active:not(:disabled) {
  transform: scale(0.98);
}

@keyframes pt-glow {
  from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 55%, transparent); }
  to { box-shadow: 0 0 0 calc(8 * var(--u)) transparent; }
}
.pt:focus-visible {
  outline: none;
  box-shadow: var(--focus);
}
</style>
