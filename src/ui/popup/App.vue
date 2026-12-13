<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { patternFromUrl, siteKeyFor } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import type { CaptureMode, TabCommand } from '@/shared/messages';
import { call } from '@/shared/rpc';
import { fontStore, rtlStore, translateStore } from '@/shared/settings';
import LangSelect from '../components/LangSelect.vue';
import Switch from '../components/Switch.vue';
import { useStore } from '../useStore';

const rtl = useStore(rtlStore);
const fonts = useStore(fontStore);
const tr = useStore(translateStore);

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
    <header>
      <h1>وب‌پاد</h1>
      <button class="icon-btn" type="button" title="تنظیمات" @click="openOptions">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="8" cy="17" r="2" />
        </svg>
      </button>
    </header>

    <section v-if="pattern">
      <p class="host" dir="ltr">{{ host }}</p>
      <Switch v-model="rtlHere" label="راست‌چین در این سایت" :disabled="!rtl.enabled" />
      <Switch v-model="fontHere" label="قلم فارسی روی این سایت" :disabled="!fonts.enabled" />
      <p v-if="notice" class="muted pad">{{ notice }}</p>
    </section>
    <section v-else>
      <p class="muted pad">وب‌پاد روی صفحه‌های داخلی مرورگر کار نمی‌کند.</p>
    </section>

    <section>
      <h2>ترجمه</h2>
      <div class="pad stack">
        <textarea v-model="input" rows="3" dir="auto" placeholder="متن را اینجا بنویسید یا بچسبانید" @keydown.ctrl.enter="translateNow" />
        <div class="line">
          <LangSelect v-model="tr.target" label="زبان مقصد" />
          <button class="btn primary" type="button" :disabled="busy || !input.trim()" @click="translateNow">
            {{ busy ? 'در حال ترجمه…' : 'ترجمه' }}
          </button>
        </div>
        <div v-if="output" class="result" :class="{ error: failed }">
          <p dir="auto">{{ output }}</p>
          <button v-if="!failed" class="btn" type="button" @click="copyOutput">{{ copied ? 'کپی شد' : 'کپی' }}</button>
        </div>
        <button v-if="pattern" class="btn" type="button" @click="toTab({ type: 'translate:page' })">ترجمه‌ی کل این صفحه</button>
      </div>
    </section>

    <section v-if="pattern">
      <h2>اسکرین‌شات</h2>
      <div class="pad grid3">
        <button class="btn" type="button" @click="shoot('region')">ناحیه</button>
        <button class="btn" type="button" @click="shoot('visible')">قسمت دیده‌شده</button>
        <button class="btn" type="button" @click="shoot('page')">تمام صفحه</button>
      </div>
    </section>

    <footer class="muted">
      <span>میان‌برها: راست‌چین Alt+Shift+R · ناحیه Alt+Shift+S</span>
    </footer>
  </main>
</template>

<style scoped>
main {
  width: 340px;
  padding: 10px 8px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px 6px;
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
.icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
}
.icon-btn:hover {
  background: var(--hover);
  color: var(--text);
}
section {
  padding: 6px 0;
  border-top: 1px solid var(--border);
}
.host {
  margin: 0;
  padding: 0 8px 2px;
  font-size: 12px;
  color: var(--text-3);
  text-align: end;
}
.pad {
  padding: 4px 8px;
  margin: 0;
}
.stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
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
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--chip);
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
  color: var(--text-2);
  font-size: 13px;
}
.grid3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.grid3 .btn {
  padding: 0 6px;
}
footer {
  border-top: 1px solid var(--border);
  padding: 8px 8px 0;
}
</style>
