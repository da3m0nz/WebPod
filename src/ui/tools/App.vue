<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { addressToEnglish } from '@/shared/address';
import { CAL_NAMES, Cal, GROUPS, MONTHS, MONTHS_EN, WEEKDAYS, dayEvents, faDigits, formatDate, fromDay, holiday, lunarComputed, monthLength, span, toDay, today, untilBirthday, weekday } from '@/shared/calendar';
import { ID_LABELS, checkId, type IdKind } from '@/shared/iran';
import { describeNumber, ordinalFa, parseNumber, wordsFa } from '@/shared/numbers';
import { call } from '@/shared/rpc';
import DateInput from '../components/DateInput.vue';
import Icon, { type IconName } from '../components/Icon.vue';
import Panel from '../components/Panel.vue';
import Segmented from '../components/Segmented.vue';
import ThemeToggle from '../components/ThemeToggle.vue';

/**
 * Persian tools, all on this device: the Jalali calendar with Iran's holidays
 * and events (data from RoozPod), date conversion, the time between two dates
 * and age, Iranian ID checks, numbers in words and addresses in English.
 */

const SECTIONS = [
  { id: 'calendar', label: 'تقویم', icon: 'calendar' },
  { id: 'convert', label: 'تبدیل تاریخ', icon: 'swap' },
  { id: 'span', label: 'فاصله و سن', icon: 'hourglass' },
  { id: 'ids', label: 'اعتبارسنجی', icon: 'idCard' },
  { id: 'numbers', label: 'عدد به حروف', icon: 'calculator' },
  { id: 'address', label: 'نشانی انگلیسی', icon: 'mapPin' },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];
type SectionId = (typeof SECTIONS)[number]['id'];
const isSection = (s: string): s is SectionId => SECTIONS.some((x) => x.id === s);
const current = ref<SectionId>(isSection(location.hash.slice(1)) ? (location.hash.slice(1) as SectionId) : 'calendar');
const go = (id: SectionId) => {
  current.value = id;
  history.replaceState(null, '', `#${id}`);
};
addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (isSection(id)) current.value = id;
});

const now = today();
const copied = ref('');
async function copy(text: string, key = text) {
  await navigator.clipboard.writeText(text);
  copied.value = key;
  setTimeout(() => copied.value === key && (copied.value = ''), 1500);
}

// ── calendar ─────────────────────────────────────────────────────────────

const GROUP_KEY = 'wp-tools-groups';
const groups = ref<number[]>(JSON.parse(localStorage.getItem(GROUP_KEY) ?? '[1,2,3,4,5]'));
watch(groups, (g) => localStorage.setItem(GROUP_KEY, JSON.stringify(g)), { deep: true });
const toggleGroup = (g: number) => (groups.value = groups.value.includes(g) ? groups.value.filter((x) => x !== g) : [...groups.value, g].sort());

const todayJ = fromDay(Cal.Jalali, now)!;
const view = ref({ y: todayJ.y, m: todayJ.m });
const selected = ref(now);
function shift(n: number) {
  let { y, m } = view.value;
  m += n;
  if (m < 1) [y, m] = [y - 1, 12];
  if (m > 12) [y, m] = [y + 1, 1];
  if (toDay(Cal.Jalali, { y, m, d: 1 })) view.value = { y, m };
}
function goToday() {
  view.value = { y: todayJ.y, m: todayJ.m };
  selected.value = now;
}
const cells = computed(() => {
  const first = toDay(Cal.Jalali, { y: view.value.y, m: view.value.m, d: 1 });
  const len = monthLength(Cal.Jalali, view.value.y, view.value.m);
  const lead = weekday(first);
  const out: ({ j: number; d: number; g: number; h: number; hol: 0 | 1 | 2; events: number } | null)[] = Array(lead).fill(null);
  for (let i = 0; i < len; i++) {
    const j = first + i;
    out.push({ j, d: i + 1, g: fromDay(Cal.Gregorian, j)!.d, h: fromDay(Cal.Hijri, j)?.d ?? 0, hol: holiday(j), events: dayEvents(j, groups.value).length });
  }
  return out;
});
const monthSub = computed(() => {
  const first = toDay(Cal.Jalali, { y: view.value.y, m: view.value.m, d: 1 });
  const last = first + monthLength(Cal.Jalali, view.value.y, view.value.m) - 1;
  const g1 = fromDay(Cal.Gregorian, first)!;
  const g2 = fromDay(Cal.Gregorian, last)!;
  const h1 = fromDay(Cal.Hijri, first);
  const h2 = fromDay(Cal.Hijri, last);
  const gText = g1.m === g2.m ? `${MONTHS_EN[g1.m - 1]} ${g1.y}` : `${MONTHS_EN[g1.m - 1]} – ${MONTHS_EN[g2.m - 1]} ${g2.y}`;
  const hText = h1 && h2 ? (h1.m === h2.m ? `${MONTHS[2][h1.m - 1]} ${faDigits(h1.y)}` : `${MONTHS[2][h1.m - 1]} – ${MONTHS[2][h2.m - 1]} ${faDigits(h2.y)}`) : '';
  return { gText, hText };
});
const selectedEvents = computed(() => dayEvents(selected.value, groups.value));

