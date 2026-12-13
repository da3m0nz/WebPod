<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { assetUrl } from '@/shared/browser';
import { addCustomFont, FONT_ACCEPT, type CustomFontInfo } from '@/shared/custom-fonts';
import { FONT_NAMES, FONTS, type FontChoice, type FontName } from '@/shared/fonts';
import { previewCustomFont, useCustomFonts } from '../useCustomFonts';

defineProps<{ disabled?: boolean }>();
const model = defineModel<FontChoice>({ required: true });
const custom = useCustomFonts();

/** Each button previews its own font (local files, regular weight only). */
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

const label = (f: FontName) => FONTS[f].label;
</script>

<template>
  <div class="picker">
    <div class="fonts" role="radiogroup" aria-label="انتخاب قلم">
      <button
        v-for="f in FONT_NAMES"
        :key="f"
        type="button"
        role="radio"
        :aria-checked="model === f"
        :disabled="disabled"
        :style="{ fontFamily: `'${previewFamily(f)}', Vazirmatn` }"
        @click="model = f"
      >
        {{ label(f) }}
      </button>
      <button
        v-for="f in custom"
        :key="f.id"
        type="button"
        role="radio"
        :aria-checked="model === f.id"
        :disabled="disabled"
        :title="f.name"
        :style="{ fontFamily: `'${previewFamily(f.id)}', Vazirmatn` }"
        @click="model = f.id"
      >
        {{ f.name }}
      </button>
      <button type="button" class="add" :disabled="disabled" @click="input?.click()">قلم خودتان…</button>
    </div>
    <input ref="input" type="file" :accept="FONT_ACCEPT" hidden @change="upload" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.picker {
  padding: 4px 8px 8px;
}
.fonts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 6px;
}
button {
  height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 7px;
  background: var(--chip);
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
button[aria-checked='true'] {
  background: var(--primary);
  color: var(--on-primary);
}
button.add {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--border);
  color: var(--text-2);
  font-size: 13px;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
.error {
  margin: 8px 0 0;
  color: var(--danger);
  font-size: 12.5px;
}
</style>
