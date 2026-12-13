<script setup lang="ts">
import { computed, ref } from 'vue';
import { ALL_SITES } from '@/modules/rtl/sites';
import { ext } from '@/shared/browser';
import { rtlStore } from '@/shared/settings';
import Icon, { type IconName } from '../components/Icon.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { useStore } from '../useStore';

/** First run: what WebPod does, pinning it and the "every site" choice, then the shortcuts. Three short steps. */

const rtl = useStore(rtlStore);
const step = ref(0);
const STEPS = ['خوش آمدید', 'آماده‌سازی', 'میان‌برها'];
const isChrome = !navigator.userAgent.includes('Firefox');

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'rtl', title: 'راست‌چین', text: 'متن فارسی در ChatGPT، Claude، گیت‌هاب و ده‌ها سایت دیگر راست‌چین می‌شود.' },
  { icon: 'type', title: 'قلم فارسی', text: 'وزیرمتن یا قلم دلخواه شما روی همه‌ی سایت‌ها.' },
  { icon: 'translate', title: 'ترجمه', text: 'انتخاب کنید و ترجمه ببینید؛ صفحه، کادر متن یا یک بخش.' },
  { icon: 'camera', title: 'اسکرین‌شات', text: 'ناحیه یا تمام صفحه، با ویرایشگر و ترجمه‌ی متن تصویر.' },
  { icon: 'fix', title: 'ابزار فارسی', text: 'نیم‌فاصله، تاریخ شمسی، رقم درست در فرم‌ها، ریال به تومان و جست‌وجوی فارسی.' },
  { icon: 'chats2', title: 'پرامپت و مصرف', text: 'پرامپت‌های آماده با یک کلیک، و سهمیه‌ی باقی‌مانده‌ی هوش مصنوعی.' },
];

const SHORTCUTS: { keys: string; label: string; icon: IconName }[] = [
  { keys: 'Alt + Shift + R', label: 'روشن و خاموش کردن راست‌چین', icon: 'rtl' },
  { keys: 'Alt + Shift + T', label: 'ترجمه‌ی صفحه', icon: 'translate' },
  { keys: 'Alt + Shift + S', label: 'اسکرین‌شات از یک ناحیه', icon: 'region' },
  { keys: 'Alt + Shift + F', label: 'مرتب کردن نوشته‌ی فارسی در کادر متن', icon: 'fix' },
];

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

const openShortcuts = () => void ext.tabs.create({ url: 'chrome://extensions/shortcuts' });
const openOptions = () => void ext.runtime.openOptionsPage();
async function finish() {
  const tab = await ext.tabs.getCurrent();
  if (tab?.id !== undefined) void ext.tabs.remove(tab.id);
  else window.close();
}
</script>

