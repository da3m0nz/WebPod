<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { assetUrl, ext } from '@/shared/browser';
import { safeFileName } from '@/shared/filename';
import { getCapture } from '@/shared/idb';
import { call } from '@/shared/rpc';
import { captureStore } from '@/shared/settings';
import Icon, { type IconName } from '../components/Icon.vue';
import { box, render, TEXT_FONT, type Point, type Shape, type Tool } from './draw';
import { jpegToPdf } from './pdf';
import { readImage, type OcrProgress } from './ocr';

interface State {
  base: HTMLCanvasElement;
  shapes: Shape[];
}

const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: 'arrow', icon: 'arrow', label: 'فلش' },
  { id: 'rect', icon: 'rect', label: 'کادر' },
  { id: 'line', icon: 'line', label: 'خط' },
  { id: 'pen', icon: 'pen', label: 'قلم' },
  { id: 'text', icon: 'text', label: 'متن' },
  { id: 'blur', icon: 'blur', label: 'محو' },
  { id: 'crop', icon: 'crop', label: 'برش' },
];
const COLORS = ['#b04028', '#e2664c', '#e0a23b', '#4f8a5b', '#3b4fd2', '#1f1e1c', '#ffffff'];
const SIZES = [2, 4, 8];

const canvas = ref<HTMLCanvasElement | null>(null);
const title = ref('');
const error = ref('');
const tool = ref<Tool>('arrow');
const color = ref(COLORS[0]!);
const size = ref(4);
const history = shallowRef<State[]>([]);
const index = ref(-1);
const draft = shallowRef<Shape | null>(null);
const cropRect = ref<{ a: Point; b: Point } | null>(null);
const textBox = ref<{ at: Point; left: number; top: number; value: string } | null>(null);
const toast = ref('');

const state = computed(() => history.value[index.value] ?? null);
const canUndo = computed(() => index.value > 0);
const canRedo = computed(() => index.value < history.value.length - 1);

function push(next: State) {
  history.value = [...history.value.slice(0, index.value + 1), next];
  index.value = history.value.length - 1;
  paint();
}

function paint() {
  const c = canvas.value;
  const s = state.value;
  if (!c || !s) return;
  if (c.width !== s.base.width || c.height !== s.base.height) {
    c.width = s.base.width;
    c.height = s.base.height;
  }
  render(c.getContext('2d')!, s.base, draft.value ? [...s.shapes, draft.value] : s.shapes);
  if (cropRect.value) {
    const ctx = c.getContext('2d')!;
    const r = box(cropRect.value.a, cropRect.value.b);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath();
    ctx.rect(0, 0, c.width, c.height);
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(1, c.width / 800);
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.restore();
  }
}

/** Mouse position in image pixels. */
function point(e: PointerEvent): Point {
  const c = canvas.value!;
  const r = c.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
}

let dragging = false;
const scale = () => (canvas.value ? canvas.value.width / canvas.value.getBoundingClientRect().width : 1);

function down(e: PointerEvent) {
  if (!state.value || e.button !== 0) return;
  const p = point(e);
  if (tool.value === 'text') {
    commitText();
    const r = canvas.value!.getBoundingClientRect();
    textBox.value = { at: p, left: e.clientX - r.left, top: e.clientY - r.top, value: '' };
    void nextTick(() => document.querySelector<HTMLTextAreaElement>('.text-input')?.focus());
    return;
  }
  dragging = true;
  canvas.value!.setPointerCapture(e.pointerId);
  const sz = size.value * scale();
  if (tool.value === 'crop') cropRect.value = { a: p, b: p };
  else if (tool.value === 'pen') draft.value = { kind: 'pen', points: [p], color: color.value, size: sz };
  else if (tool.value === 'blur') draft.value = { kind: 'blur', a: p, b: p };
  else draft.value = { kind: tool.value, a: p, b: p, color: color.value, size: sz };
  paint();
}

