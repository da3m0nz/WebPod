<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ago } from '@/modules/usage/parse';
import { ext } from '@/shared/browser';
import { languageName } from '@/shared/languages';
import { call } from '@/shared/rpc';
import { translateStore } from '@/shared/settings';
import Icon from '../components/Icon.vue';
import LangSelect from '../components/LangSelect.vue';
import Segmented from '../components/Segmented.vue';
import Assist from './Assist.vue';
import { useStore } from '../useStore';

/** Side panel: the page assistant, and translation that stays open next to the page with its history. */

type View = 'assist' | 'translate';
const VIEWS: readonly { value: View; label: string; icon: 'article' | 'translate' }[] = [
  { value: 'assist', label: 'دستیار صفحه', icon: 'article' },
  { value: 'translate', label: 'ترجمه', icon: 'translate' },
];
const view = ref<View>(localStorage.getItem('wp-side-view') === 'assist' ? 'assist' : 'translate');
const summon = ref(0);
const pickView = (v: View) => {
  view.value = v;
  localStorage.setItem('wp-side-view', v);
};
/** A summary asked for from the popup, the page menu or the shortcut (fresh requests only). */
function takeRequest(req: unknown) {
  const r = req as { action?: string; at?: number } | undefined;
  if (r?.action !== 'summary' || !r.at || Date.now() - r.at > 15_000) return;
  void ext.storage.session.remove('assistRequest');
  pickView('assist');
  summon.value++;
}

interface Entry {
  at: number;
  source: string;
  target: string;
  text: string;
  result: string;
}

const KEY = 'translateHistory';
const tr = useStore(translateStore);
const input = ref('');
const output = ref('');
const busy = ref(false);
const failed = ref(false);
const history = ref<Entry[]>([]);
const query = ref('');
const now = ref(Date.now());
const toast = ref('');

const load = async () => (history.value = ((await ext.storage.local.get(KEY))[KEY] as Entry[] | undefined) ?? []);
const onChange = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
  if (area === 'local' && c[KEY]) history.value = (c[KEY].newValue as Entry[] | undefined) ?? [];
  if (area === 'session' && c.assistRequest?.newValue) takeRequest(c.assistRequest.newValue);
};
let tick = 0;
onMounted(() => {
  void load();
  ext.storage.onChanged.addListener(onChange);
  void ext.storage.session.get('assistRequest').then((r) => takeRequest(r.assistRequest));
  tick = window.setInterval(() => (now.value = Date.now()), 60_000);
});
onBeforeUnmount(() => {
  ext.storage.onChanged.removeListener(onChange);
  clearInterval(tick);
});

const shown = computed(() => {
  const q = query.value.trim().toLowerCase();
  return q ? history.value.filter((e) => `${e.text}\n${e.result}`.toLowerCase().includes(q)) : history.value;
});

async function translateNow() {
  const text = input.value.trim();
  if (!text || !tr.value) return;
  busy.value = true;
  failed.value = false;
  try {
    output.value = (await call('translate', { texts: [text], target: tr.value.target, remember: true })).texts[0] ?? '';
  } catch (err) {
    failed.value = true;
    output.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = false;
  }
}

function flash(message: string) {
  toast.value = message;
  setTimeout(() => (toast.value = ''), 1500);
}
async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  flash('کپی شد');
}
async function remove(entry: Entry) {
  await ext.storage.local.set({ [KEY]: history.value.filter((e) => e !== entry) });
}
async function clearAll() {
  if (confirm('همه‌ی تاریخچه‌ی ترجمه پاک شود؟')) await ext.storage.local.set({ [KEY]: [] });
}
const reuse = (e: Entry) => {
  input.value = e.text;
  output.value = e.result;
  failed.value = false;
};
</script>

