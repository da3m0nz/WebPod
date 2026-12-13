import { ext } from './browser';

/**
 * Fonts the user uploads. Each file sits in extension storage under its own key,
 * so a page loads only the one in use. Pages get it through the FontFace API from
 * bytes, which no page Content-Security-Policy can block.
 */

export const CUSTOM_PREFIX = 'custom:';
export type CustomFontId = `${typeof CUSTOM_PREFIX}${string}`;

export interface CustomFontInfo {
  id: CustomFontId;
  name: string;
  size: number;
}

const INDEX = 'customFonts';
const dataKey = (id: CustomFontId) => `customFont:${id.slice(CUSTOM_PREFIX.length)}`;
export const MAX_FONT_BYTES = 4 * 1024 * 1024;
export const FONT_ACCEPT = '.woff2,.woff,.ttf,.otf';

export const isCustomFont = (v: unknown): v is CustomFontId => typeof v === 'string' && v.startsWith(CUSTOM_PREFIX);

export async function listCustomFonts(): Promise<CustomFontInfo[]> {
  const r = await ext.storage.local.get(INDEX);
  return Array.isArray(r[INDEX]) ? (r[INDEX] as CustomFontInfo[]) : [];
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): ArrayBuffer {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes.buffer;
}

/** Checks and stores an uploaded font file. Throws a Persian message on failure. */
export async function addCustomFont(file: File): Promise<CustomFontInfo> {
  if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) throw new Error('فقط پرونده‌های woff2، woff، ttf و otf پذیرفته می‌شوند.');
  if (file.size > MAX_FONT_BYTES) throw new Error('حجم قلم باید کمتر از ۴ مگابایت باشد.');
  const buf = await file.arrayBuffer();
  try {
    await new FontFace('WebPod Check', buf).load();
  } catch {
    throw new Error('این پرونده قلم معتبری نیست.');
  }
  const id: CustomFontId = `${CUSTOM_PREFIX}${Date.now().toString(36)}`;
  const info: CustomFontInfo = { id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40), size: file.size };
  await ext.storage.local.set({ [dataKey(id)]: toBase64(buf), [INDEX]: [...(await listCustomFonts()), info] });
  return info;
}

export async function removeCustomFont(id: CustomFontId): Promise<void> {
  await ext.storage.local.remove(dataKey(id));
  await ext.storage.local.set({ [INDEX]: (await listCustomFonts()).filter((f) => f.id !== id) });
}

export async function customFontData(id: CustomFontId): Promise<ArrayBuffer | null> {
  const key = dataKey(id);
  const r = await ext.storage.local.get(key);
  return typeof r[key] === 'string' ? fromBase64(r[key]) : null;
}

/**
 * Keeps one uploaded font registered in a document under a fixed family name.
 * `use(null)` removes it.
 */
export class CustomFace {
  private face: FontFace | null = null;
  private current: string | null = null;

  constructor(
    private readonly family: string,
    private readonly fonts: FontFaceSet = document.fonts,
  ) {}

  async use(id: CustomFontId | null, unicodeRange?: string, size = 100): Promise<void> {
    const key = id ? `${id}|${unicodeRange ?? ''}|${size}` : null;
    if (key === this.current) return;
    this.current = key;
    if (this.face) this.fonts.delete(this.face);
    this.face = null;
    if (!id) return;
    const data = await customFontData(id);
    if (!data || this.current !== key) return;
    const face = new FontFace(this.family, data, {
      weight: '100 900',
      display: 'swap',
      ...(unicodeRange ? { unicodeRange } : {}),
      ...(size !== 100 ? { sizeAdjust: `${size}%` } : {}),
    } as FontFaceDescriptors);
    this.fonts.add(face);
    this.face = face;
  }
}
