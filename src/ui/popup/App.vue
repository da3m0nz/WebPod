<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { patternFromUrl, siteKeyFor } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import type { CaptureMode, TabCommand } from '@/shared/messages';
import { call } from '@/shared/rpc';
import { fontStore, rtlStore, translateStore } from '@/shared/settings';
import { FONT_NAMES, FONTS } from '@/shared/fonts';
import Icon from '../components/Icon.vue';
import LangSelect from '../components/LangSelect.vue';
import { useCustomFonts } from '../useCustomFonts';
import { useStore } from '../useStore';

const rtl = useStore(rtlStore);
const fonts = useStore(fontStore);
const tr = useStore(translateStore);
const customFonts = useCustomFonts();
const version = ext.runtime.getManifest().version.split('.').map((n) => Number(n).toLocaleString('fa')).join('٫');
const translateOpen = ref(false);

const tab = ref<chrome.tabs.Tab | null>(null);
const url = computed(() => tab.value?.url ?? '');
const pattern = computed(() => patternFromUrl(url.value));
const host = computed(() => (pattern.value ? new URL(url.value).hostname : ''));
const site = computed(() => (host.value ? siteKeyFor(url.value) : null));
const notice = ref('');

onMounted(async () => {
  [tab.value = null] = await ext.tabs.query({ active: true, currentWindow: true });
});

/** RTL fix for this site: built-in sites toggle in place; any other site needs its host permission first. */
const rtlHere = computed({
  get: () => {
    const s = rtl.value;
    if (!s) return false;
    if (site.value) return s.sites[site.value] !== false;
    return !!pattern.value && s.customSites.includes(pattern.value);
  },
  set: (on: boolean) => {
    const s = rtl.value;
    const p = pattern.value;
    if (!s) return;
    if (site.value) {
      s.sites = { ...s.sites, [site.value]: on };
    } else if (p && !on) {
      s.customSites = s.customSites.filter((x) => x !== p);
    } else if (p) {
      // Must run straight from the click, before any await, to count as a user gesture.
      void ext.permissions.request({ origins: [p] }).then((granted) => {
        if (!granted || !rtl.value) return;
        rtl.value.customSites = [...rtl.value.customSites, p];
        notice.value = 'برای اعمال، صفحه را یک بار تازه کنید.';
      });
    }
  },
});

const fontHere = computed({
  get: () => !!fonts.value && !fonts.value.excluded.includes(host.value),
  set: (on: boolean) => {
    const s = fonts.value;
    if (!s) return;
    s.excluded = on ? s.excluded.filter((h) => h !== host.value) : [...s.excluded, host.value];
  },
});

async function toTab(cmd: TabCommand) {
  if (!tab.value?.id) return;
  try {
    await ext.tabs.sendMessage(tab.value.id, cmd);
    window.close();
  } catch {
    notice.value = 'این صفحه هنوز آماده نیست. یک بار تازه‌اش کنید.';
  }
}

async function shoot(mode: CaptureMode) {
  await call('capture', { mode, tabId: tab.value?.id });
  window.close();
}

// ── quick translate ────────────────────────────────────────────────────────
const input = ref('');
const output = ref('');
const busy = ref(false);
const failed = ref(false);

async function translateNow() {
  const text = input.value.trim();
  if (!text || !tr.value) return;
  busy.value = true;
  failed.value = false;
  try {
    const res = await call('translate', { texts: [text], target: tr.value.target });
    output.value = res.texts[0] ?? '';
  } catch (err) {
    failed.value = true;
    output.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = false;
  }
}

const copied = ref(false);
async function copyOutput() {
  await navigator.clipboard.writeText(output.value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1500);
}

/** Open settings in a tab, falling back to a plain tab where openOptionsPage fails, then close the popup. */
async function openOptions() {
  try {
    await ext.runtime.openOptionsPage();
  } catch {
    await ext.tabs.create({ url: ext.runtime.getURL('ui/options/index.html') });
  }
  window.close();
}
</script>

