<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { assetUrl } from '@/shared/browser';
import { addCustomFont, FONT_ACCEPT, type CustomFontInfo } from '@/shared/custom-fonts';
import { FONT_NAMES, FONTS, type FontChoice } from '@/shared/fonts';
import { previewCustomFont, useCustomFonts } from '../useCustomFonts';
import Icon from './Icon.vue';

/** Font cards, each set in its own font, plus uploaded fonts and an upload card. */
defineProps<{ disabled?: boolean; compact?: boolean }>();
const model = defineModel<FontChoice>({ required: true });
const custom = useCustomFonts();

const previewFamily = (f: string) => `WebPod Preview ${f}`;
const loaded = new Set<string>();
onMounted(() => {
  for (const f of FONT_NAMES) {
    if (loaded.has(f)) continue;
    loaded.add(f);
    const file = FONTS[f].files.find((x) => x.weight === '400') ?? FONTS[f].files[0]!;
    const face = new FontFace(previewFamily(f), `url("${assetUrl(`fonts/${file.file}`)}")`, { weight: file.weight });
    void face.load().then(() => document.fonts.add(face), () => {});
  }
});
watch(custom, (list: CustomFontInfo[]) => list.forEach((f) => void previewCustomFont(f, previewFamily(f.id))), { immediate: true });

const input = ref<HTMLInputElement | null>(null);
const error = ref('');
async function upload() {
  const file = input.value?.files?.[0];
  if (!file) return;
  error.value = '';
  try {
    model.value = (await addCustomFont(file)).id;
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    input.value!.value = '';
  }
}

const choices = () => [
  ...FONT_NAMES.map((f) => ({ id: f as FontChoice, label: FONTS[f].label })),
  ...custom.value.map((f) => ({ id: f.id as FontChoice, label: f.name })),
];
</script>

<template>
  <div class="picker" :class="{ compact }">
    <div class="fonts" role="radiogroup" aria-label="انتخاب قلم">
      <button
        v-for="c in choices()"
        :key="c.id"
        type="button"
        role="radio"
        class="font"
        :aria-checked="model === c.id"
        :disabled="disabled"
        :style="{ fontFamily: `'${previewFamily(c.id)}', Vazirmatn` }"
        @click="model = c.id"
      >
        <span class="name">{{ c.label }}</span>
        <span class="sample">متن نمونه ۱۲۳</span>
        <span class="tick"><Icon name="check" :size="14" /></span>
      </button>
      <button type="button" class="font add" :disabled="disabled" @click="input?.click()">
        <Icon name="upload" :size="18" />
        <span class="sample">قلم خودتان</span>
      </button>
    </div>
    <input ref="input" type="file" :accept="FONT_ACCEPT" hidden @change="upload" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.picker {
  padding: 16px;
}
.fonts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}
.compact .fonts {
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.font {
  font: inherit; /* buttons don't inherit the page font; cards override the family inline */
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 72px;
  padding: 12px 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-lg);
  background: var(--surface);
  color: var(--text);
  text-align: start;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.font:hover {
  border-color: var(--text-3);
}
.name {
  font-size: var(--fs-xl);
  font-weight: 600;
  overflow: hidden;
  max-width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sample {
  font-size: var(--fs-md);
  color: var(--text-2);
}
.compact .font {
  min-height: 0;
  padding: 8px 10px;
}
.compact .name {
  font-size: var(--fs-base);
}
.compact .sample {
  display: none;
}
.tick {
  position: absolute;
  top: 8px;
  inset-inline-end: 8px;
  display: none;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--grad);
  color: var(--on-accent);
}
.font[aria-checked='true'] {
  border-color: var(--accent);
  background: var(--accent-soft);
  box-shadow: inset 0 0 0 1px var(--accent);
}
.font[aria-checked='true'] .tick {
  display: grid;
}
.font.add {
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-style: dashed;
  background: transparent;
  color: var(--text-2);
}
.font:disabled {
  opacity: 0.5;
  cursor: default;
}
.error {
  margin: 10px 0 0;
  color: var(--danger);
  font-size: var(--fs-md);
}
</style>
