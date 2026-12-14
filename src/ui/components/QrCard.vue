<script setup lang="ts">
import { encode } from 'uqr';
import { onMounted, ref, watch } from 'vue';
import { ext } from '@/shared/browser';
import { safeFileName } from '@/shared/filename';
import Icon from './Icon.vue';

/** A QR code of a link, drawn on this device (uqr, MIT), to save or copy. */
const props = defineProps<{ text: string; title?: string }>();
const canvas = ref<HTMLCanvasElement>();
const note = ref('');

const QUIET = 3;
function draw() {
  const c = canvas.value;
  if (!c) return;
  const qr = encode(props.text, { ecc: 'M' });
  const n = qr.size + QUIET * 2;
  const cell = Math.max(4, Math.floor(512 / n));
  c.width = c.height = n * cell;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#14140f';
  qr.data.forEach((row, y) => row.forEach((on, x) => on && ctx.fillRect((x + QUIET) * cell, (y + QUIET) * cell, cell, cell)));
}
onMounted(draw);
watch(() => props.text, draw);

const blob = () => new Promise<Blob>((resolve, reject) => canvas.value!.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
function flash(text: string) {
  note.value = text;
  setTimeout(() => (note.value = ''), 1500);
}
async function copy() {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': await blob() })]);
    flash('کپی شد');
  } catch {
    flash('کپی نشد');
  }
}
async function save() {
  // A data: URL survives the popup closing while the download starts.
  await ext.downloads.download({ url: canvas.value!.toDataURL('image/png'), filename: safeFileName(`QR ${props.title || 'page'}`, 'png', 'qr') });
}
</script>

<template>
  <div class="qr">
    <canvas ref="canvas" role="img" :aria-label="`کد QR برای ${text}`" />
    <p class="url" dir="ltr" :title="text">{{ text }}</p>
    <div class="acts">
      <button type="button" class="btn soft sm" @click="copy"><Icon name="copy" :size="16" />{{ note || 'کپی تصویر' }}</button>
      <button type="button" class="btn soft sm" @click="save"><Icon name="download" :size="16" />ذخیره</button>
    </div>
  </div>
</template>

<style scoped>
.qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 14px;
}
canvas {
  width: 184px;
  height: 184px;
  border-radius: var(--r-md);
  image-rendering: pixelated;
}
.url {
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  color: var(--text-3);
  font-size: var(--fs-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.acts {
  display: flex;
  gap: 8px;
}
</style>
