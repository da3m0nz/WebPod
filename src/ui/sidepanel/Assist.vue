<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { blocksText, groupBlocks, toBlocks, type Block } from '@/modules/assist/text';
import { ext } from '@/shared/browser';
import { call } from '@/shared/rpc';
import { assistStore, translateStore, type SummaryLength } from '@/shared/settings';
import Icon from '../components/Icon.vue';
import Segmented from '../components/Segmented.vue';
import { KEY_GUIDES } from '../keyGuides';
import { useStore } from '../useStore';

/**
 * Page assistant: a summary of the open page and questions about it. Each
 * page (tab and address) keeps its own summary and conversation while the
 * panel is open; nothing is stored.
 */

const props = defineProps<{ summon: number }>();
const emit = defineEmits<{ toast: [message: string] }>();

interface Turn {
  role: 'user' | 'model';
  text: string;
  error?: boolean;
}
interface PageState {
  summary: Block[] | null;
  summaryError: string;
  summaryBusy: boolean;
  chat: Turn[];
  askBusy: boolean;
}

const LENGTHS: readonly { value: SummaryLength; label: string }[] = [
  { value: 'short', label: 'کوتاه' },
  { value: 'medium', label: 'متوسط' },
  { value: 'long', label: 'مفصل' },
];
const SUGGESTIONS = ['نکته‌ی اصلی این صفحه چیست؟', 'عددها و تاریخ‌های مهم را بگو', 'به زبان ساده توضیح بده'];

const tr = useStore(translateStore);
const assist = useStore(assistStore);
const hasKey = computed(() => !!tr.value && !!(tr.value.geminiKey || tr.value.openaiKey));
const service = computed(() => {
  if (!tr.value || !assist.value) return '';
  const gemini = assist.value.provider === 'gemini' ? !!tr.value.geminiKey || !tr.value.openaiKey : !tr.value.openaiKey && !!tr.value.geminiKey;
  return gemini ? `Gemini · ${tr.value.geminiModel}` : tr.value.openaiModel;
});

const tab = ref<{ id: number; title: string; url: string; icon: string } | null>(null);
const pages = reactive(new Map<string, PageState>());
const key = computed(() => (tab.value ? `${tab.value.id}|${tab.value.url}` : ''));
const page = computed<PageState | null>(() => {
  if (!key.value) return null;
  if (!pages.has(key.value)) pages.set(key.value, { summary: null, summaryError: '', summaryBusy: false, chat: [], askBusy: false });
  return pages.get(key.value)!;
});
const readable = computed(() => !!tab.value && /^(https?|file):/.test(tab.value.url));
const host = computed(() => {
  try {
    return tab.value ? new URL(tab.value.url).hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
});

async function refreshTab() {
  const [t] = await ext.tabs.query({ active: true, currentWindow: true });
  tab.value = t?.id !== undefined ? { id: t.id, title: t.title ?? '', url: t.url ?? '', icon: t.favIconUrl ?? '' } : null;
}
const onActivated = () => void refreshTab();
const onUpdated = (_id: number, info: { url?: string; title?: string; status?: string }, t: chrome.tabs.Tab) => {
  if (t.active && (info.url || info.title || info.status === 'complete')) void refreshTab();
};
onMounted(() => {
  void refreshTab();
  ext.tabs.onActivated.addListener(onActivated);
  ext.tabs.onUpdated.addListener(onUpdated);
});
onBeforeUnmount(() => {
  ext.tabs.onActivated.removeListener(onActivated);
  ext.tabs.onUpdated.removeListener(onUpdated);
});

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function summarize() {
  const p = page.value;
  const t = tab.value;
  if (!p || !t || p.summaryBusy) return;
  // Read the settings themselves: when asked at start-up, the page's copies may still be loading.
  const [keys, prefs] = await Promise.all([translateStore.load(), assistStore.load()]);
  if (!keys.geminiKey && !keys.openaiKey) return;
  p.summaryBusy = true;
  p.summaryError = '';
  try {
    const res = await call('assist:summary', { tabId: t.id, length: assist.value?.length ?? prefs.length });
    p.summary = toBlocks(res.text);
  } catch (e) {
    p.summaryError = message(e);
  } finally {
    p.summaryBusy = false;
  }
}

// Asked from the popup, the page menu or the shortcut: summarise once the panel knows the tab.
watch(
  () => props.summon,
  async (n) => {
    if (!n) return;
    await refreshTab();
    if (page.value && !page.value.summary && readable.value) void summarize();
  },
  { immediate: true },
);

const question = ref('');
const thread = ref<HTMLElement | null>(null);
async function ask(text = question.value) {
  const p = page.value;
  const t = tab.value;
  const q = text.trim();
  if (!p || !t || !q || p.askBusy) return;
  const history = p.chat.filter((m) => !m.error).map(({ role, text: tx }) => ({ role, text: tx }));
  p.chat.push({ role: 'user', text: q });
  question.value = '';
  p.askBusy = true;
  await scrollDown();
  try {
    p.chat.push({ role: 'model', text: (await call('assist:ask', { tabId: t.id, question: q, history })).text });
  } catch (e) {
    p.chat.push({ role: 'model', text: message(e), error: true });
  } finally {
    p.askBusy = false;
    await scrollDown();
  }
}
async function scrollDown() {
  await nextTick();
  thread.value?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    void ask();
  }
}
function clearChat() {
  if (page.value) page.value.chat = [];
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  emit('toast', 'کپی شد');
}
const openSettings = () => void ext.tabs.create({ url: ext.runtime.getURL('ui/options/index.html#translate') });
</script>