<template>
  <main v-if="rtl && fonts && tr">
    <header class="top">
      <img src="/icons/48.png" width="36" height="36" alt="" />
      <div class="title">
        <h1>وب‌پاد <span class="badge">{{ version }}</span></h1>
        <p>جعبه‌ابزار فارسی مرورگر</p>
      </div>
      <button class="icon-btn" type="button" title="تنظیمات" aria-label="تنظیمات" @click="openOptions">
        <Icon name="settings" :size="19" />
      </button>
    </header>

    <template v-if="pattern">
      <section class="site" :class="{ on: rtlHere && rtl.enabled }">
        <span class="site-icon"><Icon name="globe" :size="18" /></span>
        <div class="site-text">
          <strong dir="ltr">{{ host }}</strong>
          <span>{{ !rtl.enabled ? 'راست‌چین کلاً خاموش است' : rtlHere ? 'راست‌چین در این سایت فعال است' : 'راست‌چین در این سایت خاموش است' }}</span>
        </div>
        <button
          type="button"
          class="btn sm"
          :class="rtlHere ? '' : 'primary'"
          :disabled="!rtl.enabled"
          @click="rtlHere = !rtlHere"
        >
          {{ rtlHere ? 'خاموش کن' : 'روشن کن' }}
        </button>
      </section>
      <p v-if="notice" class="notice">{{ notice }}</p>

      <section class="card rows">
        <label class="row">
          <span class="row-icon"><Icon name="rtl" :size="17" /></span>
          <span class="row-text"><b>راست‌چین</b><small>همه‌ی سایت‌ها · Alt+Shift+R</small></span>
          <input v-model="rtl.enabled" class="toggle" type="checkbox" role="switch" />
        </label>
        <label class="row">
          <span class="row-icon"><Icon name="type" :size="17" /></span>
          <span class="row-text"><b>قلم فارسی در این سایت</b><small>{{ fonts.enabled ? 'قلم سایت‌ها روشن است' : 'قلم سایت‌ها خاموش است' }}</small></span>
          <input v-model="fontHere" class="toggle" type="checkbox" role="switch" :disabled="!fonts.enabled" />
        </label>
        <div class="row">
          <span class="row-icon"><Icon name="palette" :size="17" /></span>
          <span class="row-text"><b>قلم</b></span>
          <select v-model="fonts.font" aria-label="قلم سایت‌ها" :disabled="!fonts.enabled">
            <option v-for="f in FONT_NAMES" :key="f" :value="f">{{ FONTS[f].label }}</option>
            <option v-for="f in customFonts" :key="f.id" :value="f.id">{{ f.name }}</option>
          </select>
        </div>
      </section>

      <section class="tools">
        <button type="button" class="tool" @click="toTab({ type: 'translate:page' })">
          <Icon name="translate" :size="20" /><span>ترجمه‌ی صفحه</span>
        </button>
        <button type="button" class="tool" @click="shoot('region')">
          <Icon name="region" :size="20" /><span>اسکرین‌شات ناحیه</span>
        </button>
        <button type="button" class="tool" @click="shoot('visible')">
          <Icon name="visible" :size="20" /><span>بخش دیده‌شده</span>
        </button>
        <button type="button" class="tool" @click="shoot('page')">
          <Icon name="page" :size="20" /><span>تمام صفحه</span>
        </button>
      </section>
    </template>
    <section v-else class="site">
      <span class="site-icon"><Icon name="info" :size="18" /></span>
      <div class="site-text">
        <strong>صفحه‌ی داخلی مرورگر</strong>
        <span>وب‌پاد روی این صفحه کار نمی‌کند.</span>
      </div>
    </section>

    <section class="card translate">
      <button type="button" class="translate-head" :aria-expanded="translateOpen || !pattern" @click="translateOpen = !translateOpen">
        <span class="row-icon"><Icon name="translate" :size="17" /></span>
        <b>ترجمه‌ی سریع</b>
        <Icon v-if="pattern" name="chevron" :size="16" class="chev" />
      </button>
      <div v-if="translateOpen || !pattern" class="translate-body">
        <textarea v-model="input" rows="3" dir="auto" placeholder="متن را اینجا بنویسید یا بچسبانید" @keydown.ctrl.enter="translateNow" />
        <div class="line">
          <LangSelect v-model="tr.target" label="زبان مقصد" />
          <button class="btn primary" type="button" :disabled="busy || !input.trim()" @click="translateNow">
            {{ busy ? 'در حال ترجمه…' : 'ترجمه' }}
          </button>
        </div>
        <div v-if="output" class="result" :class="{ error: failed }">
          <p dir="auto">{{ output }}</p>
          <button v-if="!failed" class="icon-btn" type="button" :aria-label="copied ? 'کپی شد' : 'کپی'" :title="copied ? 'کپی شد' : 'کپی'" @click="copyOutput">
            <Icon :name="copied ? 'check' : 'copy'" :size="16" />
          </button>
        </div>
      </div>
    </section>

    <footer>
      از مجموعه‌ی <a href="https://github.com/da3m0nz" target="_blank" rel="noopener">YoRHa Software</a>
    </footer>
  </main>
