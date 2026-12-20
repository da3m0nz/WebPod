<script setup lang="ts">
import { computed, ref } from 'vue';
import { ALL_SITES, GROUPS, SITES, type SiteGroup } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import { backupName, makeBackup, readBackup } from '@/shared/backup';
import { removeCustomFont, type CustomFontId } from '@/shared/custom-fonts';
import { call } from '@/shared/rpc';
import { UPDATE_KEY, type UpdateInfo } from '@/shared/update';
import {
  ACCENTS, assistStore, captureStore, writeStore, promptStore, fixerStore, fontStore, jalaliStore, moneyStore, pickStore, rtlStore, translateStore, uiStore, usageStore, type Accent, type ProviderId,
} from '@/shared/settings';
import { SERVICE_IDS, SERVICES, UNSUPPORTED } from '@/modules/usage/parse';
import { FONT_NAMES, FONTS, type FontChoice } from '@/shared/fonts';
import AddFont from '../components/AddFont.vue';
import Field from '../components/Field.vue';
import FontPicker from '../components/FontPicker.vue';
import HostList from '../components/HostList.vue';
import KeyGuide from '../components/KeyGuide.vue';
import Icon, { type IconName } from '../components/Icon.vue';
import LangSelect from '../components/LangSelect.vue';
import LivePreview from '../components/LivePreview.vue';
import Panel from '../components/Panel.vue';
import Range from '../components/Range.vue';
import Segmented from '../components/Segmented.vue';
import SiteChips from '../components/SiteChips.vue';
import Switch from '../components/Switch.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { useCustomFonts } from '../useCustomFonts';
import { useStore } from '../useStore';

const rtl = useStore(rtlStore);
const fonts = useStore(fontStore);
const tr = useStore(translateStore);
const cap = useStore(captureStore);
const ui = useStore(uiStore);
const fixer = useStore(fixerStore);
const write = useStore(writeStore);
/** LanguageTool gets the text only once the user turns it on and the browser grants its host. */
const ltNote = ref('');
const languageTool = computed({
  get: () => !!write.value?.languageTool,
  set: (on: boolean) => {
    if (!write.value) return;
    if (!on) {
      write.value.languageTool = false;
      return;
    }
    void ext.permissions.request({ origins: ['https://api.languagetool.org/*'] }).then((ok) => {
      if (write.value) write.value.languageTool = ok;
      ltNote.value = ok ? '' : 'مرورگر اجازه نداد؛ بررسی آنلاین خاموش ماند.';
    });
  },
});
const dictWord = (raw: string) => raw.trim().slice(0, 60) || null;
const jalali = useStore(jalaliStore);
const money = useStore(moneyStore);
const promptSet = useStore(promptStore);
const assist = useStore(assistStore);
const ASSIST_OPTIONS = [
  { value: 'gemini', label: 'Gemini' },
  { value: 'openai', label: 'سازگار با OpenAI' },
] as const;
const newId = () => Math.random().toString(36).slice(2, 10);
function addPrompt() {
  promptSet.value?.prompts.unshift({ id: newId(), title: '', text: '' });
}
function removePrompt(id: string) {
  if (!promptSet.value) return;
  promptSet.value.prompts = promptSet.value.prompts.filter((p) => p.id !== id);
}
const usage = useStore(usageStore);
const picks = useStore(pickStore);

/** Per-site fonts: edit or remove one entry. */
function setSiteFont(host: string, patch: Partial<{ font: FontChoice; size: number }>) {
  const s = fonts.value;
  if (s?.sites[host]) s.sites = { ...s.sites, [host]: { ...s.sites[host]!, ...patch } };
}
function removeSiteFont(host: string) {
  const s = fonts.value;
  if (!s) return;
  const sites = { ...s.sites };
  delete sites[host];
  s.sites = sites;
}
function removePicked(host: string, selector?: string) {
  const s = picks.value;
  if (!s) return;
  const sites = { ...s.sites };
  const rest = selector ? (sites[host] ?? []).filter((x) => x !== selector) : [];
  if (rest.length) sites[host] = rest;
  else delete sites[host];
  s.sites = sites;
}

type SectionId = 'rtl' | 'fonts' | 'translate' | 'capture' | 'persian' | 'prompts' | 'usage' | 'appearance' | 'about';
const SECTIONS: readonly { id: SectionId; label: string; tab?: string; icon: IconName; lead: string }[] = [
  {
    id: 'rtl',
    label: 'راست‌چین سایت‌ها',
    tab: 'راست‌چین',
    icon: 'rtl',
    lead: 'متن فارسی در سایت‌های پرکاربرد، از چت‌های هوش مصنوعی تا گیت‌هاب و وردپرس، راست‌چین و خوانا می‌شود.',
  },
  { id: 'fonts', label: 'قلم سایت‌ها', tab: 'قلم', icon: 'type', lead: 'قلم همه‌ی سایت‌ها به قلم فارسی دلخواه شما تغییر می‌کند. کد، فرمول و آیکون‌ها دست نمی‌خورند.' },
  { id: 'translate', label: 'ترجمه', icon: 'translate', lead: 'متنی را انتخاب کنید و روی دکمه‌ی وب‌پاد بزنید یا Shift را فشار دهید.' },
  { id: 'capture', label: 'اسکرین‌شات', icon: 'camera', lead: 'از پنجره‌ی افزونه، منوی راست‌کلیک یا میان‌بر، تصویر بگیرید و همان‌جا ویرایش کنید.' },
  { id: 'persian', label: 'ابزار فارسی', icon: 'fix', lead: 'نوشته‌ی فارسی درست در کادرهای متن، و تاریخ‌های میلادی سایت‌ها به شمسی.' },
  { id: 'prompts', label: 'پرامپت‌ها', tab: 'پرامپت', icon: 'chats2', lead: 'پرامپت‌هایی که زیاد می‌نویسید را نگه دارید و از پنجره‌ی افزونه، با یک کلیک در کادر نوشتن هر سایتی بگذارید.' },
  { id: 'usage', label: 'مصرف هوش مصنوعی', tab: 'مصرف', icon: 'gauge', lead: 'چقدر از سهمیه‌ی هر سرویس مانده و کی ریست می‌شود؛ نزدیک سقف خبرتان می‌کنیم.' },
  { id: 'appearance', label: 'ظاهر', icon: 'palette', lead: 'رنگ و حالت روشن یا تیره‌ی صفحه‌های وب‌پاد را انتخاب کنید.' },
  { id: 'about', label: 'درباره', icon: 'info', lead: 'جعبه‌ابزار فارسی مرورگر، رایگان و متن‌باز.' },
];
const isSection = (id: string): id is SectionId => SECTIONS.some((s) => s.id === id);
const current = ref<SectionId>(isSection(location.hash.slice(1)) ? (location.hash.slice(1) as SectionId) : 'rtl');
const TOOL_LINKS = [
  { id: 'calendar', label: 'تقویم', icon: 'calendar' },
  { id: 'convert', label: 'تبدیل تاریخ', icon: 'swap' },
  { id: 'span', label: 'فاصله و سن', icon: 'hourglass' },
  { id: 'ids', label: 'اعتبارسنجی', icon: 'idCard' },
  { id: 'numbers', label: 'عدد به حروف', icon: 'calculator' },
  { id: 'address', label: 'نشانی انگلیسی', icon: 'mapPin' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];
const section = computed(() => SECTIONS.find((s) => s.id === current.value)!);
const go = (id: SectionId) => {
  current.value = id;
  history.replaceState(null, '', `#${id}`);
  scrollTo({ top: 0 });
};
addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (isSection(id)) current.value = id;
});