<template>
  <div class="assist">
    <section class="pane">
      <div class="page-card">
        <img v-if="tab?.icon" :src="tab.icon" width="16" height="16" alt="" />
        <Icon v-else name="globe" :size="16" />
        <span class="grow">
          <b dir="auto">{{ tab?.title || 'صفحه‌ای باز نیست' }}</b>
          <small v-if="host" dir="ltr">{{ host }}</small>
        </span>
      </div>

      <div v-if="!hasKey" class="setup">
        <Icon name="key" :size="20" />
        <p>برای خلاصه و پرسش، یک کلید هوش مصنوعی لازم است. ساده‌ترین راه، کلید رایگان Gemini است:</p>
        <ol>
          <li>صفحه‌ی Google AI Studio را باز کنید و با حساب گوگل وارد شوید.</li>
          <li>روی «Create API key» بزنید و کلید را کپی کنید.</li>
          <li>در تنظیمات وب‌پاد، کارت «دستیار صفحه»، کلید را بچسبانید.</li>
        </ol>
        <small>از ایران، Gemini فقط با فیلترشکن کار می‌کند. کلیدهای OpenAI و OpenRouter و DeepSeek هم کار می‌کنند.</small>
        <div class="setup-acts">
          <a class="btn" :href="KEY_GUIDES.gemini.url" target="_blank" rel="noreferrer"><Icon name="external" :size="16" />گرفتن کلید Gemini</a>
          <button class="btn primary" type="button" @click="openSettings"><Icon name="settings" :size="16" />وارد کردن کلید</button>
        </div>
      </div>
      <p v-else-if="!readable" class="hint">این صفحه را نمی‌شود خواند. روی یک صفحه‌ی وب امتحان کنید.</p>
    </section>

    <template v-if="hasKey && readable && page && assist">
      <section class="pane">
        <div class="head">
          <h2><Icon name="article" :size="18" />خلاصه</h2>
          <Segmented v-model="assist.length" label="طول خلاصه" :options="LENGTHS" />
        </div>
        <div v-if="page.summaryBusy" class="result loading" aria-busy="true" aria-label="در حال خلاصه کردن">
          <span class="bar-line" /><span class="bar-line" /><span class="bar-line short" />
          <small>صفحه خوانده می‌شود و خلاصه آماده می‌شود…</small>
        </div>
        <div v-else-if="page.summaryError" class="result error" role="alert">
          <p>{{ page.summaryError }}</p>
        </div>
        <div v-else-if="page.summary" class="result">
          <div class="blocks">
            <template v-for="(g, i) in groupBlocks(page.summary)" :key="i">
              <p v-if="g.kind === 'p'" dir="auto">{{ g.text }}</p>
              <ul v-else>
                <li v-for="(li, j) in g.items" :key="j" dir="auto">{{ li }}</li>
              </ul>
            </template>
          </div>
          <button class="icon-btn" type="button" aria-label="کپی خلاصه" title="کپی خلاصه" @click="copy(blocksText(page.summary))"><Icon name="copy" :size="16" /></button>
        </div>
        <button class="btn" :class="{ primary: !page.summary }" type="button" :disabled="page.summaryBusy" @click="summarize">
          <Icon :name="page.summary || page.summaryError ? 'refresh' : 'article'" :size="16" />{{ page.summary || page.summaryError ? 'دوباره خلاصه کن' : 'خلاصه کن' }}
        </button>
      </section>

      <section class="pane">
        <div class="head">
          <h2><Icon name="chats2" :size="18" />پرسش از صفحه</h2>
          <button v-if="page.chat.length" class="btn sm" type="button" @click="clearChat"><Icon name="trash" :size="14" />گفت‌وگوی تازه</button>
        </div>
        <div v-if="!page.chat.length" class="chips">
          <button v-for="s in SUGGESTIONS" :key="s" type="button" class="chip" :disabled="page.askBusy" @click="ask(s)">{{ s }}</button>
        </div>
        <div ref="thread" class="thread" aria-live="polite">
          <div v-for="(m, i) in page.chat" :key="i" class="msg" :class="[m.role, { error: m.error }]">
            <template v-if="m.role === 'user' || m.error"><p dir="auto">{{ m.text }}</p></template>
            <template v-else>
              <div class="blocks">
                <template v-for="(g, j) in groupBlocks(toBlocks(m.text))" :key="j">
                  <p v-if="g.kind === 'p'" dir="auto">{{ g.text }}</p>
                  <ul v-else>
                    <li v-for="(li, k) in g.items" :key="k" dir="auto">{{ li }}</li>
                  </ul>
                </template>
              </div>
              <button class="icon-btn" type="button" aria-label="کپی پاسخ" title="کپی پاسخ" @click="copy(blocksText(toBlocks(m.text)))"><Icon name="copy" :size="14" /></button>
            </template>
          </div>
          <div v-if="page.askBusy" class="msg model typing" aria-label="در حال پاسخ"><span /><span /><span /></div>
        </div>
      </section>

      <div class="dock">
      <form class="ask" @submit.prevent="ask()">
        <textarea v-model="question" rows="1" dir="auto" placeholder="سؤالی درباره‌ی این صفحه بپرسید" aria-label="سؤال درباره‌ی این صفحه" @keydown="onKey" />
        <button class="send" type="submit" :disabled="!question.trim() || page.askBusy" aria-label="فرستادن" title="فرستادن"><Icon name="send" :size="18" /></button>
      </form>
      <p class="hint foot">{{ service }} · متن صفحه فقط با درخواست شما برای همین سرویس فرستاده می‌شود.</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.assist {
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 48px);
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
.page-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  color: var(--icon);
}
.page-card img {
  flex: none;
  border-radius: var(--r-xs);
}
.grow {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.grow b {
  overflow: hidden;
  font-size: var(--fs-md);
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.grow small {
  font-size: var(--fs-xs);
  color: var(--text-3);
  text-align: end;
}
.setup {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  color: var(--icon);
}
.setup ol {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding-inline-start: 20px;
  list-style: persian;
  font-size: var(--fs-md);
  line-height: var(--lh);
  color: var(--text-2);
}
.setup small {
  font-size: var(--fs-sm);
  line-height: var(--lh);
  color: var(--text-3);
}
.setup-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.setup-acts a {
  text-decoration: none;
}
.setup p {
  margin: 0;
  font-size: var(--fs-md);
  line-height: var(--lh);
  color: var(--text-2);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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
.result {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
}
.result.error p {
  margin: 0;
  color: var(--danger);
  font-size: var(--fs-md);
}
.blocks {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: var(--fs-base);
  line-height: var(--lh-read);
}
.blocks p,
.blocks ul {
  margin: 0;
  unicode-bidi: plaintext;
}
.blocks ul {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-inline-start: 18px;
}
.blocks li::marker {
  color: var(--accent-strong);
}
.loading {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.bar-line {
  height: 10px;
  border-radius: var(--r-full);
  background: linear-gradient(90deg, var(--tile) 0%, var(--surface-2) 50%, var(--tile) 100%);
  background-size: 200% 100%;
  animation: shimmer 1.4s linear infinite;
}
.bar-line.short {
  width: 60%;
}
.loading small {
  font-size: var(--fs-sm);
  color: var(--text-3);
}
@keyframes shimmer {
  to {
    background-position: -200% 0;
  }
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-sm);
  cursor: pointer;
}
.chip:hover:not(:disabled) {
  color: var(--text);
  border-color: var(--accent);
}
.thread {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.thread:empty {
  display: none;
}
.msg {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  max-width: 92%;
  padding: 8px 12px;
  border-radius: var(--r-lg);
  font-size: var(--fs-base);
  line-height: var(--lh-read);
}
.msg p {
  margin: 0;
  white-space: pre-wrap;
  unicode-bidi: plaintext;
}
.msg.user {
  align-self: flex-start;
  background: var(--accent-soft);
  border-end-start-radius: var(--r-xs);
}
.msg.model {
  align-self: flex-end;
  border: 1px solid var(--border);
  background: var(--surface);
  border-end-end-radius: var(--r-xs);
}
.msg.error p {
  color: var(--danger);
  font-size: var(--fs-md);
}
.msg .icon-btn {
  width: 26px;
  height: 26px;
}
.typing {
  gap: 4px;
  padding: 12px 14px;
}
.typing span {
  width: 6px;
  height: 6px;
  border-radius: var(--r-full);
  background: var(--text-3);
  animation: dot 1s ease-in-out infinite;
}
.typing span:nth-child(2) {
  animation-delay: 0.15s;
}
.typing span:nth-child(3) {
  animation-delay: 0.3s;
}
@keyframes dot {
  50% {
    opacity: 0.3;
    transform: translateY(-3px);
  }
}
.dock {
  position: sticky;
  bottom: 0;
  margin-top: auto;
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  backdrop-filter: var(--blur);
}
.ask {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 10px 12px 6px;
}
.ask textarea {
  flex: 1;
  min-height: 40px;
  max-height: 120px;
  field-sizing: content;
  resize: none;
}
.send {
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--r-md);
  background: var(--grad);
  color: var(--on-accent);
  cursor: pointer;
}
.send svg {
  transform: scaleX(-1);
}
.send:disabled {
  background: var(--tile);
  color: var(--text-3);
  cursor: default;
}
.hint {
  margin: 0 2px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.foot {
  padding: 0 12px 8px;
  font-size: var(--fs-xs);
}
@media (prefers-reduced-motion: reduce) {
  .bar-line,
  .typing span {
    animation: none;
  }
}
</style>
