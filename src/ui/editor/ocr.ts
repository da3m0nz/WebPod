/**
 * Offline text recognition for screenshots, Persian and English together,
 * with tesseract.js (Apache-2.0). The engine ships in the package (`/ocr/`);
 * the language data (Tesseract's "fast" models, about 1.3 MB for Persian and
 * 4 MB for English) is downloaded from the tesseract-ocr project on GitHub the
 * first time and kept in the browser's storage, so later reads need no network.
 * The image itself never leaves the browser.
 */

import type { Worker } from 'tesseract.js';

export const LANG_URL = 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main';

export interface OcrProgress {
  /** 0–1 */
  progress: number;
  label: string;
}

const workers = new Map<string, Promise<Worker>>();
let listener: ((p: OcrProgress) => void) | null = null;

const STATUS: Record<string, string> = {
  'loading tesseract core': 'آماده کردن موتور',
  'initializing tesseract': 'آماده کردن موتور',
  'loading language traineddata': 'دریافت داده‌ی زبان (فقط بار اول)',
  'loading language traineddata (from cache)': 'خواندن داده‌ی زبان',
  'initializing api': 'آماده کردن موتور',
  'recognizing text': 'خواندن متن',
};

function getWorker(langs: string[]): Promise<Worker> {
  const key = langs.join('+');
  let w = workers.get(key);
  if (!w) {
    w = (async () => {
      const { createWorker, OEM } = await import('tesseract.js');
      return createWorker(langs, OEM.LSTM_ONLY, {
        workerPath: '/ocr/worker.min.js',
        corePath: '/ocr/tesseract-core-simd-lstm.js',
        langPath: LANG_URL,
        gzip: false,
        // Extension pages may not start workers from blob: URLs.
        workerBlobURL: false,
        logger: (m) => listener?.({ progress: m.progress ?? 0, label: STATUS[m.status] ?? 'در حال کار' }),
        errorHandler: () => {},
      });
    })().catch((err: unknown) => {
      workers.delete(key);
      throw err;
    });
    workers.set(key, w);
  }
  return w;
}

const PERSIAN = /[\u0600-\u06ff]/;
const LATIN = /[A-Za-z]/;
const PERSIAN_LETTER = /[\u0621-\u063a\u0641-\u064a\u067e\u0686\u0698\u06a9\u06af\u06cc]/;

const isLatin = (t: string) => LATIN.test(t) && !PERSIAN.test(t);

function box({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }, image: HTMLCanvasElement) {
  const pad = Math.round((y1 - y0) * 0.3);
  const left = Math.max(0, x0 - pad);
  const top = Math.max(0, y0 - pad);
  return { left, top, width: Math.min(image.width, x1 + pad) - left, height: Math.min(image.height, y1 + pad) - top };
}

async function readWord(langs: string[], image: HTMLCanvasElement, rectangle: { left: number; top: number; width: number; height: number }) {
  const w = await getWorker(langs);
  await w.setParameters({ tessedit_pageseg_mode: '8' as never });
  const { data } = await w.recognize(image, { rectangle });
  const text = data.text.replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
  return text ? { text, confidence: data.confidence } : null;
}

async function persianLine(lineBox: { left: number; top: number; width: number; height: number } | null, words: { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }[], image: HTMLCanvasElement): Promise<string> {
  const read: { text: string; x0: number; x: number; sure: boolean }[] = [];
  for (const w of words) {
    let text = w.text.replace(/[\u200e\u200f]/g, '');
    const latin = isLatin(text);
    let best = w.confidence;
    if (w.confidence < (latin ? 85 : 70)) {
      // Persian alone: kept when it reads letters and is surer.
      const fa = await readWord(['fas'], image, box(w.bbox, image));
      if (fa && PERSIAN_LETTER.test(fa.text) && fa.confidence > best) [text, best] = [fa.text, fa.confidence];
    }
    read.push({ text, x0: w.bbox.x0, x: w.bbox.x1, sure: best >= 70 || (isLatin(text) && best >= 85) });
  }
  // A Latin word the Persian model mangled (WebPod → ۵): read the line in
  // English alone and put in its very sure Latin words over unsure readings.
  if (lineBox && read.some((r) => !r.sure)) {
    const en = await getWorker(['eng']);
    await en.setParameters({ tessedit_pageseg_mode: '7' as never });
    const { data } = await en.recognize(image, { rectangle: lineBox }, { text: true, blocks: true });
    const enWords = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)));
    for (const e of enWords) {
      const t = e.text.replace(/[\u200e\u200f]/g, '');
      if (e.confidence < 88 || !/^[A-Za-z][A-Za-z0-9.'-]{2,}$/.test(t)) continue;
      const hit = read.filter((r) => r.x > e.bbox.x0 && r.x0 < e.bbox.x1);
      if (hit.length && hit.every((r) => !r.sure)) {
        for (const r of hit) read.splice(read.indexOf(r), 1);
        read.push({ text: t, x0: e.bbox.x0, x: e.bbox.x1, sure: true });
      }
    }
  }
  // Right to left; a run of Latin words reads left to right inside it.
  read.sort((a, b) => b.x - a.x);
  const parts: string[] = [];
  let run: string[] = [];
  for (const r of read) {
    if (isLatin(r.text) || (run.length && /^[\d.,:%+-]+$/.test(r.text))) run.unshift(r.text);
    else {
      if (run.length) parts.push(run.join(' '));
      run = [];
      parts.push(r.text);
    }
  }
  if (run.length) parts.push(run.join(' '));
  return parts.join(' ');
}

/** Tesseract puts spaces between Persian letters it reads as separate words; join the obvious ones. */
export function tidy(text: string): string {
  return text
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ ([.,،؛:!?؟)])/g, '$1')
    .trim();
}

export async function readImage(canvas: HTMLCanvasElement, onProgress?: (p: OcrProgress) => void): Promise<string> {
  listener = onProgress ?? null;
  try {
    const both = await getWorker(['fas', 'eng']);
    // Small text reads better a little larger.
    let image: HTMLCanvasElement = canvas;
    const scale = Math.max(canvas.width, canvas.height) < 1200 ? 2 : 1;
    if (scale > 1) {
      image = document.createElement('canvas');
      image.width = canvas.width * scale;
      image.height = canvas.height * scale;
      const ctx = image.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, 0, 0, image.width, image.height);
    }
    // Both languages at once: Tesseract sometimes takes a Persian word for a
    // Latin one («دنیا» → «Los»). In a Persian line, each unsure Latin word is
    // read again with Persian alone, and the line is put back together right
    // to left, with runs of Latin words kept left to right.
    const { data } = await both.recognize(image, {}, { text: true, blocks: true });
    const out: string[] = [];
    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs) {
        for (const line of para.lines) out.push(PERSIAN.test(line.text) ? await persianLine(box(line.bbox, image), line.words, image) : line.text.trim());
        out.push('');
      }
    }
    return tidy(out.length ? out.join('\n') : data.text);
  } finally {
    listener = null;
  }
}
