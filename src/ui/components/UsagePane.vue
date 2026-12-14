<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ago, resetText, SERVICE_IDS, SERVICES, type ServiceId, type UsageSnapshot } from '@/modules/usage/parse';
import { ext } from '@/shared/browser';
import { call } from '@/shared/rpc';
import { usageStore } from '@/shared/settings';
import { useStore } from '../useStore';
import Icon from './Icon.vue';

/** Popup tab: the latest usage numbers per AI service. */

const DATA_KEY = 'usageData';
const settings = useStore(usageStore);
const data = ref<Partial<Record<ServiceId, UsageSnapshot>>>({});
const now = ref(Date.now());
const busy = ref(false);

const load = async () => {
  data.value = ((await ext.storage.local.get(DATA_KEY))[DATA_KEY] as typeof data.value | undefined) ?? {};
};
const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
  if (area === 'local' && changes[DATA_KEY]) data.value = (changes[DATA_KEY].newValue as typeof data.value) ?? {};
};
let tick = 0;
onMounted(() => {
  void load();
  ext.storage.onChanged.addListener(onChange);
  tick = window.setInterval(() => (now.value = Date.now()), 30_000);
});
onBeforeUnmount(() => {
  ext.storage.onChanged.removeListener(onChange);
  clearInterval(tick);
});

const enabled = (id: ServiceId) => settings.value?.services[id] !== false &&
  (SERVICES[id].kind === 'web' || (id === 'deepseek' ? !!settings.value?.deepseekKey : !!settings.value?.openrouterKey));

const shown = computed(() => SERVICE_IDS.filter((id) => enabled(id) && data.value[id]));
const waiting = computed(() => SERVICE_IDS.filter((id) => enabled(id) && !data.value[id] && SERVICES[id].kind === 'web'));

async function refresh() {
  busy.value = true;
  try {
    await call('usage:refresh', {});
  } finally {
    setTimeout(() => (busy.value = false), 1500);
  }
}

const level = (used?: number) =>
  used === undefined ? '' : used >= (settings.value?.threshold ?? 80) ? 'high' : used >= 50 ? 'mid' : '';
const pct = (n: number) => `${Math.round(n).toLocaleString('fa-IR')}٪`;
const open = (id: ServiceId) => void ext.tabs.create({ url: SERVICES[id].url });
</script>

<template>
  <section class="pane">
    <div class="head">
      <h2><Icon name="gauge" :size="18" />مصرف هوش مصنوعی</h2>
      <button class="icon-btn" type="button" :disabled="busy || !settings?.enabled" title="به‌روز کردن" aria-label="به‌روز کردن" @click="refresh">
        <Icon name="refresh" :size="16" :class="{ spin: busy }" />
      </button>
    </div>

    <p v-if="settings && !settings.enabled" class="hint">سنجش مصرف در تنظیمات خاموش است.</p>

    <template v-else>
      <article v-for="id in shown" :key="id" class="svc">
        <header>
          <button type="button" class="name" @click="open(id)">{{ SERVICES[id].label }}</button>
          <span v-if="data[id]!.plan" class="plan" dir="ltr">{{ data[id]!.plan }}</span>
          <span class="when">{{ ago(data[id]!.at, now) }}</span>
        </header>
        <div v-for="w in data[id]!.windows" :key="w.label" class="win">
          <div class="row">
            <span class="label">{{ w.label }}</span>
            <span v-if="w.used !== undefined" class="pct" :class="level(w.used)">{{ pct(100 - w.used) }} باقی‌مانده</span>
          </div>
          <div
            v-if="w.used !== undefined"
            class="meter"
            role="meter"
            :aria-valuenow="100 - w.used"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="`باقی‌مانده‌ی ${w.label}`"
          >
            <span :class="level(w.used)" :style="{ inlineSize: `${Math.max(2, 100 - w.used)}%` }" />
          </div>
          <div class="meta">
            <span v-if="w.detail">{{ w.detail }}</span>
            <span v-if="w.resetsAt && w.resetsAt > now">{{ resetText(w.resetsAt, now) }}</span>
          </div>
        </div>
        <p v-if="data[id]!.error" class="err"><Icon name="warning" :size="14" />{{ data[id]!.error }}</p>
        <p v-else-if="!data[id]!.windows.length" class="hint">عددی برای نمایش نیامد.</p>
      </article>

      <div v-if="waiting.length" class="list">
        <button v-for="id in waiting" :key="id" type="button" class="item" @click="open(id)">
          <Icon name="external" :size="16" />
          <span class="grow">{{ SERVICES[id].label }}<small>{{ SERVICES[id].note }}</small></span>
          <span class="go">یک بار باز کنید</span>
        </button>
      </div>
      <p class="hint">عددها از حساب خودتان در همان سایت خوانده می‌شوند و جایی فرستاده نمی‌شوند.</p>
    </template>
  </section>
</template>

<style scoped>
.pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 12px;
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
h2 > svg {
  color: var(--icon);
}
.icon-btn {
  width: 32px;
  height: 32px;
}
.spin {
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
.svc {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
  box-shadow: var(--shadow);
}
.svc header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.name {
  padding: 0;
  border: 0;
  background: none;
  color: var(--text);
  font: inherit;
  font-size: var(--fs-base);
  font-weight: 600;
  cursor: pointer;
}
.name:hover {
  color: var(--accent-strong);
}
.plan {
  padding: 0 8px;
  border-radius: var(--r-full);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: var(--fs-xs);
  line-height: 18px;
}
.when {
  margin-inline-start: auto;
  font-size: var(--fs-xs);
  color: var(--text-3);
}
.win {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.row,
.meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.label {
  font-size: var(--fs-md);
}
.pct {
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--text-2);
}
.pct.mid {
  color: var(--accent-strong);
}
.pct.high {
  color: var(--danger);
}
.meter {
  height: 6px;
  border-radius: var(--r-full);
  background: var(--hover);
  overflow: hidden;
}
.meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--grad);
  transition: inline-size 0.4s;
}
.meter span.high {
  background: var(--danger);
}
.meta {
  font-size: var(--fs-sm);
  color: var(--text-2);
}
.meta:empty {
  display: none;
}
.err {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--fs-sm);
  color: var(--danger);
}
.list {
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  backdrop-filter: var(--blur);
  overflow: hidden;
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 6px 14px;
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
.item:hover {
  background: var(--hover);
}
.item > svg {
  color: var(--icon);
}
.grow {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.grow small {
  font-size: var(--fs-sm);
  color: var(--text-2);
}
.go {
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.hint {
  margin: 0 2px;
  font-size: var(--fs-sm);
  color: var(--text-3);
}
</style>
