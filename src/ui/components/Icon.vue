<script lang="ts">
/** Icons from Phosphor (MIT), bold weight, generated into ../icons.ts by tools/icons.mjs. */
import { BOLD, FILL, type IconName } from '../icons';
export type { IconName };
</script>

<script setup lang="ts">
withDefaults(defineProps<{ name: IconName; size?: number; fill?: boolean }>(), { size: 18 });
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- static, generated SVG paths -->
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 256 256"
    fill="currentColor"
    aria-hidden="true"
    v-html="(fill && FILL[name]) || BOLD[name]"
  />
</template>
