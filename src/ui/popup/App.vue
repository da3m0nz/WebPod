<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { patternFromUrl, siteKeyFor } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import type { CaptureMode, ChatFormat, TabCommand } from '@/shared/messages';
import { call } from '@/shared/rpc';
import { captureStore, fontFor, fontStore, jalaliStore, pickStore, promptStore, rtlStore, translateStore, type Prompt } from '@/shared/settings';
import { FONT_NAMES, FONTS } from '@/shared/fonts';
import { UPDATE_KEY, type UpdateInfo } from '@/shared/update';
import QrCard from '../components/QrCard.vue';
import Icon from '../components/Icon.vue';
import LangSelect from '../components/LangSelect.vue';
import PowerToggle from '../components/PowerToggle.vue';
import Range from '../components/Range.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import UsagePane from '../components/UsagePane.vue';
import { useCustomFonts } from '../useCustomFonts';
import { useStore } from '../useStore';

const rtl = useStore(rtlStore);
const fonts = useStore(fontStore);
const tr = useStore(translateStore);
const jalali = useStore(jalaliStore);
const picks = useStore(pickStore);
const cap = useStore(captureStore);
const promptList = useStore(promptStore);
const promptQuery = ref('');
const prompts = computed(() => {
  const q = promptQuery.value.trim();
  const all = promptList.value?.prompts ?? [];
  return q ? all.filter((p) => p.title.includes(q) || p.text.includes(q)) : all;
});
const promptNote = ref('');

/** Into the page's text box; when there is none, onto the clipboard. */
async function usePrompt(p: Prompt) {
  promptNote.value = '';
  const res = tab.value?.id && pattern.value ? await call('prompt:insert', { tabId: tab.value.id, text: p.text }).catch(() => null) : null;
  if (res?.inserted) return window.close();
  await navigator.clipboard.writeText(p.text).catch(() => {});
  promptNote.value = `«${p.title}» کپی شد؛ در کادر نوشتن بچسبانید.`;
}

const DELAYS = [0, 3, 5, 10];
const customFonts = useCustomFonts();
const version = ext.runtime.getManifest().version.split('.').map((n) => Number(n).toLocaleString('fa')).join('٫');

type Tab = 'home' | 'translate' | 'capture' | 'prompts' | 'usage';
const view = ref<Tab>('home');

/** Selection translation on this site (the per-site exclusion list). */
const translateHere = computed({
  get: () => !!tr.value && tr.value.enabled && !tr.value.excluded.includes(host.value),
  set: (on: boolean) => {
    const s = tr.value;
    if (!s) return;
    if (on && !s.enabled) s.enabled = true;
    s.excluded = on ? s.excluded.filter((h) => h !== host.value) : [...s.excluded, host.value];
  },
});
const rtlActive = computed(() => !!rtl.value?.enabled && rtlHere.value);

/** The big switch. With right-to-left off everywhere, turning it on also turns that back on. */
function setHere(on: boolean) {
  if (on && rtl.value && !rtl.value.enabled) rtl.value.enabled = true;
  rtlHere.value = on;
}

const tab = ref<chrome.tabs.Tab | null>(null);
const showQr = ref(false);
const url = computed(() => tab.value?.url ?? '');
const pattern = computed(() => patternFromUrl(url.value));
const host = computed(() => (pattern.value ? new URL(url.value).hostname : ''));
const site = computed(() => (host.value ? siteKeyFor(url.value) : null));
const notice = ref('');

/** A newer release for a copy installed by hand (written by the background's daily check). */
const update = ref<UpdateInfo | null>(null);
onMounted(async () => {
  const info = (await ext.storage.local.get(UPDATE_KEY))[UPDATE_KEY] as UpdateInfo | undefined;
  update.value = info && !info.dismissed ? info : null;
});
const updateVersion = computed(() => (update.value ? update.value.version.split('.').map((n) => Number(n).toLocaleString('fa')).join('٫') : ''));
async function openUpdate() {
  if (!update.value) return;
  await ext.tabs.create({ url: update.value.url });
  window.close();
}
async function dismissUpdate() {
  if (!update.value) return;
  await ext.storage.local.set({ [UPDATE_KEY]: { ...update.value, dismissed: true } });
  update.value = null;
}