/** Built-in sites, grouped for the chips. */
const GROUP_ICONS: Record<SiteGroup, IconName> = { ai: 'sparkle', dev: 'code', cms: 'article', social: 'users', chat: 'chats', work: 'briefcase' };
const SITE_GROUPS = (Object.keys(GROUPS) as SiteGroup[]).map((g) => ({
  id: g,
  icon: GROUP_ICONS[g],
  label: GROUPS[g],
  keys: Object.keys(SITES).filter((k) => SITES[k]!.group === g),
}));

const PROVIDER_LABELS: Record<ProviderId, string> = {
  google: 'گوگل (رایگان)',
  microsoft: 'مایکروسافت (رایگان)',
  browser: 'ترجمه‌ی داخلی مرورگر (رایگان، بدون اینترنت)',
  deepl: 'DeepL (با کلید API)',
  gemini: 'Gemini (با کلید API)',
  openai: 'OpenAI و سرویس‌های سازگار (با کلید API)',
};

const ACCENT_LABELS: Record<Accent, string> = { blue: 'آبی', green: 'سبز', violet: 'بنفش', rose: 'گلی' };
const THEME_OPTIONS = [
  { value: 'system', label: 'سیستم', icon: 'monitor' },
  { value: 'light', label: 'روشن', icon: 'sun' },
  { value: 'dark', label: 'تیره', icon: 'moon' },
] as const;
const DIGIT_OPTIONS = [
  { value: 'off', label: 'بدون تغییر' },
  { value: 'fa', label: 'فارسی ۴۵۶' },
  { value: 'ar', label: 'عربی ٤٥٦' },
] as const;
const DELAY_OPTIONS = [
  { value: '0', label: 'بی‌درنگ' },
  { value: '3', label: '۳ ثانیه' },
  { value: '5', label: '۵ ثانیه' },
  { value: '10', label: '۱۰ ثانیه' },
] as const;
const delay = computed({
  get: () => String(cap.value?.delay ?? 0) as (typeof DELAY_OPTIONS)[number]['value'],
  set: (v: string) => cap.value && (cap.value.delay = Number(v)),
});
const FORMAT_OPTIONS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPG' },
] as const;

const fa = (n: number) => n.toLocaleString('fa');
const px = (n: number) => `${fa(n)}px`;
const kb = (bytes: number) => `${fa(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;
const version = ext.runtime.getManifest().version;
const versionFa = version.split('.').map((n) => fa(Number(n))).join('٫');
const faVersion = (v: string) => v.split('.').map((n) => fa(Number(n))).join('٫');

// ── Backup and restore ──
const backupSecrets = ref(false);
const backupState = ref('');
const restoreState = ref('');
const restoreInput = ref<HTMLInputElement | null>(null);
async function saveBackup() {
  const backup = makeBackup(await ext.storage.local.get(null), { secrets: backupSecrets.value, version });
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: backupName() });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  backupState.value = backupSecrets.value ? 'پرونده ذخیره شد. کلیدهای API هم در آن است؛ جای امنی نگهش دارید.' : 'پرونده ذخیره شد.';
}
async function restoreBackup(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 200 * 1024 * 1024) throw new Error('این پرونده برای پشتیبان وب‌پاد بیش از حد بزرگ است.');
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw new Error('این پرونده پشتیبان وب‌پاد نیست.');
    }
    const { set, remove } = readBackup(raw, await ext.storage.local.get(null));
    if (!confirm('تنظیمات فعلی با تنظیمات این پرونده جایگزین می‌شود. ادامه می‌دهید؟')) return;
    if (remove.length) await ext.storage.local.remove(remove);
    await ext.storage.local.set(set);
    restoreState.value = 'تنظیمات بازگردانده شد.';
    setTimeout(() => location.reload(), 900);
  } catch (err) {
    restoreState.value = err instanceof Error ? err.message : String(err);
  }
}

// ── New version (copies installed by hand) ──
const updateInfo = ref<UpdateInfo | null>(null);
const updateState = ref('');
void ext.storage.local.get(UPDATE_KEY).then((r) => (updateInfo.value = (r[UPDATE_KEY] as UpdateInfo | undefined) ?? null));
const storeCopy = ref(false);
void ext.management?.getSelf?.().then((self) => (storeCopy.value = self.installType === 'normal')).catch(() => {});
async function checkNow() {
  updateState.value = 'در حال بررسی…';
  try {
    const { info } = await call('update:check', {});
    updateInfo.value = info;
    updateState.value = info ? `نسخه‌ی ${faVersion(info.version)} آمده است.` : 'نسخه‌ی تازه‌تری نیست.';
  } catch {
    updateState.value = 'بررسی نشد. اتصال را بررسی کنید.';
  }
}

const customFonts = useCustomFonts();
/** Delete an uploaded font; settings that used it go back to Vazirmatn. */
async function removeFont(id: CustomFontId) {
  if (rtl.value?.font === id) rtl.value.font = 'Vazirmatn';
  if (fonts.value?.font === id) fonts.value.font = 'Vazirmatn';
  if (ui.value?.font === id) ui.value.font = 'Vazirmatn';
  await removeCustomFont(id);
}

/** OpenAI-compatible endpoints can be any host: ask for access to the one entered. */
const openaiAccess = ref('');

/** Translation history kept by the background (key translateHistory). */
const historyCount = ref(0);
const readHistory = async () => (historyCount.value = (((await ext.storage.local.get('translateHistory')).translateHistory as unknown[]) ?? []).length);
void readHistory();
ext.storage.onChanged.addListener((c, area) => area === 'local' && c.translateHistory && void readHistory());
const clearHistory = () => ext.storage.local.set({ translateHistory: [] });

/** DeepL's API hosts need permission once. */
const deeplAccess = ref('');
async function grantDeepl() {
  const ok = await ext.permissions.request({ origins: ['https://api-free.deepl.com/*', 'https://api.deepl.com/*'] });
  deeplAccess.value = ok ? 'دسترسی داده شد.' : 'دسترسی داده نشد.';
}

/** The browser's own translator (Chrome 138+): its language model downloads once, after a click. */
type TranslatorApi = {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string; monitor?: (m: EventTarget) => void }): Promise<unknown>;
};
const builtIn = (globalThis as { Translator?: TranslatorApi }).Translator;
const builtInState = ref('');
async function prepareBuiltIn() {
  if (!builtIn || !tr.value) return;
  const pair = { sourceLanguage: tr.value.source === 'auto' ? 'en' : tr.value.source.split('-')[0]!, targetLanguage: tr.value.target.split('-')[0]! };
  try {
    const state = await builtIn.availability(pair);
    if (state === 'unavailable') return void (builtInState.value = 'مرورگر این دو زبان را ندارد.');
    builtInState.value = 'در حال دانلود مدل…';
    await builtIn.create({
      ...pair,
      monitor: (m) => m.addEventListener('downloadprogress', (e) => (builtInState.value = `در حال دانلود مدل… ${fa(Math.round(((e as ProgressEvent).loaded || 0) * 100))}٪`)),
    });
    builtInState.value = 'آماده است.';
  } catch (err) {
    builtInState.value = err instanceof Error ? err.message : String(err);
  }
}
const providerChoices = computed(() =>
  (Object.entries(PROVIDER_LABELS) as [ProviderId, string][]).filter(([id]) => id !== 'browser' || !!builtIn || tr.value?.provider === 'browser'),
);
/** Ready settings for common OpenAI-compatible services; the address needs its permission once. */
const OPENAI_PRESETS = [
  { label: 'OpenAI', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash' },
  { label: 'DeepSeek', url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
] as const;
function usePreset(p: (typeof OPENAI_PRESETS)[number]) {
  if (!tr.value) return;
  tr.value.openaiUrl = p.url;
  tr.value.openaiModel = p.model;
  void grantOpenai();
}
/** The key guide for the OpenAI-compatible address in use. */
const openaiGuide = computed(() => {
  const url = tr.value?.openaiUrl ?? '';
  return url.includes('openrouter.ai') ? 'openrouter' : url.includes('deepseek.com') ? 'deepseek' : 'openai';
});

async function grantOpenai() {
  if (!tr.value) return;
  try {
    const origin = `${new URL(tr.value.openaiUrl).origin}/*`;
    const ok = await ext.permissions.request({ origins: [origin] });
    openaiAccess.value = ok ? 'دسترسی داده شد.' : 'دسترسی داده نشد.';
  } catch {
    openaiAccess.value = 'نشانی وارد شده معتبر نیست.';
  }
}

const sitePattern = (raw: string) => {
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    return `${u.protocol}//${u.hostname}/*`;
  } catch {
    return null;
  }
};

/** Adding a custom RTL site needs its host permission; ask inside the click. */
const customSites = computed({
  get: () => rtl.value?.customSites ?? [],
  set: (next: string[]) => {
    if (!rtl.value) return;
    const added = next.filter((p) => !rtl.value!.customSites.includes(p));
    if (!added.length) {
      rtl.value.customSites = next;
      return;
    }
    void ext.permissions.request({ origins: added }).then((ok) => {
      if (ok && rtl.value) rtl.value.customSites = next;
    });
  },
});