// ── convert ──────────────────────────────────────────────────────────────

const convCal = ref<Cal>(Cal.Jalali);
const convDay = ref(now);
const convEvents = computed(() => (convDay.value ? dayEvents(convDay.value, [1, 4]) : []));

// ── span and age ─────────────────────────────────────────────────────────

const fromCal = ref<Cal>(Cal.Jalali);
const toCal = ref<Cal>(Cal.Jalali);
const spanFrom = ref(toDay(Cal.Jalali, { y: 1370, m: 1, d: 1 }));
const spanTo = ref(now);
const spanResult = computed(() => (spanFrom.value && spanTo.value ? span(spanFrom.value, spanTo.value) : null));
const spanText = computed(() => {
  const s = spanResult.value;
  if (!s) return '';
  const parts = [s.years && `${faDigits(s.years)} سال`, s.months && `${faDigits(s.months)} ماه`, s.days && `${faDigits(s.days)} روز`].filter(Boolean);
  return parts.length ? parts.join(' و ') : 'همان روز';
});
const birthday = computed(() => (spanFrom.value && spanFrom.value <= now ? untilBirthday(spanFrom.value, now) : null));
const group3 = (n: number) => faDigits(n.toLocaleString('en-US')).replace(/,/g, '٬');

// ── ID checks ────────────────────────────────────────────────────────────

const idKind = ref<'auto' | IdKind>('auto');
const idText = ref('');
const ID_OPTIONS = [{ value: 'auto', label: 'خودکار' }, ...(Object.keys(ID_LABELS) as IdKind[]).map((k) => ({ value: k, label: ID_LABELS[k] }))] as const;
const idResult = computed(() => (idText.value.trim() ? checkId(idText.value, idKind.value === 'auto' ? undefined : idKind.value) : null));

// ── numbers ──────────────────────────────────────────────────────────────

const numText = ref('1250000');
const num = computed(() => describeNumber(numText.value));
const numRows = computed(() => {
  const n = num.value;
  if (!n) return [];
  const rows: [string, string, boolean?][] = [
    ['به حروف', n.words],
    ['ترتیبی', ordinalFa(n.latin)],
    ['به انگلیسی', n.wordsEn, true],
    ['رقم فارسی', n.persian],
    ['رقم انگلیسی', n.grouped, true],
    ['رقم عربی', n.arabic],
  ];
  const whole = parseNumber(n.latin);
  if (whole && !whole.fraction && !whole.negative && whole.whole.length > 1) {
    const toman = whole.whole.slice(0, -1);
    rows.push(['اگر ریال باشد', `${wordsFa(toman)} تومان`]);
  }
  return rows.filter(([, v]) => v);
});

// ── address ──────────────────────────────────────────────────────────────

const addrText = ref('تهران، خیابان ولیعصر، کوچه نیلوفر، پلاک ۱۲، طبقه ۳، واحد ۵، کد پستی ۱۹۸۳۹۶۹۴۱۱');
const addrDraft = computed(() => addressToEnglish(addrText.value));
const addrAi = ref('');
const addrBusy = ref(false);
const addrError = ref('');
watch(addrText, () => {
  addrAi.value = '';
  addrError.value = '';
});
async function polish() {
  addrBusy.value = true;
  addrError.value = '';
  try {
    addrAi.value = (await call('address:english', { text: addrText.value, draft: addrDraft.value })).text;
  } catch (err) {
    addrError.value = err instanceof Error ? err.message : String(err);
  }
  addrBusy.value = false;
}
const openSettings = () => void call('options:open', { section: 'translate' });
</script>