function move(e: PointerEvent) {
  if (!dragging) return;
  const p = point(e);
  const d = draft.value;
  if (tool.value === 'crop' && cropRect.value) cropRect.value = { ...cropRect.value, b: p };
  else if (d?.kind === 'pen') draft.value = { ...d, points: [...d.points, p] };
  else if (d && 'b' in d) draft.value = { ...d, b: p };
  paint();
}

function up() {
  if (!dragging) return;
  dragging = false;
  const d = draft.value;
  draft.value = null;
  if (d && state.value) push({ base: state.value.base, shapes: [...state.value.shapes, d] });
  paint();
}

function commitText() {
  const t = textBox.value;
  textBox.value = null;
  if (!t || !t.value.trim() || !state.value) return;
  push({ base: state.value.base, shapes: [...state.value.shapes, { kind: 'text', at: t.at, text: t.value, color: color.value, size: size.value * scale() }] });
}

/** Flatten annotations into a new base, cropped to the selection. */
function applyCrop() {
  const s = state.value;
  const c = canvas.value;
  if (!s || !c || !cropRect.value) return;
  const r = box(cropRect.value.a, cropRect.value.b);
  cropRect.value = null;
  if (r.w < 4 || r.h < 4) return paint();
  render(c.getContext('2d')!, s.base, s.shapes);
  const next = document.createElement('canvas');
  next.width = Math.round(r.w);
  next.height = Math.round(r.h);
  next.getContext('2d')!.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, next.width, next.height);
  push({ base: next, shapes: [] });
  tool.value = 'arrow';
}

function cancelCrop() {
  cropRect.value = null;
  paint();
}

function undo() {
  if (canUndo.value) index.value--;
  paint();
}
function redo() {
  if (canRedo.value) index.value++;
  paint();
}

function flash(message: string) {
  toast.value = message;
  setTimeout(() => (toast.value = ''), 1800);
}

async function exportBlob(type: string, quality?: number): Promise<Blob> {
  commitText();
  paint();
  return new Promise((resolve, reject) => canvas.value!.toBlob((b) => (b ? resolve(b) : reject(new Error('export'))), type, quality));
}

async function download() {
  const settings = await captureStore.load();
  const type = settings.format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const blob = await exportBlob(type, settings.quality);
  save(blob, settings.format === 'jpeg' ? 'jpg' : 'png');
}

/** Save through the downloads API, which keeps the file name (a link's download attribute may not). */
function save(blob: Blob, extension: string) {
  const url = URL.createObjectURL(blob);
  void ext.downloads.download({ url, filename: safeFileName(title.value, extension, 'screenshot') }).finally(() => setTimeout(() => URL.revokeObjectURL(url), 60_000));
}

async function downloadPdf() {
  const blob = await exportBlob('image/jpeg', 0.92);
  const pdf = jpegToPdf(new Uint8Array(await blob.arrayBuffer()), canvas.value!.width, canvas.value!.height);
  save(new Blob([pdf], { type: 'application/pdf' }), 'pdf');
}

async function copy() {
  try {
    const blob = await exportBlob('image/png');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    flash('تصویر کپی شد');
  } catch {
    flash('کپی انجام نشد');
  }
}

// ── text in the image: read and translate with the user's AI key ──────────
const ocr = ref<{ busy: boolean; original: string; translation: string; error: string; offline?: boolean; progress?: OcrProgress } | null>(null);