/** "Every site" needs access to all sites; ask inside the click. */
const everywhere = computed({
  get: () => !!rtl.value?.everywhere,
  set: (on: boolean) => {
    if (!rtl.value) return;
    if (!on) {
      rtl.value.everywhere = false;
      return;
    }
    void ext.permissions.request({ origins: [ALL_SITES] }).then((ok) => {
      if (ok && rtl.value) rtl.value.everywhere = true;
    });
  },
});

const SHORTCUTS = [
  { keys: ['Alt', 'Shift', 'R'], label: 'روشن و خاموش کردن راست‌چین', icon: 'rtl' },
  { keys: ['Alt', 'Shift', 'S'], label: 'اسکرین‌شات از یک ناحیه', icon: 'region' },
  { keys: ['Alt', 'Shift', 'T'], label: 'ترجمه‌ی صفحه', icon: 'translate' },
  { keys: ['Alt', 'Shift', 'F'], label: 'مرتب کردن نوشته‌ی فارسی', icon: 'fix' },
  { keys: [], label: 'ترجمه‌ی نوشته‌ی کادر متن', icon: 'translate' },
  { keys: [], label: 'راست‌چین کردن یک بخش از صفحه', icon: 'pick' },
  { keys: [], label: 'جست‌وجوی فارسی در صفحه', icon: 'search' },
  { keys: [], label: 'خلاصه و پرسش از این صفحه', icon: 'article' },
] satisfies { keys: string[]; label: string; icon: IconName }[];
/** Key services are read by the background, which needs the API host's permission once. */
const KEY_HOSTS = { deepseek: 'https://api.deepseek.com/*', openrouter: 'https://openrouter.ai/*' } as const;
const keyAccess = ref<Record<string, string>>({});
async function grantKey(id: keyof typeof KEY_HOSTS) {
  const ok = await ext.permissions.request({ origins: [KEY_HOSTS[id]] });
  keyAccess.value = { ...keyAccess.value, [id]: ok ? 'دسترسی داده شد.' : 'دسترسی داده نشد.' };
}
const WEB_SERVICES = SERVICE_IDS.filter((id) => SERVICES[id].kind === 'web');
const serviceOn = (id: string) => usage.value?.services[id] !== false;
const setService = (id: string, on: boolean) => {
  if (usage.value) usage.value.services = { ...usage.value.services, [id]: on };
};

const openShortcuts = () => void ext.tabs.create({ url: 'chrome://extensions/shortcuts' });
</script>