</template>

<style scoped>
main {
  width: 360px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.top {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 2px 4px;
}
.top img {
  border-radius: 9px;
}
.title {
  flex: 1;
}
h1 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.4;
}
.title p {
  margin: 0;
  font-size: 12px;
  color: var(--text-2);
}

.site {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: var(--radius);
  background: var(--surface);
  border: 1px solid var(--border);
}
.site.on {
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 30%, transparent);
}
.site-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--surface-2);
  color: var(--text-2);
}
.site.on .site-icon {
  background: var(--accent);
  color: var(--on-accent);
}
.site-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.site-text strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  text-align: start;
}
.site-text span {
  font-size: 12px;
  color: var(--text-2);
}
.notice {
  margin: 0;
  padding: 0 4px;
  font-size: 12px;
  color: var(--accent-strong);
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 8px 12px;
  cursor: pointer;
}
div.row {
  cursor: default;
}
.row-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}
.row-text {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.row-text b {
  font-weight: 500;
}
.row-text small {
  font-size: 11.5px;
  color: var(--text-2);
}
.row select {
  height: 34px;
  width: 140px;
}

.tools {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.tool {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 48px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  text-align: start;
  cursor: pointer;
  box-shadow: var(--shadow);
  transition: border-color 0.15s, background 0.15s;
}
.tool svg {
  flex: none;
  color: var(--accent);
}
.tool:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.translate-head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 50px;
  padding: 8px 12px;
  border: 0;
  background: none;
  color: var(--text);
  font: inherit;
  cursor: pointer;
}
.translate-head b {
  flex: 1;
  font-weight: 500;
  text-align: start;
}
.chev {
  color: var(--text-3);
  transform: rotate(-90deg);
  transition: transform 0.2s;
}
[aria-expanded='true'] .chev {
  transform: rotate(90deg);
}
.translate-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 12px 12px;
}
.line {
  display: flex;
  gap: 8px;
}
.line select {
  flex: 1;
}
.result {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--surface-2);
  border: 1px solid var(--border);
}
.result p {
  flex: 1;
  margin: 0;
  font-size: 14.5px;
  line-height: 1.8;
  white-space: pre-wrap;
  unicode-bidi: plaintext;
  max-height: 200px;
  overflow: auto;
}
.result.error p {
  color: var(--danger);
  font-size: 13px;
}
.result .icon-btn {
  width: 30px;
  height: 30px;
}
footer {
  padding-top: 2px;
  font-size: 11.5px;
  text-align: center;
  color: var(--text-3);
}
footer a {
  color: var(--text-2);
}
</style>
