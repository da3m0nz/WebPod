<script setup lang="ts">
import { computed, ref } from 'vue';
import { GROUPS, SITES, type SiteGroup } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import { removeCustomFont, type CustomFontId } from '@/shared/custom-fonts';
import { ACCENTS, captureStore, fontStore, rtlStore, translateStore, uiStore, type Accent, type ProviderId } from '@/shared/settings';
import Field from '../components/Field.vue';
import FontPicker from '../components/FontPicker.vue';
import HostList from '../components/HostList.vue';
import { asciiField, glowFrom, halftone } from '../art';
import Icon, { type IconName } from '../components/Icon.vue';
import LangSelect from '../components/LangSelect.vue';
import LivePreview from '../components/LivePreview.vue';
import Panel from '../components/Panel.vue';
import Range from '../components/Range.vue';
import Segmented from '../components/Segmented.vue';
import SiteChips from '../components/SiteChips.vue';
import Switch from '../components/Switch.vue';
import { useCustomFonts } from '../useCustomFonts';
import { useStore } from '../useStore';

const rtl = useStore(rtlStore);
const fonts = useStore(fontStore);
const tr = useStore(translateStore);
const cap = useStore(captureStore);
const ui = useStore(uiStore);

type SectionId = 'rtl' | 'fonts' | 'translate' | 'capture' | 'appearance' | 'about';
const SECTIONS: readonly { id: SectionId; label: string; icon: IconName; lead: string }[] = [
  {
    id: 'rtl',
    label: 'راست‌چین سایت‌ها',
    icon: 'rtl',
    lead: 'متن فارسی در سایت‌های پرکاربرد، از چت‌های هوش مصنوعی تا گیت‌هاب و وردپرس، راست‌چین و خوانا می‌شود.',
  },
  { id: 'fonts', label: 'قلم سایت‌ها', icon: 'type', lead: 'قلم همه‌ی سایت‌ها به قلم فارسی دلخواه شما تغییر می‌کند. کد، فرمول و آیکون‌ها دست نمی‌خورند.' },
  { id: 'translate', label: 'ترجمه', icon: 'translate', lead: 'متنی را انتخاب کنید و روی دکمه‌ی وب‌پاد بزنید یا Shift را فشار دهید.' },
  { id: 'capture', label: 'اسکرین‌شات', icon: 'camera', lead: 'از پنجره‌ی افزونه، منوی راست‌کلیک یا میان‌بر، تصویر بگیرید و همان‌جا ویرایش کنید.' },
  { id: 'appearance', label: 'ظاهر', icon: 'palette', lead: 'رنگ و حالت روشن یا تیره‌ی صفحه‌های وب‌پاد را انتخاب کنید.' },
  { id: 'about', label: 'درباره', icon: 'info', lead: 'جعبه‌ابزار فارسی مرورگر، رایگان و متن‌باز.' },
];
const isSection = (id: string): id is SectionId => SECTIONS.some((s) => s.id === id);
const current = ref<SectionId>(isSection(location.hash.slice(1)) ? (location.hash.slice(1) as SectionId) : 'rtl');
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

/** Header art: a halftone fading from the far corner, and an ASCII field beside it. */
const HALFTONE = halftone('head', 520, 160, 7, (x, y) => 0.95 - Math.hypot(x * 1.15, (y - 0.1) * 0.8) * 1.45);
const ASCII = asciiField('head', 46, 9, glowFrom(0.08, 0.3, 0.9, 1.6));

/** Built-in sites, grouped for the chips. */
const SITE_GROUPS = (Object.keys(GROUPS) as SiteGroup[]).map((g) => ({
  id: g,
  label: GROUPS[g],
  keys: Object.keys(SITES).filter((k) => SITES[k]!.group === g),
}));

const PROVIDER_LABELS: Record<ProviderId, string> = {
  google: 'گوگل (رایگان)',
  microsoft: 'مایکروسافت (رایگان)',
  gemini: 'Gemini (با کلید API)',
  openai: 'OpenAI و سرویس‌های سازگار (با کلید API)',
};

const ACCENT_LABELS: Record<Accent, string> = { green: 'سبز', blue: 'آبی', violet: 'بنفش', amber: 'کهربایی', rose: 'گلی' };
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
const FORMAT_OPTIONS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPG' },
] as const;

