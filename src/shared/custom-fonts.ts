import { ext } from './browser';

/**
 * Fonts the user adds: uploaded files, fonts downloaded from Google Fonts, and
 * fonts installed on the computer. File data sits in extension storage under
 * its own key, so a page loads only the one in use. Pages get it through the
 * FontFace API from bytes, which no page Content-Security-Policy can block.
 */

export const CUSTOM_PREFIX = 'custom:';
export type CustomFontId = `${typeof CUSTOM_PREFIX}${string}`;

export interface CustomFontInfo {
  id: CustomFontId;
  name: string;
  size: number;
  /** Where it came from; missing means an uploaded file. */
  source?: 'upload' | 'google' | 'local';
  /** For a font installed on the computer: its name, used with local(). */
  local?: string;
}

/** One face of a font: file bytes or an installed font, with its character range and weight. */
export interface FaceSource {
  src: ArrayBuffer | string;
  range?: string;
  weight?: string;
}

interface StoredPart {
  b64: string;
  range?: string;
  weight?: string;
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

const newId = (): CustomFontId => `${CUSTOM_PREFIX}${Date.now().toString(36)}`;

/** Google Fonts families that have the Persian letters. */
export const GOOGLE_FONTS = [
  'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Kufi Arabic', 'Noto Nastaliq Urdu', 'IBM Plex Sans Arabic', 'Lalezar',
  'Markazi Text', 'Amiri', 'Lateef', 'Scheherazade New', 'Harmattan', 'Readex Pro', 'Reem Kufi', 'El Messiri',
  'Jomhuria', 'Katibeh', 'Mirza', 'Aref Ruqaa', 'Gulzar',
] as const;

/** @font-face blocks of a Google Fonts stylesheet: file URL, unicode range and weight. */
export function parseFontCss(css: string): { url: string; range?: string; weight?: string }[] {
  const out: { url: string; range?: string; weight?: string }[] = [];
  for (const block of css.match(/@font-face\s*{[^}]*}/g) ?? []) {
    const url = block.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1];
    if (!url) continue;
    out.push({ url, range: block.match(/unicode-range:\s*([^;]+);/)?.[1]?.trim(), weight: block.match(/font-weight:\s*([^;]+);/)?.[1]?.trim() });
  }
  return out;
}

/** Download a family from Google Fonts (its Arabic and Latin parts) and keep it like an uploaded font. */
export async function addGoogleFont(family: string): Promise<CustomFontInfo> {
  const name = family.trim().replace(/\s+/g, ' ');
  if (!/^[A-Za-z0-9 ]{2,60}$/.test(name)) throw new Error('نام قلم را همان‌طور که در Google Fonts آمده بنویسید.');
  const api = (axis: string) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}${axis}&display=swap`;
  let res: Response;
  try {
    res = await fetch(api(':wght@100..900'));
    if (res.status === 400) res = await fetch(api(''));
  } catch {
    throw new Error('اتصال به Google Fonts برقرار نشد.');
  }
  if (!res.ok) throw new Error('این قلم در Google Fonts پیدا نشد.');
  const faces = parseFontCss(await res.text()).filter((f) => !f.range || /U\+06|U\+0000-00FF|U\+0000-00ff/.test(f.range));
  if (!faces.some((f) => f.range && /U\+06/.test(f.range))) throw new Error('این قلم حروف فارسی ندارد.');
  const parts: StoredPart[] = [];
  let size = 0;
  for (const f of faces) {
    const buf = await (await fetch(f.url)).arrayBuffer();
    size += buf.byteLength;
    if (size > MAX_FONT_BYTES) throw new Error('حجم این قلم بیشتر از ۴ مگابایت است.');
    parts.push({ b64: toBase64(buf), range: f.range, weight: f.weight });
  }
  const id = newId();
  const info: CustomFontInfo = { id, name, size, source: 'google' };
  await ext.storage.local.set({ [dataKey(id)]: parts, [INDEX]: [...(await listCustomFonts()), info] });
  return info;
}

/** Use a font installed on this computer, by name. */
export async function addLocalFont(fontName: string): Promise<CustomFontInfo> {
  const local = fontName.trim().slice(0, 80);
  if (!local) throw new Error('نام قلم را بنویسید.');
  try {
    await new FontFace('WebPod Check', `local("${local.replace(/"/g, '')}")`).load();
  } catch {
    throw new Error('قلمی با این نام روی این رایانه پیدا نشد.');
  }
  const info: CustomFontInfo = { id: newId(), name: local, size: 0, source: 'local', local };
  await ext.storage.local.set({ [INDEX]: [...(await listCustomFonts()), info] });
  return info;
}

/** Families of fonts installed on the computer (Chrome asks the user first). Empty where the browser can't list them. */
export async function installedFonts(): Promise<string[]> {
  const query = (globalThis as { queryLocalFonts?: () => Promise<{ family: string }[]> }).queryLocalFonts;
  if (!query) return [];
  try {
    return [...new Set((await query()).map((f) => f.family))].sort();
  } catch {
    return [];
  }
}

export async function removeCustomFont(id: CustomFontId): Promise<void> {
  await ext.storage.local.remove(dataKey(id));
  await ext.storage.local.set({ [INDEX]: (await listCustomFonts()).filter((f) => f.id !== id) });
}

/** The faces of an added font, ready for new FontFace(). */
export async function customFontFaces(id: CustomFontId): Promise<FaceSource[]> {
  const info = (await listCustomFonts()).find((f) => f.id === id);
  if (info?.local) return [{ src: `local("${info.local.replace(/"/g, '')}")` }];
  const key = dataKey(id);
  const value = (await ext.storage.local.get(key))[key] as string | StoredPart[] | undefined;
  if (typeof value === 'string') return [{ src: fromBase64(value) }];
  if (Array.isArray(value)) return value.map((p) => ({ src: fromBase64(p.b64), range: p.range, weight: p.weight }));
  return [];
}

/** Narrow a font's faces to Persian letters: keep the parts that hold them. */
const narrow = (faces: FaceSource[], range: string): FaceSource[] =>
  faces.some((f) => f.range) ? faces.filter((f) => f.range && /U\+06/i.test(f.range)) : faces.map((f) => ({ ...f, range }));

/**
 * Keeps one uploaded font registered in a document under a fixed family name.
 * `use(null)` removes it.
 */
export class CustomFace {
  private faces: FontFace[] = [];
  private current: string | null = null;

  constructor(
    private readonly family: string,
    private readonly fonts: FontFaceSet = document.fonts,
  ) {}

  async use(id: CustomFontId | null, unicodeRange?: string, size = 100): Promise<void> {
    const key = id ? `${id}|${unicodeRange ?? ''}|${size}` : null;
    if (key === this.current) return;
    this.current = key;
    for (const f of this.faces) this.fonts.delete(f);
    this.faces = [];
    if (!id) return;
    let sources = await customFontFaces(id);
    if (!sources.length || this.current !== key) return;
    if (unicodeRange) sources = narrow(sources, unicodeRange);
    for (const s of sources) {
      const face = new FontFace(this.family, s.src, {
        weight: s.weight ?? (typeof s.src === 'string' ? 'normal' : '100 900'),
        display: 'swap',
        ...(s.range ? { unicodeRange: s.range } : {}),
        ...(size !== 100 ? { sizeAdjust: `${size}%` } : {}),
      } as FontFaceDescriptors);
      this.fonts.add(face);
      this.faces.push(face);
    }
  }
}