<template>
  <div class="page">
    <header class="top">
      <img src="/icons/icon.svg" width="32" height="32" alt="" />
      <strong>وب‌پاد</strong>
      <ThemeToggle class="theme" />
    </header>

    <main class="card shell">
      <ol class="dots" aria-label="مرحله‌ها">
        <li v-for="(s, i) in STEPS" :key="s" :class="{ on: i === step, done: i < step }" :aria-current="i === step ? 'step' : undefined">
          <button type="button" @click="step = i"><span class="num">{{ (i + 1).toLocaleString('fa') }}</span>{{ s }}</button>
        </li>
      </ol>

      <Transition name="step" mode="out-in">
        <section v-if="step === 0" key="0" class="step">
          <h1>وب‌پاد آماده است</h1>
          <p class="lead">جعبه‌ابزار فارسی مرورگر شما: رایگان، متن‌باز و بدون فرستادن اطلاعات‌تان به جایی.</p>
          <div class="grid">
            <article v-for="f in FEATURES" :key="f.title" class="feature">
              <span class="tile"><Icon :name="f.icon" :size="20" /></span>
              <h3>{{ f.title }}</h3>
              <p>{{ f.text }}</p>
            </article>
          </div>
        </section>

        <section v-else-if="step === 1" key="1" class="step">
          <h1>دو کار کوچک</h1>
          <div class="rows">
            <div class="row">
              <span class="tile"><Icon name="pin" :size="20" /></span>
              <div class="grow">
                <h3>وب‌پاد را سنجاق کنید</h3>
                <p>روی آیکون پازل در نوار ابزار مرورگر بزنید و کنار وب‌پاد، سنجاق را بزنید. بیشتر کارها از همین آیکون انجام می‌شود.</p>
              </div>
            </div>
            <label class="row">
              <span class="tile"><Icon name="globe" :size="20" /></span>
              <div class="grow">
                <h3>راست‌چین در همه‌ی سایت‌ها</h3>
                <p>جدا از سایت‌های فهرست، هر جا متن فارسی دیدید راست‌چین شود. صفحه‌ای که فارسی ندارد دست نمی‌خورد. مرورگر یک بار اجازه می‌خواهد؛ بعداً هم در تنظیمات می‌شود عوضش کرد.</p>
              </div>
              <input v-model="everywhere" class="toggle" type="checkbox" role="switch" :disabled="!rtl" />
            </label>
          </div>
        </section>

        <section v-else key="2" class="step">
          <h1>میان‌برها</h1>
          <p class="lead">بیشتر کارها با کیبورد هم انجام می‌شود:</p>
          <div class="rows">
            <div v-for="s in SHORTCUTS" :key="s.keys" class="row compact">
              <Icon :name="s.icon" :size="18" class="ico" />
              <span class="grow">{{ s.label }}</span>
              <kbd>{{ s.keys }}</kbd>
            </div>
            <div class="row compact">
              <Icon name="search" :size="18" class="ico" />
              <span class="grow">جست‌وجوی فارسی در صفحه<small>میان‌برش را خودتان انتخاب کنید؛ از راست‌کلیک و پنجره‌ی افزونه هم در دسترس است.</small></span>
              <button v-if="isChrome" type="button" class="btn" @click="openShortcuts"><Icon name="keyboard" :size="16" />تعیین میان‌بر</button>
            </div>
          </div>
        </section>
      </Transition>

      <footer class="nav">
        <button v-if="step > 0" type="button" class="btn" @click="step--"><span class="back"><Icon name="arrowLeft" :size="16" /></span>قبلی</button>
        <span class="grow" />
        <button v-if="step === STEPS.length - 1" type="button" class="btn" @click="openOptions"><Icon name="settings" :size="16" />تنظیمات</button>
        <button v-if="step < STEPS.length - 1" type="button" class="btn primary" @click="step++">بعدی<Icon name="arrowLeft" :size="16" /></button>
        <button v-else type="button" class="btn primary" @click="finish"><Icon name="check" :size="16" />شروع</button>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 24px 48px;
}
.top {
  display: flex;
  align-items: center;
  gap: 10px;
  inline-size: min(760px, 100%);
  margin-bottom: 24px;
}
.top img {
  border-radius: var(--r-sm);
  box-shadow: 0 4px 12px -4px var(--accent);
}
.top strong {
  font-size: var(--fs-2xl);
  font-weight: 600;
}
.theme {
  margin-inline-start: auto;
}
.shell {
  inline-size: min(760px, 100%);
  padding: 28px 32px 24px;
}
.dots {
  display: flex;
  gap: 8px;
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
}
.dots button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 4px 6px;
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  background: transparent;
  color: var(--text-3);
  font: inherit;
  font-size: var(--fs-md);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s, background 0.2s;
}
.num {
  display: grid;
  place-items: center;
  inline-size: 22px;
  block-size: 22px;
  border-radius: var(--r-full);
  background: var(--hover);
  font-size: var(--fs-sm);
  font-weight: 600;
  transition: background 0.2s, color 0.2s;
}
.dots .on button {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 600;
}
.dots .on .num,
.dots .done .num {
  background: var(--grad);
  color: var(--on-accent);
}
.dots .done button {
  color: var(--text-2);
}
h1 {
  margin: 0 0 6px;
  font-size: var(--fs-3xl);
  font-weight: 600;
}
.lead {
  margin: 0 0 20px;
  color: var(--text-2);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.feature {
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
}
.feature h3,
.row h3 {
  margin: 10px 0 2px;
  font-size: var(--fs-base);
  font-weight: 600;
}
.row h3 {
  margin-top: 0;
}
.feature p,
.row p {
  margin: 0;
  color: var(--text-2);
  font-size: var(--fs-md);
}
.tile {
  flex: none;
  display: grid;
  place-items: center;
  inline-size: 40px;
  block-size: 40px;
  border-radius: var(--r-md);
  background: var(--tile);
  color: var(--text);
}
.rows {
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  overflow: hidden;
  margin-top: 16px;
}
.lead + .rows {
  margin-top: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
}
.row.compact {
  padding-block: 12px;
}
.row + .row {
  border-top: 1px solid var(--border);
}
label.row {
  cursor: pointer;
}
.ico {
  flex: none;
  color: var(--icon);
}
.grow {
  flex: 1;
}
.grow small {
  display: block;
  color: var(--text-2);
  font-size: var(--fs-sm);
}
.nav {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
}
.back {
  display: grid;
  transform: scaleX(-1);
}
.step-enter-active,
.step-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}
.step-enter-from {
  opacity: 0;
  transform: translateX(-12px);
}
.step-leave-to {
  opacity: 0;
  transform: translateX(12px);
}
</style>