<template>
  <div class="layout">
    <header class="appbar">
      <div class="appbar-in">
        <img src="/icons/icon.svg" width="32" height="32" alt="" />
        <strong>وب‌پاد</strong>
        <span class="crumb">تنظیمات</span>
        <span class="badge neutral">{{ versionFa }}</span>
        <ThemeToggle />
        <a class="icon-btn gh" href="https://github.com/da3m0nz/WebPod" target="_blank" rel="noopener" title="کد منبع در گیت‌هاب" aria-label="کد منبع در گیت‌هاب">
          <Icon name="github" :size="20" />
        </a>
      </div>
      <nav class="tabs" aria-label="بخش‌های تنظیمات">
        <button
          v-for="s in SECTIONS"
          :key="s.id"
          type="button"
          :aria-current="current === s.id ? 'page' : undefined"
          @click="go(s.id)"
        >
          <Icon :name="s.icon" :size="18" />
          <span>{{ s.tab ?? s.label }}</span>
        </button>
      </nav>
    </header>

    <main>
      <header class="page-head glass">
        <span class="icon"><Icon :name="section.icon" :size="22" /></span>
        <div>
          <h1>{{ section.label }}</h1>
          <p>{{ section.lead }}</p>
        </div>
      </header>

      <!-- RTL -->
      <div v-if="current === 'rtl' && rtl" class="stack">
        <Panel v-model="rtl.enabled" title="راست‌چین" icon="rtl" hint="میان‌بر: Alt + Shift + R">
          <Switch v-model="rtl.cleanCopy" icon="clipboard" label="کپی سالم" hint="متن کپی‌شده، چه با Ctrl + C و چه با دکمه‌ی کپی خود سایت، در Word و Google Docs جهت و ساختار درست را نگه می‌دارد." />
          <Switch v-model="rtl.inputDir" icon="input" label="جهت خودکار در کادر نوشتن" hint="هر خط جهت خودش را می‌گیرد: خط فارسی راست و خط انگلیسی چپ." />
          <Switch v-model="everywhere" icon="globe" label="همه‌ی سایت‌ها" hint="متن فارسی در هر سایتی راست‌چین می‌شود، نه فقط سایت‌های فهرست. صفحه‌ای که فارسی ندارد دست نمی‌خورد و سایت‌هایی که خودشان راست‌چین‌اند هم همین‌طور. مرورگر یک بار اجازه می‌خواهد." />
        </Panel>

        <section class="card sites rows" :class="{ off: !rtl.enabled }">
          <SiteChips v-for="g in SITE_GROUPS" :key="g.id" v-model="rtl.sites" :title="g.label" :icon="g.icon" :keys="g.keys" :disabled="!rtl.enabled" />
        </section>

        <Panel title="سایت‌های دیگر" icon="addSite" :hint="rtl.everywhere ? 'این سایت‌ها حتی اگر خودشان راست‌چین باشند، درست می‌شوند.' : 'نشانی هر سایتی را که بخواهید اضافه کنید؛ مرورگر یک بار اجازه می‌خواهد.'">
          <HostList v-model="customSites" :normalize="sitePattern" placeholder="https://example.com" empty="هنوز سایتی اضافه نکرده‌اید." />
        </Panel>

        <Panel v-if="rtl.everywhere" title="سایت‌های خاموش" icon="ban" hint="راست‌چین در این سایت‌ها کار نمی‌کند. از پنجره‌ی افزونه هم می‌توانید هر سایت را خاموش کنید.">
          <HostList v-model="rtl.offSites" :normalize="sitePattern" placeholder="https://example.com" empty="فهرست خالی است." />
        </Panel>

        <Panel v-if="picks" title="بخش‌های راست‌چین‌شده با دست" icon="pick" hint="در هر سایتی، راست‌کلیک ← «راست‌چین کردن یک بخش از صفحه»، یا از پنجره‌ی افزونه. بخش انتخاب‌شده در بازدیدهای بعد هم راست‌چین می‌ماند.">
          <ul v-if="Object.keys(picks.sites).length" class="files">
            <li v-for="(list, host) in picks.sites" :key="host">
              <Icon name="globe" :size="16" />
              <span class="name" dir="ltr">{{ host }}</span>
              <span class="muted">{{ fa(list.length) }} بخش</span>
              <button type="button" class="btn sm danger" @click="removePicked(String(host))"><Icon name="trash" :size="16" />حذف</button>
            </li>
          </ul>
          <p v-else class="muted pad">هنوز بخشی انتخاب نکرده‌اید.</p>
        </Panel>

        <LivePreview :s="rtl" />

        <Panel v-model="rtl.fontEnabled" title="قلم" icon="type" hint="قلم فارسی روی متن راست‌چین‌شده. اگر قلم خود سایت را ترجیح می‌دهید، خاموشش کنید.">
          <FontPicker v-model="rtl.font" />
          <Switch v-if="fonts" v-model="fonts.persianOnly" icon="text" label="فقط حروف فارسی" hint="حروف انگلیسی با قلم خود سایت می‌مانند." />
        </Panel>

        <Panel v-model="rtl.readabilityEnabled" icon="book" title="خوانایی" hint="اندازه و فاصله‌ها فقط روی متن راست‌چین‌شده اعمال می‌شوند.">
          <Field label="اندازه‌ی متن" icon="size"><Range v-model="rtl.fontSize" label="اندازه‌ی متن" :min="12" :max="24" :step="1" :format="px" /></Field>
          <Field label="فاصله‌ی خطوط" icon="lineHeight"><Range v-model="rtl.lineHeight" label="فاصله‌ی خطوط" :min="1.2" :max="2.6" :step="0.1" /></Field>
          <Field label="ضخامت قلم" icon="weight"><Range v-model="rtl.fontWeight" label="ضخامت قلم" :min="300" :max="800" :step="100" /></Field>
          <Field label="فاصله‌ی حروف" icon="spacing"><Range v-model="rtl.letterSpacing" label="فاصله‌ی حروف" :min="0" :max="2" :step="0.1" :format="px" /></Field>
          <Field label="بیشترین عرض متن" icon="width" hint="صفر یعنی بدون محدودیت.">
            <Range v-model="rtl.measure" label="بیشترین عرض متن" :min="0" :max="120" :step="10" :format="(v) => (v ? `${fa(v)} حرف` : 'آزاد')" />
          </Field>
          <Switch v-model="rtl.justify" icon="justify" label="تراز دوطرفه" />
        </Panel>

        <Panel title="اعداد" icon="hash" hint="رقم‌های انگلیسی داخل متن فارسی را تبدیل کنید.">
          <template #action><Segmented v-model="rtl.digits" label="اعداد" :options="DIGIT_OPTIONS" /></template>
        </Panel>
      </div>

      <!-- Fonts -->
      <div v-if="current === 'fonts' && fonts" class="stack">
        <Panel v-model="fonts.enabled" icon="type" title="قلم فارسی در همه‌ی سایت‌ها">
          <FontPicker v-model="fonts.font" />
          <Switch v-model="fonts.persianOnly" icon="text" label="فقط حروف فارسی" hint="حروف انگلیسی با قلم خود سایت می‌مانند. روی متن راست‌چین‌شده هم اثر دارد." />
          <Switch v-model="fonts.inputs" icon="input" label="کادرهای نوشتن هم تغییر کنند" />
          <Field label="اندازه‌ی قلم" icon="size" hint="فقط حروف بزرگ‌تر یا کوچک‌تر می‌شوند؛ چیدمان سایت دست نمی‌خورد.">
            <Range v-model="fonts.size" label="اندازه‌ی قلم" :min="80" :max="150" :step="5" :format="(v) => `${fa(v)}٪`" />
          </Field>
        </Panel>

        <Panel title="قلم جدا برای هر سایت" icon="pin" hint="از پنجره‌ی افزونه، روی هر سایت «قلم و اندازه‌ی جدا برای این سایت» را روشن کنید. روی سایت‌های راست‌چین، همین قلم برای متن راست‌چین هم به کار می‌رود.">
          <ul v-if="Object.keys(fonts.sites).length" class="files">
            <li v-for="(f, host) in fonts.sites" :key="host" class="site-font">
              <Icon name="globe" :size="16" />
              <span class="name" dir="ltr">{{ host }}</span>
              <select :value="f.font" :aria-label="`قلم ${host}`" @change="setSiteFont(String(host), { font: ($event.target as HTMLSelectElement).value as FontChoice })">
                <option v-for="n in FONT_NAMES" :key="n" :value="n">{{ FONTS[n].label }}</option>
                <option v-for="c in customFonts" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
              <Range :model-value="f.size" :label="`اندازه‌ی قلم ${host}`" :min="80" :max="150" :step="5" :format="(v) => `${fa(v)}٪`" @update:model-value="setSiteFont(String(host), { size: $event })" />
              <button type="button" class="btn sm danger" :aria-label="`حذف ${host}`" @click="removeSiteFont(String(host))"><Icon name="trash" :size="16" /></button>
            </li>
          </ul>
          <p v-else class="muted pad">هنوز سایتی تنظیم جدا ندارد.</p>
        </Panel>

        <Panel title="قلم‌های شما" icon="upload" hint="پرونده‌ی woff2، woff، ttf یا otf تا ۴ مگابایت، قلمی از Google Fonts یا قلمی که روی رایانه نصب است. همه فقط در همین مرورگر نگه داشته می‌شوند.">
          <AddFont />
          <ul v-if="customFonts.length" class="files">
            <li v-for="f in customFonts" :key="f.id">
              <Icon name="type" :size="16" />
              <span class="name">{{ f.name }}</span>
              <span class="muted">{{ f.source === 'local' ? 'نصب‌شده روی رایانه' : f.source === 'google' ? `${kb(f.size)}، از Google Fonts` : kb(f.size) }}</span>
              <button type="button" class="btn sm danger" @click="removeFont(f.id)"><Icon name="trash" :size="16" />حذف</button>
            </li>
          </ul>
          <p v-else class="muted pad">برای افزودن، در فهرست قلم‌ها روی «قلم خودتان» بزنید.</p>
        </Panel>

        <Panel title="سایت‌های مستثنی" icon="ban" hint="قلم این سایت‌ها دست نمی‌خورد.">
          <HostList v-model="fonts.excluded" empty="فهرست خالی است." />
        </Panel>
      </div>

      <!-- Translate -->
      <div v-if="current === 'translate' && tr" class="stack">
        <Panel v-model="tr.enabled" icon="cursor" title="ترجمه‌ی متن انتخاب‌شده" hint="برای ترجمه‌ی کل صفحه از پنجره‌ی افزونه، منوی راست‌کلیک یا Alt + Shift + T استفاده کنید.">
          <Switch v-model="tr.selectionIcon" icon="select" label="دکمه‌ی ترجمه کنار متن انتخاب‌شده" />
          <Switch v-model="tr.shiftTrigger" icon="keyboard" label="ترجمه با فشردن Shift بعد از انتخاب" />
          <Switch v-model="tr.dblclick" icon="dict" label="معنی واژه با دو بار کلیک" hint="روی یک واژه دو بار کلیک کنید تا ترجمه و معنی‌هایش بیاید." />
        </Panel>

        <Panel title="ترجمه‌ی نوشته پیش از فرستادن" icon="input" hint="فارسی بنویسید، روی کادر راست‌کلیک کنید و «ترجمه‌ی نوشته‌ی این کادر» را بزنید؛ متن همان‌جا ترجمه می‌شود. اگر نوشته از قبل به این زبان باشد، به زبان مقصد برمی‌گردد. با Ctrl + Z برمی‌گردد.">
          <Field label="ترجمه به" icon="flag"><LangSelect v-model="tr.fieldTarget" /></Field>
        </Panel>

        <Panel title="زبان‌ها" icon="translate">
          <Field label="زبان مبدأ" icon="globe"><LangSelect v-model="tr.source" auto /></Field>
          <Field label="زبان مقصد" icon="flag"><LangSelect v-model="tr.target" /></Field>
          <Field label="اگر متن به زبان مقصد بود، ترجمه به" icon="swap"><LangSelect v-model="tr.fallbackTarget" /></Field>
        </Panel>

        <Panel title="سرویس ترجمه" icon="cloud" hint="کلیدها فقط روی همین مرورگر ذخیره می‌شوند و فقط برای همان سرویس فرستاده می‌شوند.">
          <Field label="سرویس" icon="cloud">
            <select v-model="tr.provider">
              <option v-for="[id, label] in providerChoices" :key="id" :value="id">{{ label }}</option>
            </select>
          </Field>
          <template v-if="tr.provider === 'browser'">
            <Field label="مدل زبان" icon="download" :hint="builtInState || 'ترجمه روی همین رایانه انجام می‌شود و متن جایی فرستاده نمی‌شود. برای هر جفت زبان، مدل یک بار دانلود می‌شود. زبان مبدأ خودکار تشخیص داده می‌شود.'">
              <button class="btn" type="button" :disabled="!builtIn" @click="prepareBuiltIn"><Icon name="download" :size="16" />آماده کردن</button>
            </Field>
          </template>
          <template v-if="tr.provider === 'deepl'">
            <Field label="کلید API" icon="key" hint="پیش از استفاده بررسی کنید DeepL زبان مقصد شما را دارد."><input v-model.lazy="tr.deeplKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <KeyGuide id="deepl" />
            <Field label="دسترسی به DeepL" icon="unlock" :hint="deeplAccess || 'یک بار لازم است.'"><button class="btn" type="button" @click="grantDeepl"><Icon name="unlock" :size="16" />اجازه دادن</button></Field>
          </template>
          <template v-if="tr.provider === 'gemini'">
            <Field label="کلید API" icon="key" hint="رایگان، از Google AI Studio."><input v-model.lazy="tr.geminiKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <KeyGuide id="gemini" />
            <Field label="مدل" icon="cpu"><input v-model.lazy="tr.geminiModel" type="text" dir="ltr" /></Field>
          </template>
          <template v-if="tr.provider === 'openai'">
            <Field label="نشانی API" icon="link" hint="برای OpenRouter، DeepSeek، Ollama و… نشانی آن را بگذارید."><input v-model.lazy="tr.openaiUrl" type="url" dir="ltr" /></Field>
            <Field label="کلید API" icon="key"><input v-model.lazy="tr.openaiKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <Field label="مدل" icon="cpu"><input v-model.lazy="tr.openaiModel" type="text" dir="ltr" /></Field>
            <Field label="دسترسی به این نشانی" icon="unlock" :hint="openaiAccess || 'یک بار لازم است.'"><button class="btn" type="button" @click="grantOpenai"><Icon name="unlock" :size="16" />اجازه دادن</button></Field>
            <KeyGuide :id="openaiGuide">
              <span class="presets">سرویس آماده:</span>
              <button v-for="p in OPENAI_PRESETS" :key="p.label" class="btn sm" type="button" @click="usePreset(p)">{{ p.label }}</button>
            </KeyGuide>
          </template>
        </Panel>

        <Panel v-if="assist" title="دستیار صفحه" icon="article" hint="خلاصه‌ی صفحه و پرسش درباره‌ی آن، در پنل کناری. با کلید خود شما کار می‌کند و متن صفحه فقط وقتی خودتان بخواهید فرستاده می‌شود.">
          <template #action><Segmented v-model="assist.provider" label="سرویس دستیار" :options="ASSIST_OPTIONS" /></template>
          <template v-if="assist.provider === 'gemini'">
            <Field label="کلید Gemini" icon="key" hint="رایگان، از Google AI Studio. همان کلید ترجمه است."><input v-model.lazy="tr.geminiKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <KeyGuide id="gemini" />
            <Field label="مدل" icon="cpu"><input v-model.lazy="tr.geminiModel" type="text" dir="ltr" /></Field>
          </template>
          <template v-else>
            <Field label="نشانی API" icon="link" hint="برای OpenRouter، DeepSeek، Ollama و… نشانی آن را بگذارید."><input v-model.lazy="tr.openaiUrl" type="url" dir="ltr" /></Field>
            <Field label="کلید API" icon="key" hint="همان کلید ترجمه است."><input v-model.lazy="tr.openaiKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <Field label="مدل" icon="cpu"><input v-model.lazy="tr.openaiModel" type="text" dir="ltr" /></Field>
            <Field label="دسترسی به این نشانی" icon="unlock" :hint="openaiAccess || 'یک بار لازم است.'"><button class="btn" type="button" @click="grantOpenai"><Icon name="unlock" :size="16" />اجازه دادن</button></Field>
            <KeyGuide :id="openaiGuide">
              <span class="presets">سرویس آماده:</span>
              <button v-for="p in OPENAI_PRESETS" :key="p.label" class="btn sm" type="button" @click="usePreset(p)">{{ p.label }}</button>
            </KeyGuide>
          </template>
        </Panel>

        <Panel v-model="tr.history" title="تاریخچه‌ی ترجمه" icon="history" hint="ترجمه‌هایی که خودتان می‌خواهید (نه ترجمه‌ی کل صفحه)، تا ۳۰۰ مورد، فقط در همین مرورگر. در پنل کناری ترجمه دیده می‌شود.">
          <Field label="ترجمه‌های نگه‌داشته" icon="history" :hint="historyCount ? `${fa(historyCount)} مورد` : 'خالی'">
            <button class="btn sm danger" type="button" :disabled="!historyCount" @click="clearHistory"><Icon name="trash" :size="16" />پاک کردن</button>
          </Field>
        </Panel>

        <Panel title="سایت‌های مستثنی" icon="ban" hint="ترجمه‌ی متن انتخاب‌شده در این سایت‌ها خاموش است.">
          <HostList v-model="tr.excluded" empty="فهرست خالی است." />
        </Panel>
      </div>

      <!-- Capture -->
      <div v-if="current === 'capture' && cap" class="stack">
        <Panel title="بعد از گرفتن تصویر" icon="camera">
          <Switch v-model="cap.openEditor" icon="pen" label="باز کردن ویرایشگر" hint="اگر خاموش باشد، تصویر مستقیم دانلود می‌شود." />
          <Field label="قالب ذخیره" icon="image" hint="PNG بدون افت کیفیت است و JPG حجم کمتری دارد.">
            <Segmented v-model="cap.format" label="قالب ذخیره" :options="FORMAT_OPTIONS" />
          </Field>
          <Field label="تأخیر پیش از گرفتن" icon="timer" hint="برای وقتی که باید اول منویی را باز کنید. برای بخش دیده‌شده و تمام صفحه.">
            <Segmented v-model="delay" label="تأخیر" :options="DELAY_OPTIONS" />
          </Field>
          <Field v-if="cap.format === 'jpeg'" label="کیفیت JPG" icon="sliders">
            <Range v-model="cap.quality" label="کیفیت JPG" :min="0.5" :max="1" :step="0.02" :format="(v) => `${fa(Math.round(v * 100))}٪`" />
          </Field>
        </Panel>
        <Panel title="میان‌برها" icon="keyboard">
          <div v-for="s in SHORTCUTS" :key="s.label" class="shortcut">
            <span class="sc-label"><Icon :name="s.icon" :size="18" />{{ s.label }}</span>
            <span v-if="!s.keys.length" class="muted">بدون میان‌بر؛ با دکمه‌ی پایین تعیین کنید</span>
            <span v-else class="keys"><template v-for="(k, i) in s.keys" :key="k"><span v-if="i" class="plus">+</span><kbd>{{ k }}</kbd></template></span>
          </div>
          <div class="shortcut"><button class="btn sm" type="button" @click="openShortcuts"><Icon name="keyboard" :size="16" />تغییر میان‌برها</button></div>
        </Panel>
      </div>

      <!-- Persian tools -->
      <div v-if="current === 'persian' && fixer && jalali && money" class="stack">
        <Panel v-model="fixer.enabled" icon="fix" title="نوشته‌ی فارسی" hint="میان‌بر Alt + Shift + F یا راست‌کلیک روی کادر متن: نیم‌فاصله، «ی» و «ک» فارسی، ویرگول و علامت سؤال فارسی؛ و اگر با صفحه‌کلید انگلیسی نوشته باشید (sghl)، تبدیل به «سلام».">
          <Switch v-model="fixer.arabicLetters" icon="text" label="«ي» و «ك» عربی، هنگام نوشتن فارسی شوند" />
          <Switch v-model="fixer.autoZwnj" icon="input" label="نیم‌فاصله‌ی خودکار بعد از «می» و «نمی»" hint="با زدن فاصله بعد از «می» در ابتدای کلمه، نیم‌فاصله گذاشته می‌شود." />
          <Switch v-model="fixer.latinDigits" icon="hash" label="رقم انگلیسی در کادرهای عددی" hint="در کادر شماره‌ی موبایل، کد تأیید، شماره‌ی کارت و مانند این‌ها، رقم فارسی هنگام نوشتن یا چسباندن انگلیسی می‌شود؛ بسیاری از سایت‌ها ۰۹۱۲ را قبول نمی‌کنند." />
          <Switch v-model="fixer.checkIds" icon="idCard" label="بررسی کد ملی، کارت، شبا، موبایل و کد پستی در فرم‌ها" hint="زیر کادر، برچسب کوچکی می‌گوید شماره درست است یا نه، و نام بانک یا اپراتور را می‌نویسد. همه در همین مرورگر بررسی می‌شود." />
        </Panel>
        <Panel v-if="write" v-model="write.enabled" icon="write" title="دستیار نگارش" hint="در هر کادر متن، گوشه‌ی کادر نشانی با تعداد ایرادها می‌آید: نیم‌فاصله، «ی» و «ک» فارسی، نشانه‌های نگارشی، فاصله‌ها، واژه‌ی تکراری و گیومه. با کلیک روی ایراد اصلاحش کنید، یا از همان نشان، شمار واژه‌ها و نویسه‌ها را ببینید و متن را با هوش مصنوعی بازنویسی کنید. Google Docs پشتیبانی نمی‌شود.">
          <Switch v-model="write.underline" icon="wave" label="خط موج‌دار زیر ایرادها" :disabled="!write.enabled" />
          <Switch v-model="languageTool" icon="globe" label="بررسی انگلیسی و زبان‌های دیگر با LanguageTool" hint="متن کادر برای سرویس رایگان languagetool.org فرستاده می‌شود. بررسی فارسی همیشه در همین مرورگر انجام می‌شود." :disabled="!write.enabled" />
          <p v-if="ltNote" class="muted pad">{{ ltNote }}</p>
          <p class="muted pad">بازنویسی (روان‌تر، رسمی، دوستانه، کوتاه‌تر) با کلید Gemini یا OpenAI بخش ترجمه کار می‌کند و متن فقط وقتی دکمه را بزنید فرستاده می‌شود.</p>
        </Panel>
        <Panel title="ابزارهای فارسی" icon="toolbox" hint="در صفحه‌ای جدا، همه روی همین دستگاه: تقویم شمسی با تعطیلی‌ها و مناسبت‌ها، تبدیل شمسی و میلادی و قمری، فاصله‌ی دو تاریخ و سن، بررسی کد ملی و کارت و شبا و موبایل و کد پستی، عدد به حروف و نشانی انگلیسی.">
          <div class="tool-links pad">
            <a v-for="t in TOOL_LINKS" :key="t.id" class="btn soft sm" :href="`/ui/tools/index.html#${t.id}`" target="_blank"><Icon :name="t.icon" :size="16" />{{ t.label }}</a>
          </div>
        </Panel>
        <Panel v-if="write" title="واژه‌نامه‌ی شما" icon="dict" hint="واژه‌هایی که دستیار نگارش ایراد نمی‌گیرد.">
          <HostList v-model="write.dictionary" :normalize="dictWord" placeholder="واژه" empty="هنوز واژه‌ای اضافه نشده است." />
        </Panel>
        <Panel v-if="write" title="سایت‌های بدون دستیار نگارش" icon="ban">
          <HostList v-model="write.excluded" empty="فهرست خالی است." />
        </Panel>
        <Panel v-model="jalali.enabled" icon="calendar" title="تاریخ شمسی" hint="تاریخ‌هایی مثل Dec 13, 2026 یا 2026-12-13 در همه‌ی سایت‌ها شمسی نشان داده می‌شوند. نشانگر موس روی تاریخ، اصل آن را نشان می‌دهد.">
          <div class="sample"><span dir="ltr">Dec 13, 2026</span><Icon name="arrowLeft" :size="16" /><span>۲۲ آذر ۱۴۰۵</span></div>
        </Panel>
        <Panel title="سایت‌های مستثنی از تاریخ شمسی" icon="ban">
          <HostList v-model="jalali.excluded" empty="فهرست خالی است." />
        </Panel>
        <Panel v-model="money.enabled" icon="coins" title="ریال و تومان" hint="نشانگر موس را روی قیمتی به ریال نگه دارید تا معادلش به تومان، و برای مبلغ‌های بزرگ به حروف (مثل ۱۲٫۵ میلیون تومان)، نشان داده شود. چیزی در صفحه عوض نمی‌شود." />
      </div>

      <!-- AI usage -->
      <div v-if="current === 'prompts' && promptSet" class="stack">
        <Panel title="پرامپت‌های من" icon="chats2" :hint="`${promptSet.prompts.length.toLocaleString('fa')} پرامپت. هر تغییری همان لحظه ذخیره می‌شود.`">
          <template #action>
            <button type="button" class="btn primary" @click="addPrompt"><Icon name="plus" :size="16" />پرامپت تازه</button>
          </template>
          <div v-for="p in promptSet.prompts" :key="p.id" class="prompt-row">
            <input v-model="p.title" type="text" dir="auto" maxlength="80" placeholder="نام، مثلاً «خلاصه»" aria-label="نام پرامپت" />
            <textarea v-model="p.text" rows="3" dir="auto" maxlength="8000" placeholder="متن پرامپت" aria-label="متن پرامپت" />
            <button type="button" class="icon-btn" title="حذف" aria-label="حذف این پرامپت" @click="removePrompt(p.id)"><Icon name="trash" :size="18" /></button>
          </div>
          <p v-if="!promptSet.prompts.length" class="empty">هنوز پرامپتی ندارید. با «پرامپت تازه» یکی بسازید.</p>
        </Panel>
      </div>

      <div v-if="current === 'usage' && usage" class="stack">
        <Panel v-model="usage.enabled" icon="gauge" title="سنجش مصرف" hint="عددها از حساب خودتان، وقتی سایت سرویس در یکی از زبانه‌ها باز است، خوانده می‌شوند و از مرورگر بیرون نمی‌روند. نتیجه در پنجره‌ی افزونه، بخش «مصرف».">
          <Switch v-for="id in WEB_SERVICES" :key="id" :model-value="serviceOn(id)" icon="sparkle" :label="SERVICES[id].label" :hint="SERVICES[id].note" @update:model-value="setService(id, $event)" />
        </Panel>
        <Panel v-model="usage.notify" icon="bell" title="خبر دادن" hint="یک بار در هر دوره، وقتی مصرف از این حد گذشت.">
          <Field label="حد هشدار" icon="sliders">
            <Range v-model="usage.threshold" label="حد هشدار" :min="50" :max="95" :step="5" :format="(v) => `${fa(v)}٪`" />
          </Field>
          <Switch v-model="usage.notifyReset" icon="refresh" label="خبر دادن وقتی سهمیه دوباره پر شد" />
        </Panel>
        <Panel title="سرویس‌های با کلید API" icon="key" hint="کلید فقط روی همین مرورگر می‌ماند و فقط برای خواندن موجودی به همان سرویس فرستاده می‌شود.">
          <Field label="DeepSeek" icon="key" :hint="keyAccess.deepseek || 'بعد از وارد کردن کلید، «اجازه» را بزنید.'">
            <input v-model.lazy="usage.deepseekKey" type="password" dir="ltr" autocomplete="off" aria-label="کلید DeepSeek" />
            <button class="btn sm" type="button" :disabled="!usage.deepseekKey" @click="grantKey('deepseek')"><Icon name="unlock" :size="16" />اجازه</button>
          </Field>
          <KeyGuide id="deepseek" />
          <Field label="OpenRouter" icon="key" :hint="keyAccess.openrouter || 'بعد از وارد کردن کلید، «اجازه» را بزنید.'">
            <input v-model.lazy="usage.openrouterKey" type="password" dir="ltr" autocomplete="off" aria-label="کلید OpenRouter" />
            <button class="btn sm" type="button" :disabled="!usage.openrouterKey" @click="grantKey('openrouter')"><Icon name="unlock" :size="16" />اجازه</button>
          </Field>
          <KeyGuide id="openrouter" />
        </Panel>
        <Panel title="سرویس‌هایی که نمی‌شود سنجید" icon="info">
          <Field v-for="u in UNSUPPORTED" :key="u.label" :label="u.label" :hint="u.why" icon="warning" />
        </Panel>
      </div>

      <!-- Appearance -->
      <div v-if="current === 'appearance' && ui" class="stack">
        <Panel title="حالت نمایش" icon="theme">
          <template #action><Segmented v-model="ui.theme" label="حالت نمایش" :options="THEME_OPTIONS" /></template>
        </Panel>
        <Panel title="رنگ اصلی" icon="palette" hint="رنگ دکمه‌ها، کلیدها و انتخاب‌ها.">
          <template #action>
            <div class="swatches" role="radiogroup" aria-label="رنگ اصلی">
              <button
                v-for="a in ACCENTS"
                :key="a"
                type="button"
                role="radio"
                class="swatch"
                :data-accent="a"
                :aria-checked="ui.accent === a"
                :title="ACCENT_LABELS[a]"
                :aria-label="ACCENT_LABELS[a]"
                @click="ui.accent = a"
              />
            </div>
          </template>
        </Panel>
        <Panel title="قلم وب‌پاد" icon="type" hint="قلم همه‌ی صفحه‌های وب‌پاد و کادرهایی که روی سایت‌ها باز می‌کند، مثل ترجمه، جست‌وجو و قیمت تومانی.">
          <FontPicker v-model="ui.font" />
        </Panel>
      </div>

      <!-- About -->
      <div v-if="current === 'about'" class="stack">
        <Panel title="پشتیبان‌گیری و بازگردانی" icon="download" hint="همه‌ی تنظیمات، پرامپت‌ها، تاریخچه‌ی ترجمه و قلم‌های افزوده در یک پرونده؛ برای مرورگر یا رایانه‌ی دیگر، یا پیش از پاک کردن افزونه.">
          <Switch v-model="backupSecrets" icon="key" label="کلیدهای API هم در پرونده باشند" hint="خاموش باشد، کلیدها در پرونده نمی‌آیند و هنگام بازگردانی، کلیدهای فعلی می‌مانند." />
          <Field label="ذخیره‌ی پشتیبان" icon="download" :hint="backupState || 'یک پرونده‌ی JSON دانلود می‌شود.'">
            <button class="btn" type="button" @click="saveBackup"><Icon name="download" :size="16" />ذخیره</button>
          </Field>
          <Field label="بازگردانی از پرونده" icon="upload" :hint="restoreState || 'تنظیمات فعلی با تنظیمات پرونده جایگزین می‌شود.'">
            <input ref="restoreInput" type="file" accept="application/json,.json" hidden @change="restoreBackup" />
            <button class="btn" type="button" @click="restoreInput?.click()"><Icon name="upload" :size="16" />انتخاب پرونده</button>
          </Field>
        </Panel>

        <Panel v-if="ui" title="نسخه‌ی تازه" icon="refresh" :hint="storeCopy ? 'این نسخه از فروشگاه نصب شده و خودش به‌روز می‌شود.' : 'نسخه‌ای که دستی نصب شده خودش به‌روز نمی‌شود؛ وب‌پاد روزی یک بار فهرست نسخه‌ها را در گیت‌هاب نگاه می‌کند و خبرتان می‌کند.'">
          <Switch v-model="ui.checkUpdates" :disabled="storeCopy" icon="bell" label="خبر دادن از نسخه‌ی تازه" />
          <Field label="نسخه‌ی نصب‌شده" icon="info" :hint="updateState || (updateInfo ? `نسخه‌ی ${faVersion(updateInfo.version)} آمده است.` : '')">
            <span class="badge neutral" dir="ltr">v{{ version }}</span>
            <a v-if="updateInfo" class="btn primary" :href="updateInfo.url" target="_blank" rel="noopener"><Icon name="external" :size="16" />دریافت</a>
            <button v-else-if="!storeCopy" class="btn" type="button" :disabled="!ui.checkUpdates" @click="checkNow"><Icon name="refresh" :size="16" />بررسی الان</button>
          </Field>
        </Panel>

        <section class="card about">
          <img src="/icons/128.png" width="72" height="72" alt="" />
          <div>
            <h2>وب‌پاد <span class="badge neutral" dir="ltr">v{{ version }}</span></h2>
            <p>وب‌پاد رایگان و متن‌باز است و با مجوز AGPL-3.0 منتشر می‌شود. هیچ داده‌ای جمع نمی‌کند؛ تنظیمات فقط روی همین مرورگر ذخیره می‌شوند و متن فقط برای ترجمه، به سرویسی که خودتان انتخاب کرده‌اید فرستاده می‌شود.</p>
            <p>موتور راست‌چین از <a href="https://github.com/NaxonM/hamsoo" target="_blank" rel="noopener">همسو</a> و قلم‌ها از <a href="https://github.com/mimalef70/fontara" target="_blank" rel="noopener">فونت‌آرا</a> و <a href="https://github.com/dastyar-io/dastkhat-font" target="_blank" rel="noopener">دستخط</a> آمده‌اند. سپاس از سازندگانشان و طراحان قلم‌های فارسی.</p>
            <div class="links">
              <a class="btn" href="https://github.com/da3m0nz/WebPod" target="_blank" rel="noopener"><Icon name="github" :size="16" />کد منبع</a>
              <a class="btn" href="https://github.com/da3m0nz/WebPod/issues" target="_blank" rel="noopener"><Icon name="bug" :size="16" />گزارش مشکل</a>
              <a class="btn" href="https://github.com/da3m0nz/WebPod/blob/main/PRIVACY.md" target="_blank" rel="noopener"><Icon name="shield" :size="16" />حریم خصوصی</a>
            </div>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>

