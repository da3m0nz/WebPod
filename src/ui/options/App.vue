<script setup lang="ts">
import { computed, ref } from 'vue';
import { GROUPS, SITES, type SiteGroup } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import { removeCustomFont, type CustomFontId } from '@/shared/custom-fonts';
import { captureStore, fontStore, rtlStore, translateStore, type ProviderId } from '@/shared/settings';
import Field from '../components/Field.vue';
import FontPicker from '../components/FontPicker.vue';
import HostList from '../components/HostList.vue';
import LangSelect from '../components/LangSelect.vue';
import Switch from '../components/Switch.vue';
import { useCustomFonts } from '../useCustomFonts';
import { useStore } from '../useStore';

const rtl = useStore(rtlStore);
const fonts = useStore(fontStore);
const tr = useStore(translateStore);
const cap = useStore(captureStore);

const SECTIONS = [
  { id: 'rtl', label: 'راست‌چین سایت‌ها' },
  { id: 'fonts', label: 'قلم سایت‌ها' },
  { id: 'translate', label: 'ترجمه' },
  { id: 'capture', label: 'اسکرین‌شات' },
  { id: 'about', label: 'درباره' },
] as const;
const current = ref<(typeof SECTIONS)[number]['id']>((location.hash.slice(1) as 'rtl') || 'rtl');
const go = (id: typeof current.value) => {
  current.value = id;
  history.replaceState(null, '', `#${id}`);
};
addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (SECTIONS.some((s) => s.id === id)) current.value = id as typeof current.value;
});

/** Built-in sites, grouped for the list. */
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

const fa = (n: number) => n.toLocaleString('fa');
const kb = (bytes: number) => `${fa(Math.max(1, Math.round(bytes / 1024)))} کیلوبایت`;

const customFonts = useCustomFonts();
/** Delete an uploaded font; settings that used it go back to Vazirmatn. */
async function removeFont(id: CustomFontId) {
  if (rtl.value?.font === id) rtl.value.font = 'Vazirmatn';
  if (fonts.value?.font === id) fonts.value.font = 'Vazirmatn';
  await removeCustomFont(id);
}
const version = ext.runtime.getManifest().version;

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

const openShortcuts = () => void ext.tabs.create({ url: 'chrome://extensions/shortcuts' });
</script>