/** Read the text on this device (Persian and English), without any key. */
async function readOffline() {
  if (!canvas.value) return;
  commitText();
  paint();
  ocr.value = { busy: true, original: '', translation: '', error: '', offline: true, progress: { progress: 0, label: 'آماده کردن موتور' } };
  try {
    const text = await readImage(canvas.value, (p) => {
      if (ocr.value?.busy) ocr.value.progress = p;
    });
    ocr.value = { busy: false, original: text, translation: '', error: text ? '' : 'متنی در تصویر پیدا نشد.', offline: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ocr.value = { busy: false, original: '', translation: '', offline: true,
      error: /fetch|network|traineddata/i.test(msg) ? 'داده‌ی زبان دریافت نشد. بار اول به اینترنت نیاز است؛ بعد از آن بدون اینترنت کار می‌کند.' : msg };
  }
}
const MAX_SIDE = 2000;

async function translateImageText() {
  if (!canvas.value) return;
  commitText();
  paint();
  ocr.value = { busy: true, original: '', translation: '', error: '' };
  try {
    // Large screenshots are scaled down: smaller upload, same legibility for the model.
    const src = canvas.value;
    const scale = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
    const small = document.createElement('canvas');
    small.width = Math.round(src.width * scale);
    small.height = Math.round(src.height * scale);
    small.getContext('2d')!.drawImage(src, 0, 0, small.width, small.height);
    const res = await call('image:translate', { dataUrl: small.toDataURL('image/jpeg', 0.88) });
    ocr.value = { busy: false, original: res.original, translation: res.translation, error: res.original ? '' : 'متنی در تصویر پیدا نشد.' };
  } catch (err) {
    ocr.value = { busy: false, original: '', translation: '', error: err instanceof Error ? err.message : String(err) };
  }
}

async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
  flash('متن کپی شد');
}

function onKey(e: KeyboardEvent) {
  if (textBox.value) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
  } else if (mod && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
  } else if (mod && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void download();
  } else if (mod && e.key.toLowerCase() === 'c') {
    e.preventDefault();
    void copy();
  } else if (e.key === 'Enter' && cropRect.value) {
    applyCrop();
  } else if (e.key === 'Escape' && cropRect.value) {
    cancelCrop();
  }
}

onMounted(async () => {
  addEventListener('keydown', onKey);
  const face = new FontFace(TEXT_FONT, `url("${assetUrl('fonts/vazir/variable/Vazirmatn[wght].woff2')}")`, { weight: '100 900' });
  void face.load().then(() => document.fonts.add(face), () => {});
  const capture = await getCapture(location.hash.slice(1)).catch(() => undefined);
  if (!capture) {
    error.value = 'این تصویر دیگر در دسترس نیست. دوباره اسکرین‌شات بگیرید.';
    return;
  }
  title.value = capture.title;
  document.title = `${capture.title} · وب‌پاد`;
  const bitmap = await createImageBitmap(capture.blob);
  const base = document.createElement('canvas');
  base.width = bitmap.width;
  base.height = bitmap.height;
  base.getContext('2d')!.drawImage(bitmap, 0, 0);
  push({ base, shapes: [] });
});
onUnmounted(() => removeEventListener('keydown', onKey));
</script>

