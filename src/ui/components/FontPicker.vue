<script setup lang="ts">
import { onMounted } from 'vue';
import { assetUrl } from '@/shared/browser';
import { FONT_NAMES, FONTS, type FontName } from '@/shared/fonts';

defineProps<{ disabled?: boolean }>();
const model = defineModel<FontName>({ required: true });

/** Each button previews its own font (local files, regular weight only). */
const previewFamily = (f: FontName) => `WebPod Preview ${f}`;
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
</script>

<template>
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
      {{ FONTS[f].label }}
    </button>
  </div>
</template>

<style scoped>
.fonts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 6px;
  padding: 4px 8px 8px;
}
button {
  height: 32px;
  border: 0;
  border-radius: 7px;
  background: var(--chip);
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
}
button[aria-checked='true'] {
  background: var(--primary);
  color: var(--on-primary);
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
