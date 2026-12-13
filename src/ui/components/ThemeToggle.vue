<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { uiStore } from '@/shared/settings';
import { useStore } from '../useStore';

/**
 * Light and dark switch drawn as a small sky: the sun slides across and turns
 * into the moon, the day fades into night and a few stars come out. The new
 * theme then grows as a circle from the switch where the browser can.
 */
const ui = useStore(uiStore);
const media = window.matchMedia('(prefers-color-scheme: dark)');
const sysDark = ref(media.matches);
const onMedia = (e: MediaQueryListEvent) => (sysDark.value = e.matches);
media.addEventListener('change', onMedia);
onBeforeUnmount(() => media.removeEventListener('change', onMedia));
const isDark = computed(() => (ui.value?.theme === 'system' ? sysDark.value : ui.value?.theme === 'dark'));

const el = ref<HTMLButtonElement>();

function toggle() {
  if (!ui.value) return;
  const next = isDark.value ? 'light' : 'dark';
  const flip = () => {
    ui.value!.theme = next;
    document.documentElement.dataset.theme = next;
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return flip();
  const box = el.value!.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  doc.startViewTransition(flip).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 500, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
    );
  }, () => {});
}
</script>

<template>
  <button
    ref="el"
    type="button"
    role="switch"
    class="sky"
    :class="{ night: isDark }"
    :aria-checked="isDark"
    aria-label="تم تیره"
    :title="isDark ? 'رفتن به تم روشن' : 'رفتن به تم تیره'"
    @click="toggle"
  >
    <span class="stars" aria-hidden="true"><i /><i /><i /><i /></span>
    <span class="cloud" aria-hidden="true" />
    <span class="orb" aria-hidden="true"><i /><i /></span>
  </button>
</template>

<style scoped>
.sky {
  --w: 54px;
  --h: 28px;
  --pad: 3px;
  --orb: calc(var(--h) - 2 * var(--pad));
  position: relative;
  flex: none;
  inline-size: var(--w);
  block-size: var(--h);
  padding: 0;
  border: 1px solid rgb(255 255 255 / 0.5);
  border-radius: var(--r-full);
  overflow: hidden;
  background: linear-gradient(180deg, #bfe0ff, #8ec3ff);
  box-shadow: 0 1px 2px rgb(15 23 42 / 0.12) inset;
  cursor: pointer;
  direction: ltr;
  transition: background 0.5s, border-color 0.5s;
}
/* Night is drawn on a layer that fades in, since gradients cannot animate. */
.sky::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, #0f1a33, #26345a);
  opacity: 0;
  transition: opacity 0.5s;
}
.sky.night {
  border-color: rgb(255 255 255 / 0.12);
}
.sky.night::before {
  opacity: 1;
}
.sky:active .orb {
  inline-size: calc(var(--orb) + 6px);
}

/* The sun, which becomes the moon on the other side. */
.orb {
  position: absolute;
  inset-block-start: var(--pad);
  inset-inline-start: var(--pad);
  inline-size: var(--orb);
  block-size: var(--orb);
  border-radius: var(--r-full);
  background: #ffd35c;
  box-shadow:
    0 0 0 3px rgb(255 211 92 / 0.25),
    0 0 10px 2px rgb(255 200 60 / 0.55);
  transition:
    transform 0.5s cubic-bezier(0.34, 1.4, 0.64, 1),
    background 0.5s,
    box-shadow 0.5s,
    inline-size 0.2s;
}
.night .orb {
  transform: translateX(calc(var(--w) - var(--orb) - 2 * var(--pad) - 2px)) rotate(-200deg);
  background: #e9eef8;
  box-shadow:
    0 0 0 3px rgb(233 238 248 / 0.1),
    0 0 10px 1px rgb(200 214 255 / 0.35);
}
.sky:active.night .orb {
  transform: translateX(calc(var(--w) - var(--orb) - 2 * var(--pad) - 8px)) rotate(-200deg);
}
/* Craters, only at night. */
.orb i {
  position: absolute;
  border-radius: var(--r-full);
  background: #c9d2e3;
  opacity: 0;
  transition: opacity 0.4s 0.1s;
}
.orb i:first-child {
  inset: 5px auto auto 5px;
  inline-size: 6px;
  block-size: 6px;
}
.orb i:last-child {
  inset: auto 4px 5px auto;
  inline-size: 4px;
  block-size: 4px;
}
.night .orb i {
  opacity: 1;
}

/* A small cloud drifts off as night comes. */
.cloud {
  position: absolute;
  inset-block-end: 4px;
  inset-inline-end: 7px;
  inline-size: 16px;
  block-size: 6px;
  border-radius: var(--r-full);
  background: rgb(255 255 255 / 0.9);
  transition: transform 0.5s, opacity 0.4s;
}
.cloud::before {
  content: '';
  position: absolute;
  inset-block-end: 2px;
  inset-inline-start: 4px;
  inline-size: 8px;
  block-size: 8px;
  border-radius: var(--r-full);
  background: inherit;
}
.night .cloud {
  opacity: 0;
  transform: translateY(10px);
}

/* Stars come out one after another and twinkle. */
.stars i {
  position: absolute;
  inline-size: 2px;
  block-size: 2px;
  border-radius: var(--r-full);
  background: #fff;
  opacity: 0;
  transform: scale(0);
  transition: opacity 0.3s, transform 0.3s;
}
.stars i:nth-child(1) { inset: 6px auto auto 9px; }
.stars i:nth-child(2) { inset: 15px auto auto 15px; inline-size: 1.5px; block-size: 1.5px; }
.stars i:nth-child(3) { inset: 8px auto auto 22px; inline-size: 1.5px; block-size: 1.5px; }
.stars i:nth-child(4) { inset: 18px auto auto 6px; }
.night .stars i {
  opacity: 1;
  transform: scale(1);
  animation: twinkle 2.4s ease-in-out infinite;
}
.night .stars i:nth-child(1) { transition-delay: 0.2s; }
.night .stars i:nth-child(2) { transition-delay: 0.3s; animation-delay: 0.6s; }
.night .stars i:nth-child(3) { transition-delay: 0.4s; animation-delay: 1.2s; }
.night .stars i:nth-child(4) { transition-delay: 0.5s; animation-delay: 1.8s; }
@keyframes twinkle {
  50% { opacity: 0.35; }
}
.sky:focus-visible {
  outline: none;
  box-shadow: var(--focus);
}
</style>