<template>
  <div v-if="tr" class="side">
    <header class="bar">
      <img src="/icons/icon.svg" width="24" height="24" alt="" />
      <strong>وب‌پاد</strong>
      <Segmented :model-value="view" label="بخش" :options="VIEWS" class="views" @update:model-value="pickView" />
    </header>

    <Assist v-show="view === 'assist'" :summon="summon" @toast="flash" />

    <template v-if="view === 'translate'">
    <section class="pane">
      <textarea v-model="input" rows="5" dir="auto" placeholder="متن را اینجا بنویسید یا بچسبانید" @keydown.ctrl.enter="translateNow" />
      <div class="line">
        <LangSelect v-model="tr.target" label="زبان مقصد" />
        <button class="btn primary" type="button" :disabled="busy || !input.trim()" @click="translateNow">
          <Icon name="translate" :size="16" />{{ busy ? 'در حال ترجمه…' : 'ترجمه' }}
        </button>
      </div>
      <div v-if="output" class="result" :class="{ error: failed }">
        <p dir="auto">{{ output }}</p>
        <button v-if="!failed" class="icon-btn" type="button" aria-label="کپی" title="کپی" @click="copy(output)"><Icon name="copy" :size="16" /></button>
      </div>
      <p v-else class="hint">Ctrl + Enter برای ترجمه</p>
    </section>

    <section class="pane">
      <div class="head">
        <h2><Icon name="history" :size="18" />تاریخچه</h2>
        <button v-if="history.length" class="btn sm" type="button" @click="clearAll"><Icon name="trash" :size="14" />پاک کردن همه</button>
      </div>
      <p v-if="!tr.history" class="hint">نگه‌داشتن تاریخچه در تنظیمات ترجمه خاموش است.</p>
      <label v-if="history.length" class="search">
        <Icon name="search" :size="16" />
        <input v-model="query" type="search" placeholder="جستجو در تاریخچه" aria-label="جستجو در تاریخچه" />
      </label>
      <ul v-if="shown.length" class="list">
        <li v-for="e in shown" :key="`${e.at}${e.text}`">
          <button type="button" class="entry" title="دوباره نشان بده" @click="reuse(e)">
            <span class="src" dir="auto">{{ e.text }}</span>
            <span class="dst" dir="auto">{{ e.result }}</span>
            <small>{{ languageName(e.source) }} ← {{ languageName(e.target) }} · {{ ago(e.at, now) }}</small>
          </button>
          <span class="acts">
            <button class="icon-btn" type="button" aria-label="کپی ترجمه" title="کپی ترجمه" @click="copy(e.result)"><Icon name="copy" :size="14" /></button>
            <button class="icon-btn" type="button" aria-label="حذف" title="حذف" @click="remove(e)"><Icon name="trash" :size="14" /></button>
          </span>
        </li>
      </ul>
      <p v-else class="hint">{{ query ? 'چیزی پیدا نشد.' : 'هنوز ترجمه‌ای نگه داشته نشده. ترجمه‌هایی که خودتان می‌خواهید فقط در همین مرورگر می‌مانند.' }}</p>
    </section>
    </template>
    <div v-if="toast" class="toast" role="status">{{ toast }}</div>
  </div>
</template>

<style scoped>
.side {
  min-height: 100vh;
}
.bar {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 48px;
  padding-inline: 14px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  backdrop-filter: var(--blur);
}
.bar img {
  border-radius: var(--r-sm);
}
.bar strong {
  font-size: var(--fs-lg);
}
.views {
  margin-inline-start: auto;
}
.pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 12px;
}
.pane + .pane {
  border-top: 1px solid var(--border);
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
}
.result.error p {
  color: var(--danger);
  font-size: var(--fs-md);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 2px;
  font-size: var(--fs-lg);
  font-weight: 600;
}
h2 svg {
  color: var(--icon);
}
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-inline: 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--surface);
  color: var(--text-3);
}
.search input {
  flex: 1;
  height: 38px;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.list li {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--surface);
}
.entry {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.src,
.dst {
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  unicode-bidi: plaintext;
}
.src {
  font-size: var(--fs-md);
  color: var(--text-2);
}
.dst {
  font-size: var(--fs-base);
}
.entry small {
  font-size: var(--fs-xs);
  color: var(--text-3);
}
.acts {
  display: flex;
  flex-direction: column;
}
.acts .icon-btn {
  width: 28px;
  height: 28px;
}
.hint {
  margin: 0 2px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.toast {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 14px;
  border-radius: var(--r-md);
  background: var(--text);
  color: var(--surface);
  font-size: var(--fs-md);
}
</style>