<style scoped>
.layout {
  min-height: 100vh;
}
.appbar {
  position: sticky;
  top: 0;
  z-index: 5;
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
  backdrop-filter: var(--blur);
}
.appbar-in,
.tabs {
  max-width: 880px;
  margin: 0 auto;
  padding: 0 24px;
}
.appbar-in {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 60px;
}
.appbar img {
  border-radius: var(--r-sm);
  box-shadow: 0 4px 12px -4px var(--accent);
}
.appbar strong {
  font-size: var(--fs-2xl);
  font-weight: 600;
}
.crumb {
  color: var(--text-3);
}
.crumb::before {
  content: '/';
  margin-inline-end: 10px;
}
.appbar .badge {
  margin-inline-end: auto;
}
.gh {
  text-decoration: none;
}
.tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.tabs button {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-base);
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}
.tabs button:hover {
  color: var(--text);
}
.tabs button[aria-current='page'] {
  border-image: var(--grad) 1;
  color: var(--accent-strong);
  font-weight: 600;
}

main {
  max-width: 880px;
  margin: 0 auto;
  padding: 32px 24px 80px;
}
.page-head {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: 18px;
  min-height: 132px;
  margin-bottom: 20px;
  padding: 24px;
  overflow: hidden;
}
.icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: var(--r-xl);
  background: var(--tile);
  color: var(--text);
}
h1 {
  margin: 0;
  font-size: var(--fs-3xl);
  font-weight: 600;
  line-height: var(--lh-tight);
}
.page-head p {
  max-width: 52ch;
  margin: 2px 0 0;
  color: var(--text-2);
}
.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sites.off {
  opacity: 0.55;
}
.pad {
  margin: 0;
  padding: 16px;
}
.files {
  list-style: none;
  margin: 0;
  padding: 8px 16px;
}
.files li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  color: var(--text-2);
}
.files .name {
  flex: 1;
  color: var(--text);
  font-weight: 500;
}
.sample {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  font-size: var(--fs-base);
}
.sample svg {
  color: var(--icon);
}
.site-font {
  flex-wrap: wrap;
}
.site-font select {
  width: 150px;
}
.shortcut {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 8px 16px;
}
.keys {
  display: flex;
  align-items: center;
  gap: 6px;
  direction: ltr;
}
.sc-label {
  display: flex;
  align-items: center;
  gap: 12px;
}
.sc-label svg {
  color: var(--icon);
}
.plus {
  color: var(--text-3);
  font-size: var(--fs-sm);
}
.swatches {
  display: flex;
  gap: 10px;
}
.swatch {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
}
.swatch[aria-checked='true'] {
  box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--accent);
}
.about {
  display: flex;
  gap: 20px;
  padding: 24px;
}
.about img {
  border-radius: var(--r-xl);
}
.about h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
  font-size: var(--fs-2xl);
}
.about p {
  margin: 0 0 10px;
  color: var(--text-2);
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.links .btn {
  text-decoration: none;
}

@media (max-width: 640px) {
  .appbar-in,
  .tabs,
  main {
    padding-inline: 12px;
  }
  .crumb {
    display: none;
  }
}
.prompt-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  padding: 12px 16px;
}
.prompt-row input {
  grid-column: 1;
}
.prompt-row textarea {
  grid-column: 1;
  min-height: 76px;
}
.prompt-row .icon-btn {
  grid-column: 2;
  grid-row: 1;
  align-self: start;
}
.empty {
  margin: 0;
  padding: 16px;
  color: var(--text-3);
  font-size: var(--fs-md);
}
.presets {
  align-self: center;
  margin-inline-start: 6px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.tool-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tool-links a {
  text-decoration: none;
}
</style>