/** The page is right to left already, so the fix leaves it alone (unless its site is turned on). */
const pageAuto = ref(false);

onMounted(async () => {
  [tab.value = null] = await ext.tabs.query({ active: true, currentWindow: true });
  if (tab.value?.id === undefined) return;
  const state = (await ext.tabs.sendMessage(tab.value.id, { type: 'rtl:query' }).catch(() => null)) as { auto?: boolean } | null;
  pageAuto.value = !!state?.auto;
});

/**
 * RTL fix for this site: built-in sites toggle in place. With "every site" on,
 * other sites toggle through the off list; without it, a site needs its host
 * permission first.
 */
const rtlHere = computed({
  get: () => {
    const s = rtl.value;
    const p = pattern.value;
    if (!s || !p) return false;
    if (site.value) return s.sites[site.value] !== false;
    if (s.customSites.includes(p)) return true;
    return s.everywhere && !s.offSites.includes(p) && !pageAuto.value;
  },
  set: (on: boolean) => {
    const s = rtl.value;
    const p = pattern.value;
    if (!s) return;
    if (site.value) {
      s.sites = { ...s.sites, [site.value]: on };
    } else if (p && s.everywhere) {
      s.offSites = on ? s.offSites.filter((x) => x !== p) : [...s.offSites, p];
      // A page that is right to left already needs its site turned on by name.
      s.customSites = on && pageAuto.value ? [...s.customSites, p] : s.customSites.filter((x) => x !== p);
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

/** A font and size of its own for this site (font settings), or the shared one. */
const ownFont = computed({
  get: () => !!fonts.value && !!host.value && !!fonts.value.sites[host.value],
  set: (on: boolean) => {
    const s = fonts.value;
    if (!s || !host.value) return;
    const sites = { ...s.sites };
    if (on) sites[host.value] = fontFor(s, host.value);
    else delete sites[host.value];
    s.sites = sites;
  },
});
const fontModel = computed({
  get: () => (fonts.value ? fontFor(fonts.value, host.value).font : 'Vazirmatn'),
  set: (font) => {
    const s = fonts.value;
    if (!s) return;
    if (ownFont.value) s.sites = { ...s.sites, [host.value]: { ...s.sites[host.value]!, font } };
    else s.font = font;
  },
});
const sizeModel = computed({
  get: () => (fonts.value ? fontFor(fonts.value, host.value).size : 100),
  set: (size: number) => {
    const s = fonts.value;
    if (s && ownFont.value) s.sites = { ...s.sites, [host.value]: { ...s.sites[host.value]!, size } };
  },
});

/** Parts of this site set right to left by hand. */
const pickedHere = computed(() => picks.value?.sites[host.value]?.length ?? 0);
function clearPicked() {
  const s = picks.value;
  if (!s) return;
  const sites = { ...s.sites };
  delete sites[host.value];
  s.sites = sites;
}
async function pick(mode: 'rtl' | 'translate') {
  if (!tab.value?.id) return;
  await call('pick', { tabId: tab.value.id, mode });
  window.close();
}

/** The Persian tools page (calendar, dates, ID checks, numbers, addresses). */
async function openTools(section = '') {
  await ext.tabs.create({ url: ext.runtime.getURL(`ui/tools/index.html${section && `#${section}`}`) });
  window.close();
}

/** The page assistant in the side panel, asked for a summary of this page. */
function summarize() {
  void ext.storage.session.set({ assistRequest: { action: 'summary', at: Date.now() } });
  openSidePanel();
}

async function find() {
  if (!tab.value?.id) return;
  try {
    await call('find', { tabId: tab.value.id });
    window.close();
  } catch (e) {
    notice.value = e instanceof Error ? e.message : String(e);
  }
}

const jalaliHere = computed({
  get: () => !!jalali.value?.enabled && !jalali.value.excluded.includes(host.value),
  set: (on: boolean) => {
    const s = jalali.value;
    if (!s) return;
    if (on && !s.enabled) s.enabled = true;
    s.excluded = on ? s.excluded.filter((h) => h !== host.value) : [...s.excluded, host.value];
  },
});

/** AI chat sites the export knows how to read. */
const CHAT_HOSTS = /(^|\.)(chatgpt\.com|claude\.ai|gemini\.google\.com|deepseek\.com|grok\.com|perplexity\.ai|chat\.mistral\.ai)$/;
const isChat = computed(() => CHAT_HOSTS.test(host.value));
const exporting = ref<ChatFormat | null>(null);

async function exportChat(format: ChatFormat) {
  if (!tab.value?.id) return;
  exporting.value = format;
  try {
    await call('chat:export', { tabId: tab.value.id, format });
    window.close();
  } catch (err) {
    notice.value = err instanceof Error ? err.message : String(err);
  } finally {
    exporting.value = null;
  }
}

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
    const res = await call('translate', { texts: [text], target: tr.value.target, remember: true });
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

/** The side panel (Chrome) or sidebar (Firefox); must open straight from the click. */
function openSidePanel() {
  const g = globalThis as { browser?: { sidebarAction?: { open(): Promise<void> } } };
  const done = () => window.close();
  if (g.browser?.sidebarAction) void g.browser.sidebarAction.open().then(done);
  else if (ext.sidePanel && tab.value?.windowId !== undefined) void ext.sidePanel.open({ windowId: tab.value.windowId }).then(done, () => (notice.value = 'پنل کناری باز نشد.'));
}

/** Open settings in a tab, falling back to a plain tab where openOptionsPage fails, then close the popup. */
/** Settings at one section. */
async function openOptionsAt(section: string) {
  await ext.tabs.create({ url: ext.runtime.getURL(`ui/options/index.html#${section}`) });
  window.close();
}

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
  <div v-if="rtl && fonts && tr && jalali && picks" class="app">
    <header class="bar">
      <img src="/icons/icon.svg" width="26" height="26" alt="" />
      <strong>وب‌پاد</strong>
      <span class="ver">{{ version }}</span>
      <ThemeToggle />
    </header>

    <div v-if="update" class="update" role="status">
      <Icon name="download" :size="18" />
      <span class="grow">نسخه‌ی {{ updateVersion }} وب‌پاد آمده است.</span>
      <button class="btn sm primary" type="button" @click="openUpdate">دریافت</button>
      <button class="icon-btn" type="button" aria-label="بستن" title="بستن" @click="dismissUpdate"><Icon name="x" :size="16" /></button>
    </div>

    <main>
      <!-- Home -->
      <template v-if="view === 'home'">
        <section class="hero" :class="{ on: rtlActive, blocked: !pattern }">
          <PowerToggle
            class="big"
            large
            :model-value="rtlActive"
            :disabled="!pattern"
            label="راست‌چین در این سایت"
            @update:model-value="setHere"
          />
          <template v-if="pattern">
            <strong class="host" dir="ltr">{{ host }}</strong>
            <span class="state">
              {{
                !rtl.enabled ? 'راست‌چین در همه‌ی سایت‌ها خاموش است؛ با این کلید دوباره روشن می‌شود'
                : rtlActive ? 'راست‌چین در این سایت روشن است'
                : pageAuto ? 'این صفحه خودش راست‌چین است'
                : 'راست‌چین در این سایت خاموش است'
              }}
            </span>
          </template>
          <template v-else>
            <strong class="host">صفحه‌ی داخلی مرورگر</strong>
            <span class="state">وب‌پاد روی این صفحه کار نمی‌کند.</span>
          </template>
          <p v-if="notice" class="notice">{{ notice }}</p>
        </section>

        <section v-if="pattern" class="tiles" aria-label="در این سایت">
          <button type="button" class="tile" :aria-pressed="fontHere" :disabled="!fonts.enabled" @click="fontHere = !fontHere">
            <Icon name="type" :size="20" />
            <span>قلم فارسی</span>
          </button>
          <button type="button" class="tile" :aria-pressed="translateHere" title="ترجمه‌ی متن انتخاب‌شده در این سایت" @click="translateHere = !translateHere">
            <Icon name="cursor" :size="20" />
            <span>ترجمه</span>
          </button>
          <button type="button" class="tile" :aria-pressed="rtl.cleanCopy" @click="rtl.cleanCopy = !rtl.cleanCopy">
            <Icon name="clipboard" :size="20" />
            <span>کپی سالم</span>
          </button>
          <button type="button" class="tile" :aria-pressed="jalaliHere" @click="jalaliHere = !jalaliHere">
            <Icon name="calendar" :size="20" />
            <span>تاریخ شمسی</span>
          </button>
        </section>

        <section v-if="pattern" class="list">
          <label class="item">
            <Icon name="palette" :size="18" />
            <span class="grow">{{ ownFont ? 'قلم این سایت' : 'قلم سایت‌ها' }}</span>
            <select v-model="fontModel" :aria-label="ownFont ? 'قلم این سایت' : 'قلم سایت‌ها'" :disabled="!fonts.enabled">
              <option v-for="f in FONT_NAMES" :key="f" :value="f">{{ FONTS[f].label }}</option>
              <option v-for="f in customFonts" :key="f.id" :value="f.id">{{ f.name }}</option>
            </select>
          </label>
          <label class="item">
            <Icon name="pin" :size="18" />
            <span class="grow">قلم و اندازه‌ی جدا برای این سایت</span>
            <input v-model="ownFont" class="toggle" type="checkbox" role="switch" :disabled="!fonts.enabled" />
          </label>
          <div v-if="ownFont" class="item">
            <Icon name="size" :size="18" />
            <span class="grow">اندازه</span>
            <Range v-model="sizeModel" label="اندازه‌ی قلم این سایت" :min="80" :max="150" :step="5" :format="(v) => `${v.toLocaleString('fa')}٪`" />
          </div>
          <button v-if="/^https?:/.test(url)" type="button" class="item" :aria-expanded="showQr" @click="showQr = !showQr">
            <Icon name="qr" :size="18" />
            <span class="grow">کد QR این صفحه</span>
            <Icon name="chevron" :size="16" class="chev" :class="{ open: showQr }" />
          </button>
          <QrCard v-if="showQr" :text="url" :title="tab?.title" />
          <button type="button" class="item" @click="openTools()">
            <Icon name="toolbox" :size="18" />
            <span class="grow">ابزارهای فارسی: تقویم، تبدیل تاریخ، کد ملی و شبا، عدد به حروف</span>
          </button>
          <button type="button" class="item" @click="summarize">
            <Icon name="article" :size="18" />
            <span class="grow">خلاصه و پرسش از این صفحه</span>
          </button>
          <button type="button" class="item" @click="find">
            <Icon name="search" :size="18" />
            <span class="grow">جست‌وجوی فارسی در صفحه</span>
          </button>
          <button type="button" class="item" @click="toTab({ type: 'translate:page' })">
            <Icon name="translate" :size="18" />
            <span class="grow">ترجمه‌ی کل صفحه</span>
            <kbd>Alt + Shift + T</kbd>
          </button>
          <button type="button" class="item" @click="pick('translate')">
            <Icon name="pick" :size="18" />
            <span class="grow">ترجمه‌ی یک بخش از صفحه</span>
          </button>
          <button type="button" class="item" @click="pick('rtl')">
            <Icon name="rtl" :size="18" />
            <span class="grow">راست‌چین کردن یک بخش</span>
          </button>
          <div v-if="pickedHere" class="item">
            <Icon name="check" :size="18" />
            <span class="grow">{{ pickedHere.toLocaleString('fa') }} بخش راست‌چین‌شده</span>
            <button type="button" class="fmt" @click="clearPicked"><Icon name="trash" :size="16" />پاک کردن</button>
          </div>
          <div v-if="isChat" class="item">
            <Icon name="export" :size="18" />
            <span class="grow">خروجی گفتگو</span>
            <span class="formats">
              <button v-for="f in (['md', 'doc', 'pdf'] as const)" :key="f" type="button" class="fmt" :disabled="!!exporting"
                :title="{ md: 'Markdown', doc: 'Word', pdf: 'PDF' }[f]" @click="exportChat(f)">
                <Icon :name="f" :size="16" />{{ { md: 'MD', doc: 'Word', pdf: 'PDF' }[f] }}
              </button>
            </span>
          </div>
        </section>
      </template>

      <UsagePane v-if="view === 'usage'" />

      <!-- Prompts -->
      <section v-if="view === 'prompts'" class="pane">
        <h2><Icon name="chats2" :size="18" />پرامپت‌ها</h2>
        <input v-if="(promptList?.prompts.length ?? 0) > 5" v-model="promptQuery" type="text" dir="auto" placeholder="جست‌وجو در پرامپت‌ها" aria-label="جست‌وجو در پرامپت‌ها" />
        <div v-if="prompts.length" class="list">
          <button v-for="p in prompts" :key="p.id" type="button" class="item prompt" @click="usePrompt(p)">
            <span class="grow">{{ p.title || 'بی‌نام' }}<small>{{ p.text.trim().split('\n')[0] }}</small></span>
            <Icon name="arrowLeft" :size="16" />
          </button>
        </div>
        <p v-else class="hint">{{ promptQuery ? 'چیزی پیدا نشد.' : 'هنوز پرامپتی ندارید.' }}</p>
        <p v-if="promptNote" class="notice" role="status">{{ promptNote }}</p>
        <p class="hint">روی یکی بزنید تا در کادر نوشتن همین صفحه قرار بگیرد.</p>
        <button type="button" class="btn" @click="openOptionsAt('prompts')"><Icon name="pen" :size="16" />افزودن و ویرایش</button>
      </section>

      <!-- Translate -->
      <section v-if="view === 'translate'" class="pane">
        <h2><Icon name="translate" :size="18" />ترجمه‌ی سریع</h2>
        <textarea v-model="input" rows="5" dir="auto" placeholder="متن را اینجا بنویسید یا بچسبانید" @keydown.ctrl.enter="translateNow" />
        <div class="line">
          <LangSelect v-model="tr.target" label="زبان مقصد" />
          <button class="btn primary" type="button" :disabled="busy || !input.trim()" @click="translateNow">
            <Icon name="translate" :size="16" />
            {{ busy ? 'در حال ترجمه…' : 'ترجمه' }}
          </button>
        </div>
        <div v-if="output" class="result" :class="{ error: failed }">
          <p dir="auto">{{ output }}</p>
          <button v-if="!failed" class="icon-btn" type="button" :aria-label="copied ? 'کپی شد' : 'کپی'" :title="copied ? 'کپی شد' : 'کپی'" @click="copyOutput">
            <Icon :name="copied ? 'check' : 'copy'" :size="16" />
          </button>
        </div>
        <p v-else class="hint">Ctrl + Enter برای ترجمه</p>
        <button type="button" class="shot" @click="openSidePanel">
          <span class="shot-icon"><Icon name="sidebar" :size="22" /></span>
          <span class="grow"><b>پنل کناری</b><small>ترجمه با تاریخچه، و خلاصه و پرسش از صفحه</small></span>
        </button>
      </section>

      <!-- Capture -->
      <section v-if="view === 'capture'" class="pane">
        <h2><Icon name="camera" :size="18" />اسکرین‌شات</h2>
        <template v-if="pattern">
          <button type="button" class="shot" @click="shoot('region')">
            <span class="shot-icon"><Icon name="region" :size="22" /></span>
            <span class="grow"><b>یک ناحیه</b><small>با موس کادر بکشید</small></span>
            <kbd>Alt + Shift + S</kbd>
          </button>
          <button type="button" class="shot" @click="shoot('visible')">
            <span class="shot-icon"><Icon name="visible" :size="22" /></span>
            <span class="grow"><b>بخش دیده‌شده</b><small>همان چیزی که روی صفحه می‌بینید</small></span>
          </button>
          <button type="button" class="shot" @click="shoot('page')">
            <span class="shot-icon"><Icon name="page" :size="22" /></span>
            <span class="grow"><b>تمام صفحه</b><small>از بالا تا پایین صفحه</small></span>
          </button>
        </template>
        <div v-if="pattern && cap" class="delay" role="radiogroup" aria-label="تأخیر پیش از گرفتن">
          <Icon name="timer" :size="16" />
          <span class="grow" title="برای بخش دیده‌شده و تمام صفحه">تأخیر</span>
          <button v-for="d in DELAYS" :key="d" type="button" role="radio" class="fmt" :aria-checked="cap.delay === d" @click="cap.delay = d">
            {{ d ? `${d.toLocaleString('fa')} ثانیه` : 'بی‌درنگ' }}
          </button>
        </div>
        <p v-else class="hint">روی صفحه‌های داخلی مرورگر نمی‌شود اسکرین‌شات گرفت.</p>
      </section>
    </main>

    <nav class="tabs" aria-label="بخش‌ها">
      <button type="button" :aria-current="view === 'home' ? 'page' : undefined" @click="view = 'home'">
        <Icon name="home" :size="20" :fill="view === 'home'" /><span>خانه</span>
      </button>
      <button type="button" :aria-current="view === 'translate' ? 'page' : undefined" @click="view = 'translate'">
        <Icon name="translate" :size="20" :fill="view === 'translate'" /><span>ترجمه</span>
      </button>
      <button type="button" :aria-current="view === 'capture' ? 'page' : undefined" @click="view = 'capture'">
        <Icon name="camera" :size="20" :fill="view === 'capture'" /><span>اسکرین‌شات</span>
      </button>
      <button type="button" :aria-current="view === 'prompts' ? 'page' : undefined" @click="view = 'prompts'">
        <Icon name="chats2" :size="20" :fill="view === 'prompts'" /><span>پرامپت</span>
      </button>
      <button type="button" :aria-current="view === 'usage' ? 'page' : undefined" @click="view = 'usage'">
        <Icon name="gauge" :size="20" :fill="view === 'usage'" /><span>مصرف</span>
      </button>
      <button type="button" @click="openOptions">
        <Icon name="settings" :size="20" /><span>تنظیمات</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  width: 400px;
  height: 600px;
}

/* Brand bar: glass over the aurora */
.bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 52px;
  padding-inline: 14px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  backdrop-filter: var(--blur);
}
.bar img {
  border-radius: var(--r-sm);
  box-shadow: 0 4px 12px -4px var(--accent);
}
.bar strong {
  font-size: var(--fs-xl);
  font-weight: 600;
}
.ver {
  margin-inline-end: auto;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  color: var(--text-2);
  font-size: var(--fs-xs);
  line-height: 18px;
}
.bar-btn {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, transform 0.15s;
}
.bar-btn[aria-pressed='true'] {
  color: var(--accent);
}
.bar-btn:hover {
  background: var(--hover);
}
.bar-btn:active {
  transform: scale(0.92);
}

main {
  flex: 1;
  overflow: auto;
}

/* Hero: one big switch for this site */
.hero {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 24px 16px 18px;
  overflow: hidden;
  text-align: center;
}
.big {
  margin-block: 8px 16px;
}
.host {
  max-width: 100%;
  overflow: hidden;
  font-size: var(--fs-xl);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.state {
  font-size: var(--fs-md);
  color: var(--text-2);
}
.hero.on .state {
  color: var(--text);
}
.update {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 12px 0;
  padding: 6px 6px 6px 12px;
  padding-inline: 12px 6px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--accent-soft);
  font-size: var(--fs-md);
}
.update > svg {
  color: var(--accent-strong);
}
.update .grow {
  flex: 1;
}
.update .icon-btn {
  width: 28px;
  height: 28px;
}
.notice {
  margin: 8px 0 0;
  font-size: var(--fs-sm);
  color: var(--text-2);
}

/* Quick toggles */
.tiles {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 0 12px 12px;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 4px 10px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
  box-shadow: var(--shadow);
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-sm);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.tile:hover {
  color: var(--text);
}
.tile[aria-pressed='true'] {
  color: var(--text);
  font-weight: 600;
}
.tile[aria-pressed='true'] :deep(svg) {
  color: var(--accent-strong);
}
.tile:disabled {
  opacity: 0.5;
  cursor: default;
}

/* Lists */
.list {
  margin: 0 12px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
  box-shadow: var(--shadow);
  overflow: hidden;
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: var(--fs-base);
  text-align: start;
  cursor: pointer;
}
.item + .item {
  border-top: 1px solid var(--border);
}
.item > svg {
  flex: none;
  color: var(--icon);
}
button.item:hover {
  background: var(--hover);
}
.grow {
  flex: 1;
}
.pane .list {
  margin: 0;
}
.prompt {
  min-height: 56px;
  padding-block: 8px;
}
.prompt .grow {
  min-width: 0;
}
.prompt small {
  display: block;
  overflow: hidden;
  color: var(--text-2);
  font-size: var(--fs-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item :deep(.range) {
  flex: none;
  width: 176px;
}
.item select {
  height: 32px;
  width: 132px;
  font-size: var(--fs-md);
}

div.item {
  cursor: default;
}
.formats {
  display: flex;
  gap: 4px;
}
.fmt {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-sm);
  cursor: pointer;
}
.fmt:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--accent) 45%, transparent);
  color: var(--accent-strong);
}
.fmt[aria-checked='true'] {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 600;
}
.delay {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin: 2px 2px 0;
  font-size: var(--fs-md);
}
.delay > svg {
  color: var(--icon);
  margin-inline-end: 4px;
}
.delay small {
  color: var(--text-3);
  font-size: var(--fs-xs);
}
.fmt:disabled {
  opacity: 0.5;
}

/* Panes */
.pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 12px;
}
h2 > svg {
  color: var(--icon);
}
h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 2px;
  font-size: var(--fs-lg);
  font-weight: 600;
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
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
}
.result p {
  flex: 1;
  margin: 0;
  font-size: var(--fs-lg);
  line-height: var(--lh-read);
  white-space: pre-wrap;
  unicode-bidi: plaintext;
  max-height: 220px;
  overflow: auto;
}
.result.error p {
  color: var(--danger);
  font-size: var(--fs-md);
}
.result .icon-btn {
  width: 30px;
  height: 30px;
}
.hint {
  margin: 0 2px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.shot {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
  box-shadow: var(--shadow);
  color: var(--text);
  font: inherit;
  text-align: start;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}
.shot:hover {
  border-color: color-mix(in srgb, var(--accent) 45%, transparent);
}
.shot:active {
  transform: scale(0.99);
}
.shot-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--r-lg);
  background: var(--tile);
  color: var(--text);
}
.shot .grow {
  display: flex;
  flex-direction: column;
}
.shot b {
  font-weight: 600;
  font-size: var(--fs-base);
}
.shot small {
  font-size: var(--fs-sm);
  color: var(--text-2);
}

/* Bottom tab bar: glass, with a gradient pill on the current tab */
.tabs {
  flex: none;
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  height: 62px;
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  backdrop-filter: var(--blur);
}
.tabs button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 0;
  background: transparent;
  color: var(--text-3);
  font: inherit;
  font-size: var(--fs-xs);
  cursor: pointer;
}
.tabs button:hover {
  color: var(--text);
}
.tabs button[aria-current='page'] {
  color: var(--accent-strong);
  font-weight: 600;
}
.tabs button[aria-current='page']::before {
  content: '';
  position: absolute;
  top: 0;
  width: 28px;
  height: 3px;
  border-radius: 0 0 3px 3px;
  background: var(--grad);
}
.chev {
  transition: transform 0.15s;
}
.chev.open {
  transform: rotate(180deg);
}
.item + .qr {
  border-top: 1px solid var(--border);
}
</style>