const fa = (n: number) => n.toLocaleString('fa');
const px = (n: number) => `${fa(n)}px`;
const kb = (bytes: number) => `${fa(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;
const version = ext.runtime.getManifest().version;
const versionFa = version.split('.').map((n) => fa(Number(n))).join('٫');

const customFonts = useCustomFonts();
/** Delete an uploaded font; settings that used it go back to Vazirmatn. */
async function removeFont(id: CustomFontId) {
  if (rtl.value?.font === id) rtl.value.font = 'Vazirmatn';
  if (fonts.value?.font === id) fonts.value.font = 'Vazirmatn';
  await removeCustomFont(id);
}

/** OpenAI-compatible endpoints can be any host: ask for access to the one entered. */
const openaiAccess = ref('');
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

const SHORTCUTS = [
  { keys: ['Alt', 'Shift', 'R'], label: 'روشن و خاموش کردن راست‌چین' },
  { keys: ['Alt', 'Shift', 'S'], label: 'اسکرین‌شات از یک ناحیه' },
  { keys: ['Alt', 'Shift', 'T'], label: 'ترجمه‌ی صفحه' },
];
const openShortcuts = () => void ext.tabs.create({ url: 'chrome://extensions/shortcuts' });
</script>

<template>
  <div class="layout">
    <header class="appbar">
      <div class="appbar-in">
        <img src="/icons/48.png" width="32" height="32" alt="" />
        <strong>وب‌پاد</strong>
        <span class="crumb">تنظیمات</span>
        <span class="badge neutral">{{ versionFa }}</span>
        <a class="icon-btn gh" href="https://github.com/da3m0nz/WebPod" target="_blank" rel="noopener" title="کد منبع در گیت‌هاب" aria-label="کد منبع در گیت‌هاب">
          <Icon name="external" :size="18" />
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
          <span>{{ s.label }}</span>
        </button>
      </nav>
    </header>

    <main>
      <header class="page-head glass" :style="{ '--art': HALFTONE }">
        <span class="halftone" aria-hidden="true" />
        <pre class="ascii" aria-hidden="true">{{ ASCII }}</pre>
        <span class="icon"><Icon :name="section.icon" :size="22" /></span>
        <div>
          <code dir="ltr">webpod://{{ section.id }}</code>
          <h1>{{ section.label }}</h1>
          <p>{{ section.lead }}</p>
        </div>
      </header>

      <!-- RTL -->
      <div v-if="current === 'rtl' && rtl" class="stack">
        <Panel v-model="rtl.enabled" title="راست‌چین" hint="میان‌بر: Alt+Shift+R">
          <Switch v-model="rtl.cleanCopy" label="کپی سالم" hint="متن کپی‌شده، چه با Ctrl+C و چه با دکمه‌ی کپی خود سایت، در Word و Google Docs جهت و ساختار درست را نگه می‌دارد." />
          <Switch v-model="rtl.inputDir" label="جهت خودکار در کادر نوشتن" hint="وقتی فارسی می‌نویسید، کادر پیام راست‌چین می‌شود." />
        </Panel>

        <section class="card sites rows" :class="{ off: !rtl.enabled }">
          <SiteChips v-for="g in SITE_GROUPS" :key="g.id" v-model="rtl.sites" :title="g.label" :keys="g.keys" :disabled="!rtl.enabled" />
        </section>

        <Panel title="سایت‌های دیگر" hint="نشانی هر سایتی را که بخواهید اضافه کنید؛ مرورگر یک بار اجازه می‌خواهد.">
          <HostList v-model="customSites" :normalize="sitePattern" placeholder="https://example.com" empty="هنوز سایتی اضافه نکرده‌اید." />
        </Panel>

        <LivePreview :s="rtl" />

        <Panel v-model="rtl.fontEnabled" title="قلم" hint="قلم فارسی روی متن راست‌چین‌شده. اگر قلم خود سایت را ترجیح می‌دهید، خاموشش کنید.">
          <FontPicker v-model="rtl.font" />
        </Panel>

        <Panel v-model="rtl.readabilityEnabled" title="خوانایی" hint="اندازه و فاصله‌ها فقط روی متن راست‌چین‌شده اعمال می‌شوند.">
          <Field label="اندازه‌ی متن"><Range v-model="rtl.fontSize" label="اندازه‌ی متن" :min="12" :max="24" :step="1" :format="px" /></Field>
          <Field label="فاصله‌ی خطوط"><Range v-model="rtl.lineHeight" label="فاصله‌ی خطوط" :min="1.2" :max="2.6" :step="0.1" /></Field>
          <Field label="ضخامت قلم"><Range v-model="rtl.fontWeight" label="ضخامت قلم" :min="300" :max="800" :step="100" /></Field>
          <Field label="فاصله‌ی حروف"><Range v-model="rtl.letterSpacing" label="فاصله‌ی حروف" :min="0" :max="2" :step="0.1" :format="px" /></Field>
          <Field label="بیشترین عرض متن" hint="صفر یعنی بدون محدودیت.">
            <Range v-model="rtl.measure" label="بیشترین عرض متن" :min="0" :max="120" :step="10" :format="(v) => (v ? `${fa(v)} حرف` : 'آزاد')" />
          </Field>
          <Switch v-model="rtl.justify" label="تراز دوطرفه" />
        </Panel>

        <Panel title="اعداد" hint="رقم‌های انگلیسی داخل متن فارسی را تبدیل کنید.">
          <template #action><Segmented v-model="rtl.digits" label="اعداد" :options="DIGIT_OPTIONS" /></template>
        </Panel>
      </div>

      <!-- Fonts -->
      <div v-if="current === 'fonts' && fonts" class="stack">
        <Panel v-model="fonts.enabled" title="قلم فارسی در همه‌ی سایت‌ها">
          <FontPicker v-model="fonts.font" />
          <Switch v-model="fonts.persianOnly" label="فقط حروف فارسی" hint="حروف انگلیسی با قلم سیستم نمایش داده می‌شوند." />
          <Switch v-model="fonts.inputs" label="کادرهای نوشتن هم تغییر کنند" />
        </Panel>

        <Panel title="قلم‌های شما" hint="قلم woff2، woff، ttf یا otf تا ۴ مگابایت. پرونده فقط در همین مرورگر نگه داشته می‌شود.">
          <ul v-if="customFonts.length" class="files">
            <li v-for="f in customFonts" :key="f.id">
              <Icon name="type" :size="16" />
              <span class="name">{{ f.name }}</span>
              <span class="muted">{{ kb(f.size) }}</span>
              <button type="button" class="btn sm danger" @click="removeFont(f.id)"><Icon name="trash" :size="14" />حذف</button>
            </li>
          </ul>
          <p v-else class="muted pad">برای افزودن، در فهرست قلم‌ها روی «قلم خودتان» بزنید.</p>
        </Panel>

        <Panel title="سایت‌های مستثنی" hint="قلم این سایت‌ها دست نمی‌خورد.">
          <HostList v-model="fonts.excluded" empty="فهرست خالی است." />
        </Panel>
      </div>

      <!-- Translate -->
      <div v-if="current === 'translate' && tr" class="stack">
        <Panel v-model="tr.enabled" title="ترجمه‌ی متن انتخاب‌شده" hint="برای ترجمه‌ی کل صفحه از پنجره‌ی افزونه، منوی راست‌کلیک یا Alt+Shift+T استفاده کنید.">
          <Switch v-model="tr.selectionIcon" label="دکمه‌ی ترجمه کنار متن انتخاب‌شده" />
          <Switch v-model="tr.shiftTrigger" label="ترجمه با فشردن Shift بعد از انتخاب" />
        </Panel>

        <Panel title="زبان‌ها">
          <Field label="زبان مبدأ"><LangSelect v-model="tr.source" auto /></Field>
          <Field label="زبان مقصد"><LangSelect v-model="tr.target" /></Field>
          <Field label="اگر متن به زبان مقصد بود، ترجمه به"><LangSelect v-model="tr.fallbackTarget" /></Field>
        </Panel>

        <Panel title="سرویس ترجمه" hint="کلیدها فقط روی همین مرورگر ذخیره می‌شوند و فقط برای همان سرویس فرستاده می‌شوند.">
          <Field label="سرویس">
            <select v-model="tr.provider">
              <option v-for="(label, id) in PROVIDER_LABELS" :key="id" :value="id">{{ label }}</option>
            </select>
          </Field>
          <template v-if="tr.provider === 'gemini'">
            <Field label="کلید API" hint="از aistudio.google.com بگیرید."><input v-model.lazy="tr.geminiKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <Field label="مدل"><input v-model.lazy="tr.geminiModel" type="text" dir="ltr" /></Field>
          </template>
          <template v-if="tr.provider === 'openai'">
            <Field label="نشانی API" hint="برای OpenRouter، DeepSeek، Ollama و… نشانی آن را بگذارید."><input v-model.lazy="tr.openaiUrl" type="url" dir="ltr" /></Field>
            <Field label="کلید API"><input v-model.lazy="tr.openaiKey" type="password" dir="ltr" autocomplete="off" /></Field>
            <Field label="مدل"><input v-model.lazy="tr.openaiModel" type="text" dir="ltr" /></Field>
            <Field label="دسترسی به این نشانی" :hint="openaiAccess || 'یک بار لازم است.'"><button class="btn" type="button" @click="grantOpenai">اجازه دادن</button></Field>
          </template>
        </Panel>

        <Panel title="سایت‌های مستثنی" hint="ترجمه‌ی متن انتخاب‌شده در این سایت‌ها خاموش است.">
          <HostList v-model="tr.excluded" empty="فهرست خالی است." />
        </Panel>
      </div>

      <!-- Capture -->
      <div v-if="current === 'capture' && cap" class="stack">
        <Panel title="بعد از گرفتن تصویر">
          <Switch v-model="cap.openEditor" label="باز کردن ویرایشگر" hint="اگر خاموش باشد، تصویر مستقیم دانلود می‌شود." />
          <Field label="قالب ذخیره" hint="PNG بدون افت کیفیت است و JPG حجم کمتری دارد.">
            <Segmented v-model="cap.format" label="قالب ذخیره" :options="FORMAT_OPTIONS" />
          </Field>
          <Field v-if="cap.format === 'jpeg'" label="کیفیت JPG">
            <Range v-model="cap.quality" label="کیفیت JPG" :min="0.5" :max="1" :step="0.02" :format="(v) => `${fa(Math.round(v * 100))}٪`" />
          </Field>
        </Panel>
        <Panel title="میان‌برها">
          <div v-for="s in SHORTCUTS" :key="s.label" class="shortcut">
            <span>{{ s.label }}</span>
            <span class="keys"><kbd v-for="k in s.keys" :key="k">{{ k }}</kbd></span>
          </div>
          <div class="shortcut"><button class="btn sm" type="button" @click="openShortcuts"><Icon name="keyboard" :size="14" />تغییر میان‌برها</button></div>
        </Panel>
      </div>

      <!-- Appearance -->
      <div v-if="current === 'appearance' && ui" class="stack">
        <Panel title="حالت نمایش">
          <template #action><Segmented v-model="ui.theme" label="حالت نمایش" :options="THEME_OPTIONS" /></template>
        </Panel>
        <Panel title="رنگ اصلی" hint="رنگ دکمه‌ها، کلیدها و انتخاب‌ها.">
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
      </div>

      <!-- About -->
      <div v-if="current === 'about'" class="stack">
        <section class="card about">
          <img src="/icons/128.png" width="72" height="72" alt="" />
          <div>
            <h2>وب‌پاد <span class="badge neutral" dir="ltr">v{{ version }}</span></h2>
            <p>وب‌پاد رایگان و متن‌باز است و با مجوز AGPL-3.0 منتشر می‌شود. هیچ داده‌ای جمع نمی‌کند؛ تنظیمات فقط روی همین مرورگر ذخیره می‌شوند و متن فقط برای ترجمه، به سرویسی که خودتان انتخاب کرده‌اید فرستاده می‌شود.</p>
            <p>موتور راست‌چین از <a href="https://github.com/NaxonM/hamsoo" target="_blank" rel="noopener">همسو</a> و قلم‌ها از <a href="https://github.com/mimalef70/fontara" target="_blank" rel="noopener">فونت‌آرا</a> و <a href="https://github.com/dastyar-io/dastkhat-font" target="_blank" rel="noopener">دستخط</a> آمده‌اند. سپاس از سازندگانشان و طراحان قلم‌های فارسی.</p>
            <div class="links">
              <a class="btn" href="https://github.com/da3m0nz/WebPod" target="_blank" rel="noopener"><Icon name="external" :size="14" />کد منبع</a>
              <a class="btn" href="https://github.com/da3m0nz/WebPod/issues" target="_blank" rel="noopener"><Icon name="info" :size="14" />گزارش مشکل</a>
              <a class="btn" href="https://github.com/da3m0nz/WebPod/blob/main/PRIVACY.md" target="_blank" rel="noopener"><Icon name="shield" :size="14" />حریم خصوصی</a>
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
  border-radius: 8px;
  box-shadow: 0 4px 12px -4px var(--accent);
}
.appbar strong {
  font-size: 17px;
  font-weight: 700;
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
  padding: 0 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: 14px;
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
/* Halftone in the accent gradient, from the far corner (the end side in RTL). */
.halftone {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: -1;
  width: 520px;
  background: var(--grad);
  mask: var(--art) left top / 520px 160px no-repeat;
  opacity: 0.45;
}
.ascii {
  position: absolute;
  top: 50%;
  left: 24px;
  z-index: -1;
  margin: 0;
  transform: translateY(-50%);
  font: 600 11px/12px var(--mono);
  letter-spacing: 1px;
  white-space: pre;
  direction: ltr;
  background: var(--grad);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  opacity: 0.55;
  mask-image: linear-gradient(to left, transparent, #000 40%);
  user-select: none;
}
.icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: var(--grad);
  color: var(--on-accent);
  box-shadow: 0 1px 0 rgb(255 255 255 / 0.35) inset, 0 12px 26px -10px var(--accent);
}
.page-head code {
  font: 500 11.5px var(--mono);
  color: var(--accent-strong);
  letter-spacing: 0.3px;
}
h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.5;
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
.shortcut {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 8px 16px;
}
.keys {
  display: flex;
  gap: 4px;
  direction: ltr;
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
  border-radius: 16px;
}
.about h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
  font-size: 18px;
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
</style>