<template>
  <div class="editor">
    <header>
      <div class="brand">
        <img src="/icons/icon.svg" width="28" height="28" alt="" />
        <div>
          <strong>ویرایشگر تصویر</strong>
          <small v-if="title" dir="auto">{{ title }}</small>
        </div>
      </div>

      <div class="toolbar">
        <div class="group" role="radiogroup" aria-label="ابزار">
          <button
            v-for="t in TOOLS"
            :key="t.id"
            type="button"
            role="radio"
            class="tool"
            :aria-checked="tool === t.id"
            :aria-label="t.label"
            :title="t.label"
            @click="(commitText(), cancelCrop(), (tool = t.id))"
          >
            <Icon :name="t.icon" :size="18" />
          </button>
        </div>
        <span class="sep" />
        <div class="group" role="radiogroup" aria-label="رنگ">
          <button
            v-for="c in COLORS"
            :key="c"
            type="button"
            role="radio"
            class="swatch"
            :aria-checked="color === c"
            :aria-label="c"
            :style="{ background: c }"
            @click="color = c"
          />
        </div>
        <span class="sep" />
        <div class="group" role="radiogroup" aria-label="ضخامت">
          <button v-for="s in SIZES" :key="s" type="button" role="radio" class="tool" :aria-checked="size === s" :aria-label="`ضخامت ${s}`" @click="size = s">
            <span class="dot" :style="{ width: `${s + 3}px`, height: `${s + 3}px` }" />
          </button>
        </div>
        <span class="sep" />
        <div class="group">
          <button type="button" class="tool" :disabled="!canUndo" title="واگرد (Ctrl + Z)" aria-label="واگرد" @click="undo"><Icon name="undo" :size="18" /></button>
          <button type="button" class="tool" :disabled="!canRedo" title="از نو (Ctrl + Y)" aria-label="از نو" @click="redo"><Icon name="redo" :size="18" /></button>
        </div>
      </div>

      <div class="end">
        <template v-if="cropRect">
          <button class="btn" type="button" @click="cancelCrop">لغو برش</button>
          <button class="btn primary" type="button" @click="applyCrop"><Icon name="check" :size="16" />اعمال برش</button>
        </template>
        <template v-else>
          <button class="btn" type="button" title="خواندن متن فارسی و انگلیسی تصویر روی همین دستگاه، بدون کلید" :disabled="ocr?.busy" @click="readOffline">
            <Icon name="ocr" :size="16" />{{ ocr?.busy && ocr.offline ? 'در حال خواندن…' : 'متن تصویر' }}
          </button>
          <button class="btn" type="button" title="خواندن و ترجمه‌ی متن داخل تصویر با Gemini یا OpenAI" :disabled="ocr?.busy" @click="translateImageText">
            <Icon name="translate" :size="16" />{{ ocr?.busy && !ocr.offline ? 'در حال خواندن…' : 'ترجمه‌ی متن تصویر' }}
          </button>
          <button class="btn" type="button" title="Ctrl + C" @click="copy"><Icon name="copy" :size="16" />کپی</button>
          <button class="btn" type="button" title="ذخیره به PDF" @click="downloadPdf"><Icon name="pdf" :size="16" />PDF</button>
          <button class="btn primary" type="button" title="Ctrl + S" @click="download"><Icon name="download" :size="16" />دانلود</button>
        </template>
      </div>
    </header>

    <main>
      <p v-if="error" class="muted">{{ error }}</p>
      <div v-else class="stage">
        <canvas
          ref="canvas"
          :class="`cursor-${tool}`"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="up"
        />
        <textarea
          v-if="textBox"
          v-model="textBox.value"
          class="text-input"
          dir="auto"
          rows="1"
          placeholder="متن…"
          :style="{ left: `${textBox.left}px`, top: `${textBox.top}px`, color, fontSize: `${size * 6}px` }"
          @keydown.enter.exact.prevent="commitText"
          @keydown.esc="textBox = null"
          @blur="commitText"
        />
      </div>
    </main>
    <aside v-if="ocr" class="ocr glass" aria-live="polite">
      <div class="ocr-head">
        <strong><Icon :name="ocr.offline ? 'ocr' : 'translate'" :size="16" />متن تصویر</strong>
        <button class="icon-btn" type="button" aria-label="بستن" title="بستن" @click="ocr = null"><Icon name="x" :size="16" /></button>
      </div>
      <div v-if="ocr.busy && ocr.offline" class="ocr-progress">
        <p class="muted">{{ ocr.progress?.label }}…</p>
        <progress :value="ocr.progress?.progress ?? 0" max="1" />
        <p class="muted fine">همه روی همین دستگاه انجام می‌شود. بار اول داده‌ی فارسی و انگلیسی (حدود ۵ مگابایت) از GitHub دریافت و نگه داشته می‌شود.</p>
      </div>
      <p v-else-if="ocr.busy" class="muted">در حال خواندن و ترجمه…</p>
      <p v-else-if="ocr.error" class="err">{{ ocr.error }}</p>
      <section v-else-if="ocr.offline">
        <div class="ocr-row"><small>متن خوانده‌شده</small><button class="btn sm" type="button" @click="copyText(ocr.original)"><Icon name="copy" :size="14" />کپی</button></div>
        <p dir="auto" class="orig plain">{{ ocr.original }}</p>
        <p class="muted fine">خواندن ماشینی است؛ پیش از استفاده یک بار بخوانید.</p>
      </section>
      <template v-else>
        <section>
          <div class="ocr-row"><small>ترجمه</small><button class="btn sm" type="button" @click="copyText(ocr.translation)"><Icon name="copy" :size="14" />کپی</button></div>
          <p dir="auto">{{ ocr.translation }}</p>
        </section>
        <section>
          <div class="ocr-row"><small>متن اصلی</small><button class="btn sm" type="button" @click="copyText(ocr.original)"><Icon name="copy" :size="14" />کپی</button></div>
          <p dir="auto" class="orig">{{ ocr.original }}</p>
        </section>
      </template>
    </aside>
    <div v-if="toast" class="toast" role="status">{{ toast }}</div>
  </div>
