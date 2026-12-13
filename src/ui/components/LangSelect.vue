<script setup lang="ts">
import { computed } from 'vue';
import { LANGUAGES } from '@/shared/languages';

const props = defineProps<{ auto?: boolean; label?: string }>();
const model = defineModel<string>({ required: true });
const options = computed(() => Object.entries(LANGUAGES).filter(([code]) => props.auto || code !== 'auto'));
</script>

<template>
  <select v-model="model" :aria-label="label">
    <option v-for="[code, name] in options" :key="code" :value="code">{{ name }}</option>
  </select>
</template>
