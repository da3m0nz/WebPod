<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch } from 'vue';
import { siteKeyFor, patternFromUrl } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import { FONTS, loadRtl, saveRtl, type FontName, type RtlSettings } from '@/shared/settings';
import Switch from '../components/Switch.vue';

const t = (key: string) => ext.i18n.getMessage(key) || key;
const fonts = Object.keys(FONTS) as FontName[];
const num = (n: number) => n.toLocaleString(ext.i18n.getUILanguage());

const s = ref<RtlSettings | null>(null);
const url = ref('');
const reloadHint = ref(false);

const host = computed(() => (url.value ? new URL(url.value).hostname : ''));
const site = computed(() => (host.value ? siteKeyFor(host.value) : null));
const pattern = computed(() => patternFromUrl(url.value));

const siteOn = computed({
  get: () => {
    if (!s.value) return false;
    if (site.value) return s.value.sites[site.value] !== false;
    return pattern.value !== null && s.value.customSites.includes(pattern.value);
  },
  set: (on: boolean) => {
    if (!s.value) return;
    if (site.value) {
      s.value.sites = { ...s.value.sites, [site.value]: on };
      return;
    }
    const p = pattern.value;
    if (!p) return;
    if (!on) {
      s.value.customSites = s.value.customSites.filter((x) => x !== p);
      return;
    }
    // Must be called straight from the click, before any await, to count as a user gesture.
    void ext.permissions.request({ origins: [p] }).then((granted) => {
      if (!granted || !s.value) return;
      s.value.customSites = [...s.value.customSites, p];
      reloadHint.value = true;
    });
  },
});

/** Each font button previews itself; local files, loaded in parallel. */
function loadPreviews() {
  for (const f of fonts) {
    const face = new FontFace(`${f}-preview`, `url("${ext.runtime.getURL(FONTS[f].file)}")`, { weight: FONTS[f].weight });
    void face.load().then(() => document.fonts.add(face), () => {});
  }
}

onMounted(async () => {
  loadPreviews();
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  url.value = tab?.url ?? '';
  s.value = await loadRtl();
  watch(s, (next) => next && void saveRtl(structuredClone(toRaw(next))), { deep: true });
});
</script>

<template>
  <main v-if="s">
    <header>
      <h1>{{ t('extName') }}</h1>
    </header>

    <section>
      <Switch v-model="s.enabled" :label="t('rtlTitle')" />
      <Switch v-if="pattern" v-model="siteOn" :label="t('thisSite')" :disabled="!s.enabled" />
      <p v-else class="muted">{{ t('unsupportedPage') }}</p>
      <p v-if="reloadHint" class="muted">{{ t('reloadHint') }}</p>
      <p v-if="pattern" class="host" dir="ltr">{{ host }}</p>
    </section>

    <section :class="{ off: !s.enabled }">
      <h2>{{ t('typography') }}</h2>
      <Switch v-model="s.fontEnabled" :label="t('fontToggle')" />
      <div class="fonts" role="radiogroup" :aria-label="t('fontToggle')">
        <button
          v-for="f in fonts"
          :key="f"
          type="button"
          role="radio"
          :aria-checked="s.font === f"
          :disabled="!s.fontEnabled"
          :style="{ fontFamily: `'${f}-preview', Vazirmatn` }"
          @click="s.font = f"
        >
          {{ f }}
        </button>
      </div>
      <label class="slider">
        <span>{{ t('fontSize') }}</span>
        <input v-model.number="s.fontSize" type="range" min="12" max="24" step="1" />
        <output>{{ num(s.fontSize) }}</output>
      </label>
      <label class="slider">
        <span>{{ t('lineHeight') }}</span>
        <input v-model.number="s.lineHeight" type="range" min="1.2" max="2.6" step="0.1" />
        <output>{{ num(s.lineHeight) }}</output>
      </label>
    </section>

    <section :class="{ off: !s.enabled }">
      <h2>{{ t('options') }}</h2>
      <Switch v-model="s.cleanCopy" :label="t('cleanCopy')" />
      <Switch v-model="s.inputDir" :label="t('inputDir')" />
      <Switch v-model="s.justify" :label="t('justify')" />
      <label class="row">
        <span>{{ t('digits') }}</span>
        <select v-model="s.digits">
          <option value="off">{{ t('digitsOff') }}</option>
          <option value="fa">{{ t('digitsFa') }}</option>
          <option value="ar">{{ t('digitsAr') }}</option>
        </select>
      </label>
    </section>

    <footer class="muted">{{ t('shortcut') }}</footer>
  </main>
</template>

<style scoped>
main {
  width: 320px;
  padding: 12px 8px 10px;
}
header {
  padding: 0 8px 8px;
}
h1 {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
h2 {
  margin: 0;
  padding: 0 8px;
  height: 28px;
  display: flex;
  align-items: center;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--text-2);
}
section {
  padding: 6px 0;
  border-top: 1px solid var(--border);
}
section:first-of-type {
  border-top: 0;
}
.off {
  opacity: 0.5;
  pointer-events: none;
}
.muted {
  margin: 0;
  padding: 4px 8px;
  font-size: 12.5px;
  color: var(--text-2);
}
.host {
  margin: 0;
  padding: 0 8px 4px;
  font-size: 12px;
  color: var(--text-3);
  text-align: end;
}
.fonts {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 6px 8px 8px;
}
.fonts button {
  height: 28px;
  border: 0;
  border-radius: 7px;
  background: var(--chip);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
}
.fonts button[aria-checked='true'] {
  background: var(--primary);
  color: var(--on-primary);
}
.fonts button:disabled {
  opacity: 0.5;
  cursor: default;
}
.slider,
.row {
  display: grid;
  grid-template-columns: 88px 1fr 28px;
  align-items: center;
  gap: 10px;
  min-height: 32px;
  padding: 0 8px;
}
.row {
  grid-template-columns: 1fr auto;
}
.slider input {
  width: 100%;
  accent-color: var(--primary);
}
output {
  text-align: end;
  color: var(--text-2);
  font-size: 13px;
}
select {
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}
footer {
  border-top: 1px solid var(--border);
  padding-top: 8px;
}
</style>