<template>
  <div class="layout">
    <header class="appbar">
      <div class="appbar-in">
        <img src="/icons/icon.svg" width="32" height="32" alt="" />
        <strong>وب‌پاد</strong>
        <span class="crumb">ابزارهای فارسی</span>
        <span class="spacer" />
        <ThemeToggle />
      </div>
      <nav class="tabs" aria-label="ابزارها">
        <button v-for="s in SECTIONS" :key="s.id" type="button" :aria-current="current === s.id ? 'page' : undefined" @click="go(s.id)">
          <Icon :name="s.icon" :size="18" />{{ s.label }}
        </button>
      </nav>
    </header>

    <main>
      <!-- Calendar -->
      <div v-if="current === 'calendar'" class="cal-layout">
        <section class="card month">
          <header class="month-head">
            <div>
              <h1>{{ MONTHS[0][view.m - 1] }} {{ faDigits(view.y) }}</h1>
              <p class="muted"><span dir="ltr">{{ monthSub.gText }}</span><template v-if="monthSub.hText"> · {{ monthSub.hText }}</template></p>
            </div>
            <div class="nav">
              <button class="icon-btn" type="button" aria-label="ماه قبل" @click="shift(-1)"><Icon name="arrowRight" :size="18" /></button>
              <button class="btn soft sm" type="button" @click="goToday"><Icon name="today" :size="16" />امروز</button>
              <button class="icon-btn" type="button" aria-label="ماه بعد" @click="shift(1)"><Icon name="arrowLeft" :size="18" /></button>
            </div>
          </header>
          <div class="grid" role="grid" :aria-label="`${MONTHS[0][view.m - 1]} ${faDigits(view.y)}`">
            <div v-for="(w, i) in WEEKDAYS" :key="w" class="wd" :class="{ fri: i === 6 }" role="columnheader">{{ w }}</div>
            <template v-for="(c, i) in cells" :key="i">
              <div v-if="!c" class="cell empty" />
              <button
                v-else
                type="button"
                class="cell"
                :class="{ hol: c.hol === 1, maybe: c.hol === 2, today: c.j === now, sel: c.j === selected }"
                :aria-pressed="c.j === selected"
                :aria-label="formatDate(Cal.Jalali, c.j, { weekday: true }) + (c.hol ? '، تعطیل' : '')"
                @click="selected = c.j"
              >
                <span class="d">{{ faDigits(c.d) }}</span>
                <span class="sub"><span dir="ltr">{{ c.g }}</span><span v-if="c.h">{{ faDigits(c.h) }}</span></span>
                <i v-if="c.events" class="dot" />
              </button>
            </template>
          </div>
          <div class="legend muted">
            <span><i class="sw hol" />تعطیل</span>
            <span><i class="sw maybe" />تعطیلی قمری پیش‌بینی‌شده</span>
            <span><i class="dot inline" />مناسبت</span>
          </div>
        </section>

        <aside class="stack">
          <section class="card day">
            <h2>{{ formatDate(Cal.Jalali, selected, { weekday: true }) }}</h2>
            <p class="muted">
              <span dir="ltr">{{ formatDate(Cal.Gregorian, selected, { latin: true }) }}</span>
              · {{ formatDate(Cal.Hijri, selected) }}<template v-if="lunarComputed(selected)"> (محاسباتی)</template>
            </p>
            <p v-if="holiday(selected)" class="badge hol-badge">{{ holiday(selected) === 2 ? 'تعطیلی قمری پیش‌بینی‌شده' : 'تعطیل' }}</p>
            <ul v-if="selectedEvents.length" class="events">
              <li v-for="(e, i) in selectedEvents" :key="i" :class="{ hol: e.holiday }">
                <span>{{ e.title }}</span>
                <small class="muted">{{ GROUPS[e.group] }}<template v-if="e.computed"> · تاریخ قمری پیش‌بینی‌شده</template></small>
              </li>
            </ul>
            <p v-else class="muted">مناسبتی ثبت نشده است.</p>
          </section>
          <section class="card day">
            <h2 class="small">مناسبت‌ها</h2>
            <div class="chips">
              <button v-for="g in [1, 4, 3, 2, 5]" :key="g" type="button" class="chip" :aria-pressed="groups.includes(g)" @click="toggleGroup(g)">{{ GROUPS[g] }}</button>
            </div>
            <p class="muted fine">داده‌ها از روزپاد و تقویم رسمی ایران. آغاز ماه‌های قمری از سال ۱۴۰۶ محاسباتی است و ممکن است با رؤیت هلال یک روز جابه‌جا شود.</p>
          </section>
        </aside>
      </div>

      <!-- Convert -->
      <div v-else-if="current === 'convert'" class="stack">
        <Panel title="تبدیل تاریخ" icon="swap" hint="تاریخ را در هر تقویمی وارد کنید؛ هر سه تقویم و روز هفته را می‌بینید.">
          <div class="pad"><DateInput v-model="convDay" v-model:cal="convCal" label="تاریخ" /></div>
          <div v-if="convDay" class="results">
            <div v-for="c in [Cal.Jalali, Cal.Gregorian, Cal.Hijri]" :key="c" class="result">
              <small class="muted">{{ CAL_NAMES[c] }}</small>
              <strong :dir="c === Cal.Gregorian ? 'ltr' : undefined">{{ c === Cal.Gregorian ? formatDate(c, convDay, { latin: true }) : formatDate(c, convDay) }}</strong>
              <span class="muted">{{ c === Cal.Gregorian ? formatDate(c, convDay) : '' }}<template v-if="c === Cal.Hijri && lunarComputed(convDay)">محاسباتی</template></span>
            </div>
            <div class="result">
              <small class="muted">روز هفته</small>
              <strong>{{ WEEKDAYS[weekday(convDay)] }}</strong>
              <span class="muted">{{ holiday(convDay) ? 'تعطیل' : '' }}</span>
            </div>
          </div>
          <p v-else class="pad muted">این تاریخ وجود ندارد یا خارج از سال‌های ۱۳۰۴ تا ۱۴۹۸ شمسی است.</p>
          <ul v-if="convEvents.length" class="events pad">
            <li v-for="(e, i) in convEvents" :key="i" :class="{ hol: e.holiday }"><span>{{ e.title }}</span></li>
          </ul>
        </Panel>
      </div>

      <!-- Span and age -->
      <div v-else-if="current === 'span'" class="stack">
        <Panel title="فاصله‌ی دو تاریخ و سن" icon="hourglass" hint="برای سن، تاریخ تولد را در «از» بگذارید و «تا» را امروز بگذارید.">
          <div class="pad two">
            <DateInput v-model="spanFrom" v-model:cal="fromCal" label="از (تاریخ تولد)" />
            <DateInput v-model="spanTo" v-model:cal="toCal" label="تا" />
          </div>
          <div v-if="spanResult" class="results">
            <div class="result wide">
              <small class="muted">فاصله</small>
              <strong>{{ spanText }}</strong>
            </div>
            <div class="result">
              <small class="muted">به روز</small>
              <strong>{{ group3(spanResult.totalDays) }} روز</strong>
              <span class="muted">{{ group3(Math.floor(spanResult.totalDays / 7)) }} هفته</span>
            </div>
            <div v-if="birthday !== null && spanTo === now" class="result">
              <small class="muted">تا تولد بعدی</small>
              <strong>{{ birthday === 0 ? 'امروز تولد است' : `${faDigits(birthday)} روز` }}</strong>
              <span class="muted">روز تولد: {{ WEEKDAYS[weekday(spanFrom)] }}</span>
            </div>
          </div>
          <p v-else class="pad muted">هر دو تاریخ را کامل و درست وارد کنید.</p>
        </Panel>
      </div>

      <!-- ID checks -->
      <div v-else-if="current === 'ids'" class="stack">
        <Panel title="اعتبارسنجی شماره‌ها" icon="idCard" hint="کد ملی، شماره‌ی کارت (با نام بانک)، شبا (با نام بانک)، موبایل (با اپراتور) و کد پستی. فقط رقم کنترلی و قالب بررسی می‌شود، نه اینکه شماره به نام چه کسی است.">
          <div class="pad stack-sm">
            <Segmented v-model="idKind" :options="ID_OPTIONS" label="نوع شماره" />
            <input v-model="idText" type="text" dir="ltr" inputmode="text" placeholder="0012345678 · 6037… · IR… · 0912…" aria-label="شماره" class="big" />
          </div>
          <div v-if="idResult" class="verdict" :class="idResult.valid ? 'ok' : 'bad'" role="status">
            <Icon :name="idResult.valid ? 'check' : 'x'" :size="20" />
            <div>
              <strong>{{ ID_LABELS[idResult.kind] }} {{ idResult.valid ? 'درست است' : 'نادرست است' }}</strong>
              <span v-if="idResult.owner">{{ idResult.owner }}</span>
              <span v-else-if="idResult.kind === 'card' || idResult.kind === 'sheba'" class="muted">بانک شناخته نشد</span>
              <span dir="ltr" class="mono">{{ idResult.pretty }}</span>
            </div>
            <button class="btn ghost sm" type="button" @click="copy(idResult.value, 'id')"><Icon :name="copied === 'id' ? 'check' : 'copy'" :size="16" />کپی</button>
          </div>
          <p v-else-if="idText.trim()" class="pad muted">قالب این شماره شناخته نشد.</p>
        </Panel>
      </div>

      <!-- Numbers -->
      <div v-else-if="current === 'numbers'" class="stack">
        <Panel title="عدد به حروف و تبدیل رقم" icon="calculator" hint="روی هر سایتی هم عدد را انتخاب کنید، راست‌کلیک ← «عدد به حروف».">
          <div class="pad"><input v-model="numText" type="text" dir="ltr" inputmode="decimal" aria-label="عدد" class="big" /></div>
          <ul v-if="numRows.length" class="num-rows">
            <li v-for="[label, value, ltr] in numRows" :key="label">
              <small class="muted">{{ label }}</small>
              <span :dir="ltr ? 'ltr' : undefined">{{ value }}</span>
              <button class="icon-btn" type="button" :aria-label="`کپی ${label}`" @click="copy(value, label)"><Icon :name="copied === label ? 'check' : 'copy'" :size="16" /></button>
            </li>
          </ul>
          <p v-else class="pad muted">یک عدد بنویسید (رقم فارسی یا انگلیسی، با اعشار یا بی‌اعشار).</p>
        </Panel>
      </div>

      <!-- Address -->
      <div v-else-if="current === 'address'" class="stack">
        <Panel title="نشانی فارسی به انگلیسی" icon="mapPin" hint="برای فرم‌های خارجی و بسته‌های پستی. ترتیب بخش‌ها برعکس می‌شود و واژه‌هایی مثل خیابان و پلاک ترجمه می‌شوند. نام‌های ناآشنا با قاعده نوشته می‌شوند؛ اگر کلید هوش مصنوعی دارید، دقیق‌ترش کنید.">
          <div class="pad"><textarea v-model="addrText" rows="3" aria-label="نشانی فارسی" /></div>
          <div v-if="addrDraft" class="pad stack-sm">
            <div class="out" dir="ltr">{{ addrAi || addrDraft }}</div>
            <div class="actions">
              <button class="btn primary sm" type="button" @click="copy(addrAi || addrDraft, 'addr')"><Icon :name="copied === 'addr' ? 'check' : 'copy'" :size="16" />کپی</button>
              <button class="btn soft sm" type="button" :disabled="addrBusy" @click="polish"><Icon name="sparkle" :size="16" />{{ addrBusy ? 'در حال نوشتن…' : addrAi ? 'دوباره با هوش مصنوعی' : 'دقیق‌تر با هوش مصنوعی' }}</button>
              <span v-if="addrAi" class="muted">نوشته‌ی هوش مصنوعی؛ پیش از فرستادن یک بار بخوانید.</span>
            </div>
            <p v-if="addrError" class="error">{{ addrError }} <button v-if="/کلید/.test(addrError)" class="link" type="button" @click="openSettings">باز کردن تنظیمات</button></p>
          </div>
        </Panel>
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
.tabs,
main {
  max-width: 980px;
  margin: 0 auto;
  padding-inline: 24px;
}
.appbar-in {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 60px;
}
.appbar img {
  border-radius: var(--r-sm);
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
.spacer {
  flex: 1;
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
  padding-block: 28px 80px;
}
.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.stack-sm {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pad {
  margin: 0;
  padding: 16px;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
@media (max-width: 720px) {
  .two {
    grid-template-columns: 1fr;
  }
}

/* calendar */
.cal-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  align-items: start;
}
@media (max-width: 860px) {
  .cal-layout {
    grid-template-columns: 1fr;
  }
}
.month {
  padding: 20px;
}
.month-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
h1 {
  margin: 0;
  font-size: var(--fs-3xl);
  font-weight: 600;
  line-height: var(--lh-tight);
}
.month-head p {
  margin: 2px 0 0;
  font-size: var(--fs-sm);
}
.nav {
  display: flex;
  align-items: center;
  gap: 6px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}
.wd {
  padding: 4px 0 6px;
  text-align: center;
  font-size: var(--fs-xs);
  color: var(--text-2);
}
.wd.fri {
  color: var(--danger-text, #b04028);
}
.cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 68px;
  padding: 6px 4px;
  border: 1px solid transparent;
  border-radius: var(--r-md);
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s;
}
.cell:hover {
  background: var(--hover);
}
.cell.empty {
  background: none;
  cursor: default;
}
.cell .d {
  font-size: var(--fs-xl);
  font-weight: 600;
  line-height: 1.2;
}
.cell .sub {
  display: flex;
  gap: 8px;
  font-size: var(--fs-xs);
  color: var(--text-3);
}
.cell.hol .d {
  color: var(--danger-text, #b04028);
}
.cell.maybe .d {
  color: var(--danger-text, #b04028);
  opacity: 0.6;
}
.cell.today {
  border-color: var(--accent);
}
.cell.sel {
  background: var(--accent-soft);
  border-color: var(--accent);
}
.dot {
  position: absolute;
  top: 6px;
  inset-inline-start: 6px;
  width: 6px;
  height: 6px;
  border-radius: var(--r-full);
  background: var(--accent);
}
.dot.inline {
  position: static;
  display: inline-block;
  margin-inline-end: 6px;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 14px;
  font-size: var(--fs-xs);
}
.sw {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-inline-end: 6px;
  border-radius: 3px;
  background: var(--danger-text, #b04028);
  vertical-align: -1px;
}
.sw.maybe {
  opacity: 0.5;
}
.day {
  padding: 16px;
}
.day h2 {
  margin: 0;
  font-size: var(--fs-lg);
  font-weight: 600;
  line-height: var(--lh-tight);
}
.day h2.small {
  font-size: var(--fs-base);
}
.day > p {
  margin: 4px 0 0;
  font-size: var(--fs-sm);
}
.hol-badge {
  display: inline-flex;
  margin-top: 10px;
  background: color-mix(in srgb, #e2664c 16%, transparent);
  color: var(--danger-text, #b04028);
}
.events {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.events li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-inline-start: 10px;
  border-inline-start: 2px solid var(--border);
  font-size: var(--fs-sm);
  line-height: var(--lh);
}
.events li.hol {
  border-color: #e2664c;
}
.events small {
  font-size: var(--fs-xs);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.chip {
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-sm);
  cursor: pointer;
}
.chip[aria-pressed='true'] {
  background: var(--accent-soft);
  border-color: transparent;
  color: var(--accent-strong);
}
.fine {
  margin: 12px 0 0;
  font-size: var(--fs-xs);
  line-height: var(--lh);
}

/* results */
.results {
  display: flex;
  flex-wrap: wrap;
  border-top: 1px solid var(--border);
}
.result {
  flex: 1 1 200px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  border-inline-end: 1px solid var(--border);
  margin-bottom: -1px;
}
.result.wide {
  flex-basis: 100%;
}
.result strong {
  font-size: var(--fs-xl);
  font-weight: 600;
}
.result span {
  font-size: var(--fs-sm);
}
.big {
  width: 100%;
  height: 48px;
  font-size: var(--fs-xl);
}
.verdict {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 16px 16px;
  padding: 14px 16px;
  border-radius: var(--r-lg);
}
.verdict > div {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.verdict.ok {
  background: color-mix(in srgb, #4f8a5b 14%, transparent);
  color: var(--text);
}
.verdict.ok > svg {
  color: #4f8a5b;
}
.verdict.bad {
  background: color-mix(in srgb, #e2664c 14%, transparent);
}
.verdict.bad > svg {
  color: #b04028;
}
.mono {
  font-variant-numeric: tabular-nums;
  color: var(--text-2);
  text-align: end;
}
.num-rows {
  list-style: none;
  margin: 0;
  padding: 0;
}
.num-rows li {
  display: grid;
  grid-template-columns: 110px 1fr auto;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 6px 16px;
  border-top: 1px solid var(--border);
  font-size: var(--fs-lg);
}
.num-rows li span[dir='ltr'] {
  text-align: start;
}
textarea {
  width: 100%;
  resize: vertical;
  font-size: var(--fs-lg);
  line-height: var(--lh-read);
}
.out {
  padding: 14px 16px;
  border-radius: var(--r-lg);
  background: var(--surface-2);
  font-size: var(--fs-lg);
  line-height: var(--lh-read);
  user-select: all;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.error {
  margin: 0;
  color: var(--danger-text, #b04028);
  font-size: var(--fs-sm);
}
.link {
  border: 0;
  padding: 0;
  background: none;
  color: var(--accent-strong);
  font: inherit;
  cursor: pointer;
}
</style>