</template>

<style scoped>
.editor {
  min-height: 100vh;
}
header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  padding: 10px 20px;
  background: color-mix(in srgb, var(--surface) 85%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.brand img {
  border-radius: var(--r-sm);
}
.brand div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand strong {
  font-size: var(--fs-base);
  font-weight: 600;
  white-space: nowrap;
}
@media (max-width: 1100px) {
  .brand div {
    display: none;
  }
}
.brand small {
  overflow: hidden;
  max-width: 260px;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--fs-sm);
  color: var(--text-2);
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--shadow);
  backdrop-filter: var(--blur);
}
.group {
  display: flex;
  align-items: center;
  gap: 2px;
}
.sep {
  width: 1px;
  height: 22px;
  background: var(--border);
}
.end {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.tool {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.tool:hover {
  background: var(--hover);
  color: var(--text);
}
.tool[aria-checked='true'] {
  background: var(--accent-soft);
  color: var(--accent-strong);
}
.tool:disabled {
  opacity: 0.35;
  cursor: default;
}
.dot {
  display: block;
  border-radius: 50%;
  background: currentColor;
}
.swatch {
  width: 22px;
  height: 22px;
  margin: 0 2px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
  cursor: pointer;
}
.swatch[aria-checked='true'] {
  box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--accent);
}
main {
  display: grid;
  place-items: start center;
  padding: 32px 24px;
}
.stage {
  position: relative;
  line-height: 0;
}
canvas {
  max-width: calc(100vw - 48px);
  height: auto;
  border-radius: var(--r-md);
  box-shadow: var(--shadow-lift), 0 0 0 1px var(--border);
  touch-action: none;
}
.cursor-text {
  cursor: text;
}
canvas:not(.cursor-text) {
  cursor: crosshair;
}
.text-input {
  position: absolute;
  min-width: 140px;
  height: auto;
  padding: 2px 4px;
  border: 1px dashed currentColor;
  background: transparent;
  font-family: 'WebPod Editor', Tahoma, sans-serif;
  font-weight: 500;
  line-height: var(--lh-tight);
  outline: none;
  resize: none;
}
.ocr {
  position: fixed;
  inset-block-start: 88px;
  inset-inline-start: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(360px, calc(100vw - 32px));
  max-height: calc(100vh - 112px);
  padding: 14px 16px;
  overflow: auto;
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-lift);
  line-height: var(--lh-read);
}
.ocr-head,
.ocr-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ocr-head strong {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-base);
}
.ocr-head svg {
  color: var(--icon);
}
.ocr small {
  color: var(--text-2);
}
.ocr p {
  margin: 4px 0 0;
  white-space: pre-wrap;
  unicode-bidi: plaintext;
  font-size: var(--fs-base);
}
.ocr .orig {
  color: var(--text-2);
  font-size: var(--fs-md);
}
.ocr-progress progress {
  width: 100%;
  accent-color: var(--accent);
}
.ocr .fine {
  font-size: var(--fs-xs);
}
.ocr .orig.plain {
  white-space: pre-wrap;
  color: var(--text);
}
.ocr .err {
  color: var(--danger);
  font-size: var(--fs-md);
}
.toast {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 16px;
  border-radius: var(--r-md);
  background: var(--text);
  color: var(--surface);
  box-shadow: var(--shadow-lift);
  font-size: var(--fs-md);
}
</style>