<template>
  <div class="layout">
    <nav>
      <div class="brand">
        <img src="/icons/48.png" width="24" height="24" alt="" />
        <span>وب‌پاد</span>
      </div>
      <button v-for="s in SECTIONS" :key="s.id" type="button" :class="{ active: current === s.id }" @click="go(s.id)">
        {{ s.label }}
      </button>
    </nav>

    <main>
      <!-- RTL -->
      <template v-if="current === 'rtl' && rtl">
        <h1>راست‌چین سایت‌ها</h1>
        <p class="lead">متن فارسی در سایت‌های پرکاربرد، از چت‌های هوش مصنوعی تا گیت‌هاب و وردپرس، راست‌چین و خوانا می‌شود و کپی آن در Word و Google Docs به هم نمی‌ریزد.</p>
        <div class="card">
          <Switch v-model="rtl.enabled" label="راست‌چین روشن باشد" hint="میان‌بر: Alt+Shift+R" />
          <Switch v-model="rtl.cleanCopy" label="کپی سالم" hint="متن کپی‌شده، چه با Ctrl+C و چه با دکمه‌ی کپی خود سایت، جهت و ساختار درست را نگه می‌دارد." />
          <Switch v-model="rtl.inputDir" label="جهت خودکار در کادر نوشتن" hint="وقتی فارسی می‌نویسید، کادر پیام راست‌چین می‌شود." />
        </div>

        <template v-for="g in SITE_GROUPS" :key="g.id">
          <h2>{{ g.label }}</h2>
          <div class="card sites">
            <Switch
              v-for="key in g.keys"
              :key="key"
              :model-value="rtl.sites[key] !== false"
              :label="SITES[key]!.label"
              @update:model-value="(on: boolean) => rtl && (rtl.sites = { ...rtl.sites, [key]: on })"
            />
          </div>
        </template>
        <h2>سایت‌های دیگر</h2>
        <p class="muted pad">نشانی هر سایتی را که بخواهید اضافه کنید.</p>
        <div class="card">
          <HostList v-model="customSites" :normalize="sitePattern" placeholder="https://example.com" />
        </div>

        <h2>قلم و خوانایی</h2>
        <div class="card">
          <Switch v-model="rtl.fontEnabled" label="قلم فارسی برای متن راست‌چین‌شده" />
          <FontPicker v-model="rtl.font" :disabled="!rtl.fontEnabled" />
          <Switch v-model="rtl.readabilityEnabled" label="تنظیم اندازه و فاصله" />
          <template v-if="rtl.readabilityEnabled">
            <Field label="اندازه‌ی متن"><span class="range"><input v-model.number="rtl.fontSize" type="range" min="12" max="24" step="1" /><output>{{ fa(rtl.fontSize) }}</output></span></Field>
            <Field label="فاصله‌ی خطوط"><span class="range"><input v-model.number="rtl.lineHeight" type="range" min="1.2" max="2.6" step="0.1" /><output>{{ fa(rtl.lineHeight) }}</output></span></Field>
            <Field label="ضخامت قلم"><span class="range"><input v-model.number="rtl.fontWeight" type="range" min="300" max="800" step="100" /><output>{{ fa(rtl.fontWeight) }}</output></span></Field>
            <Field label="فاصله‌ی حروف"><span class="range"><input v-model.number="rtl.letterSpacing" type="range" min="0" max="2" step="0.1" /><output>{{ fa(rtl.letterSpacing) }}</output></span></Field>
            <Field label="بیشترین عرض متن" hint="صفر یعنی بدون محدودیت"><span class="range"><input v-model.number="rtl.measure" type="range" min="0" max="120" step="10" /><output>{{ fa(rtl.measure) }}</output></span></Field>
            <Switch v-model="rtl.justify" label="تراز دوطرفه" />
          </template>
          <Field label="اعداد">
            <select v-model="rtl.digits">
              <option value="off">بدون تغییر</option>
              <option value="fa">فارسی ۱۲۳</option>
              <option value="ar">عربی ١٢٣</option>
            </select>
          </Field>
        </div>
      </template>

      <!-- Fonts -->
      <template v-if="current === 'fonts' && fonts">
        <h1>قلم سایت‌ها</h1>
        <p class="lead">قلم همه‌ی سایت‌ها به قلم فارسی دلخواه شما تغییر می‌کند. کد، فرمول و آیکون‌ها دست نمی‌خورند.</p>
        <div class="card">
          <Switch v-model="fonts.enabled" label="تغییر قلم سایت‌ها" />
          <FontPicker v-model="fonts.font" :disabled="!fonts.enabled" />
          <Switch v-model="fonts.persianOnly" label="فقط حروف فارسی" hint="حروف انگلیسی با قلم سیستم نمایش داده می‌شوند." />
          <Switch v-model="fonts.inputs" label="کادرهای نوشتن هم تغییر کنند" />
        </div>
        <template v-if="customFonts.length">
          <h2>قلم‌های شما</h2>
          <div class="card">
            <ul class="files">
              <li v-for="f in customFonts" :key="f.id">
                <span>{{ f.name }}</span>
                <span class="muted">{{ kb(f.size) }}</span>
                <button type="button" class="btn ghost" @click="removeFont(f.id)">حذف</button>
              </li>
            </ul>
          </div>
        </template>
        <p class="muted pad">قلم woff2، woff، ttf یا otf تا ۴ مگابایت. پرونده فقط در همین مرورگر نگه داشته می‌شود.</p>
        <h2>سایت‌های مستثنی</h2>
        <div class="card"><HostList v-model="fonts.excluded" /></div>
      </template>

      <!-- Translate -->
      <template v-if="current === 'translate' && tr">
        <h1>ترجمه</h1>
        <p class="lead">متنی را انتخاب کنید و روی دکمه‌ی وب‌پاد بزنید یا Shift را فشار دهید. برای ترجمه‌ی کل صفحه از پاپ‌آپ یا منوی راست‌کلیک استفاده کنید (Alt+Shift+T).</p>
        <div class="card">
          <Switch v-model="tr.enabled" label="ترجمه‌ی متن انتخاب‌شده" />
          <Switch v-model="tr.selectionIcon" label="دکمه‌ی ترجمه کنار متن انتخاب‌شده" :disabled="!tr.enabled" />
          <Switch v-model="tr.shiftTrigger" label="ترجمه با فشردن Shift بعد از انتخاب" :disabled="!tr.enabled" />
        </div>
        <h2>زبان‌ها</h2>
        <div class="card">
          <Field label="زبان مبدأ"><LangSelect v-model="tr.source" auto /></Field>
          <Field label="زبان مقصد"><LangSelect v-model="tr.target" /></Field>
          <Field label="اگر متن به زبان مقصد بود، ترجمه به"><LangSelect v-model="tr.fallbackTarget" /></Field>
        </div>
        <h2>سرویس ترجمه</h2>
        <div class="card">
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
          <p class="muted pad">کلیدها فقط روی همین مرورگر ذخیره می‌شوند و فقط برای همان سرویس فرستاده می‌شوند.</p>
        </div>
        <h2>سایت‌هایی که ترجمه‌ی انتخاب در آن‌ها خاموش است</h2>
        <div class="card"><HostList v-model="tr.excluded" /></div>
      </template>

      <!-- Capture -->
      <template v-if="current === 'capture' && cap">
        <h1>اسکرین‌شات</h1>
        <p class="lead">از پاپ‌آپ، منوی راست‌کلیک یا میان‌بر Alt+Shift+S (انتخاب ناحیه) استفاده کنید.</p>
        <div class="card">
          <Switch v-model="cap.openEditor" label="باز کردن ویرایشگر بعد از گرفتن تصویر" hint="اگر خاموش باشد، تصویر مستقیم دانلود می‌شود." />
          <Field label="قالب ذخیره">
            <select v-model="cap.format">
              <option value="png">PNG (بدون افت کیفیت)</option>
              <option value="jpeg">JPG (حجم کمتر)</option>
            </select>
          </Field>
          <Field v-if="cap.format === 'jpeg'" label="کیفیت JPG"><span class="range"><input v-model.number="cap.quality" type="range" min="0.5" max="1" step="0.02" /><output>{{ fa(Math.round(cap.quality * 100)) }}٪</output></span></Field>
        </div>
      </template>

      <!-- About -->
      <template v-if="current === 'about'">
        <h1>درباره‌ی وب‌پاد</h1>
        <p class="lead">جعبه‌ابزار فارسی مرورگر، از مجموعه‌ی YoRHa Software. نسخه‌ی {{ version }}</p>
        <div class="card text">
          <p>وب‌پاد رایگان و متن‌باز است و با مجوز AGPL-3.0 منتشر می‌شود. هیچ داده‌ای جمع نمی‌کند؛ تنظیمات فقط روی همین مرورگر ذخیره می‌شوند و متن فقط برای ترجمه، به سرویسی که خودتان انتخاب کرده‌اید فرستاده می‌شود.</p>
          <p>موتور راست‌چین از <a href="https://github.com/NaxonM/hamsoo" target="_blank" rel="noopener">همسو</a> و قلم‌ها از <a href="https://github.com/mimalef70/fontara" target="_blank" rel="noopener">فونت‌آرا</a> گرفته شده‌اند. سپاس از سازندگانشان و طراحان قلم‌های فارسی.</p>
          <p class="links">
            <a href="https://github.com/da3m0nz/WebPod" target="_blank" rel="noopener">کد منبع در گیت‌هاب</a>
            <a href="https://github.com/da3m0nz/WebPod/issues" target="_blank" rel="noopener">گزارش مشکل</a>
            <a href="#" @click.prevent="openShortcuts">تغییر میان‌برها</a>
          </p>
        </div>
      </template>
    </main>
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 220px 1fr;
  min-height: 100vh;
}
nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 12px;
  border-inline-end: 1px solid var(--border);
  background: var(--bg-subtle, var(--bg));
  position: sticky;
  top: 0;
  height: 100vh;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 16px;
  font-size: 16px;
  font-weight: 600;
}
.brand img {
  border-radius: 6px;
}
nav button {
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text);
  opacity: 0.85;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
nav button:hover,
nav button.active {
  background: var(--hover);
  opacity: 1;
}
nav button.active {
  font-weight: 500;
}
main {
  max-width: 680px;
  padding: 32px 40px 64px;
}
h1 {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
h2 {
  margin: 24px 0 8px;
  font-size: 13px;
  font-weight: 400;
  color: var(--text-2);
}
.lead {
  margin: 0 0 20px;
  color: var(--text-2);
}
.card {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 4px;
}
.sites {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
}
.pad {
  margin: 12px 0 8px;
}
.range {
  display: flex;
  align-items: center;
  gap: 10px;
}
.range input {
  width: 180px;
}
output {
  min-width: 32px;
  text-align: end;
  color: var(--text-2);
  font-size: 13px;
}
.text {
  padding: 8px 16px;
  line-height: 1.9;
}
.text p {
  margin: 8px 0;
}
.links {
  display: flex;
  gap: 16px;
}
a {
  color: var(--accent);
  text-decoration: none;
}
a:hover {
  text-decoration: underline;
}
@media (max-width: 640px) {
  .layout {
    grid-template-columns: 1fr;
  }
  nav {
    position: static;
    height: auto;
    flex-direction: row;
    flex-wrap: wrap;
  }
  main {
    padding: 20px 16px;
  }
  .sites {
    grid-template-columns: 1fr;
  }
}

.files {
  list-style: none;
  margin: 0;
  padding: 4px 8px;
}
.files li {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 36px;
}
.files li span:first-child {
  flex: 1;
}
.btn.ghost {
  height: 28px;
  background: transparent;
  color: var(--text-2);
}
</style>
