import { ext } from '@/shared/browser';
import type { Requests } from '@/shared/messages';
import { remember as addToHistory } from './history';
import { translateStore, type ProviderId, type TranslateSettings } from '@/shared/settings';

type Req = Requests['translate']['req'];
type Res = Requests['translate']['res'];

interface Result {
  texts: string[];
  /** Detected (or given) source language, when the provider reports it. */
  detected?: string;
}

type Provider = (texts: string[], source: string, target: string, html: boolean, s: TranslateSettings) => Promise<Result>;

const TIMEOUT_MS = 20_000;

async function http<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new Error('اتصال به سرویس ترجمه برقرار نشد. اینترنت یا فیلترشکن را بررسی کنید.');
  }
  if (res.status === 429) throw new Error('سرویس ترجمه موقتاً محدود شده است. کمی بعد دوباره امتحان کنید یا سرویس دیگری انتخاب کنید.');
  if (res.status === 401 || res.status === 403) throw new Error('کلید API نامعتبر است یا دسترسی ندارد.');
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (/API key not valid/i.test(detail)) throw new Error('کلید API نامعتبر است.');
    if (/location is not supported/i.test(detail)) throw new Error('Gemini از کشور شما در دسترس نیست. با فیلترشکن امتحان کنید.');
    throw new Error(`سرویس ترجمه خطا داد (${res.status}).`);
  }
  return (await res.json()) as T;
}

// ── Google (keyless web endpoint; batches many strings in one request) ─────

const google: Provider = async (texts, source, target, html) => {
  const params = new URLSearchParams({ client: 'gtx', sl: source, tl: target, format: html ? 'html' : 'text' });
  const body = new URLSearchParams();
  for (const t of texts) body.append('q', t);
  const data = await http<(string | [string, string?])[]>(`https://translate.googleapis.com/translate_a/t?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body,
  });
  // One item per input: "text" when the source is given, ["text", "detected-lang"] for auto.
  const items = data;
  const out = items.map((it) => (Array.isArray(it) ? it[0] : it));
  if (out.length !== texts.length) throw new Error('پاسخ سرویس ترجمه نامعتبر بود.');
  const first = items[0];
  return { texts: out, detected: Array.isArray(first) ? first[1] : source === 'auto' ? undefined : source };
};

// ── Microsoft (the keyless endpoint Edge's built-in translator uses) ───────

const MS_CODES: Record<string, string> = { 'zh-CN': 'zh-Hans', ckb: 'ku', iw: 'he' };
const ms = (code: string) => MS_CODES[code] ?? code;

const microsoft: Provider = async (texts, source, target, html) => {
  const params = new URLSearchParams({ isEnterpriseClient: 'false', to: ms(target) });
  if (source !== 'auto') params.set('from', ms(source));
  if (html) params.set('textType', 'html');
  const data = await http<{ detectedLanguage?: { language: string }; translations: { text: string }[] }[]>(
    `https://edge.microsoft.com/translate/translatetext?${params}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(texts) },
  );
  if (!Array.isArray(data) || data.length !== texts.length) throw new Error('پاسخ سرویس ترجمه نامعتبر بود.');
  return { texts: data.map((d) => d.translations.map((t) => t.text).join(' ')), detected: data[0]?.detectedLanguage?.language };
};

// ── AI providers (user's own key) ───────────────────────────────────────────

function aiPrompt(texts: string[], source: string, target: string, html: boolean): string {
  return [
    `Translate each string in the JSON array below ${source === 'auto' ? '' : `from language "${source}" `}into language "${target}".`,
    'Write natural, fluent text a native speaker would use. Keep numbers, names, code and URLs as they are.',
    html ? 'The strings contain <a i="N"> tags: keep every tag with its attribute exactly, translating only the text inside.' : '',
    'Reply with JSON only: {"source": "<ISO code of the original language>", "translations": [<one string per input, same order>]}.',
    JSON.stringify(texts),
  ].join('\n');
}

function parseAi(raw: string, count: number): Result {
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
  let parsed: { source?: string; translations?: unknown };
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('پاسخ مدل هوش مصنوعی قابل خواندن نبود.');
  }
  const t = parsed.translations;
  if (!Array.isArray(t) || t.length !== count || t.some((x) => typeof x !== 'string')) {
    throw new Error('پاسخ مدل هوش مصنوعی ناقص بود.');
  }
  return { texts: t as string[], detected: parsed.source };
}

const gemini: Provider = async (texts, source, target, html, s) => {
  if (!s.geminiKey) throw new Error('برای Gemini، کلید API را در تنظیمات ترجمه وارد کنید.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.geminiModel)}:generateContent`;
  const data = await http<{ candidates?: { content?: { parts?: { text?: string }[] } }[] }>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': s.geminiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: aiPrompt(texts, source, target, html) }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
    }),
  });
  return parseAi(data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '', texts.length);
};

const openai: Provider = async (texts, source, target, html, s) => {
  if (!s.openaiKey) throw new Error('برای سرویس OpenAI، کلید API را در تنظیمات ترجمه وارد کنید.');
  const data = await http<{ choices?: { message?: { content?: string } }[] }>(`${s.openaiUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.openaiKey}` },
    body: JSON.stringify({
      model: s.openaiModel,
      temperature: 0.2,
      messages: [
        { role: 'system', content: 'You are a professional translator. You reply with JSON only.' },
        { role: 'user', content: aiPrompt(texts, source, target, html) },
      ],
    }),
  });
  return parseAi(data.choices?.[0]?.message?.content ?? '', texts.length);
};

// ── DeepL (user's own key; free keys end in ":fx") ──────────────────────────

const DEEPL_TARGET: Record<string, string> = { en: 'EN-US', pt: 'PT-BR', 'zh-CN': 'ZH-HANS', 'zh-TW': 'ZH-HANT' };

const deepl: Provider = async (texts, source, target, html, s) => {
  if (!s.deeplKey) throw new Error('برای DeepL، کلید API را در تنظیمات ترجمه وارد کنید.');
  const host = s.deeplKey.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
  const body: Record<string, unknown> = { text: texts, target_lang: DEEPL_TARGET[target] ?? target.toUpperCase() };
  if (source !== 'auto') body.source_lang = source.split('-')[0]!.toUpperCase();
  if (html) body.tag_handling = 'html';
  let res: Response;
  try {
    res = await fetch(`https://${host}/v2/translate`, {
      method: 'POST',
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'Content-Type': 'application/json', Authorization: `DeepL-Auth-Key ${s.deeplKey}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('اتصال به DeepL برقرار نشد. اگر تازه کلید را وارد کرده‌اید، در تنظیمات «اجازه دادن» را بزنید.');
  }
  if (res.status === 400) throw new Error('DeepL این زبان را پشتیبانی نمی‌کند. سرویس دیگری انتخاب کنید.');
  if (res.status === 403) throw new Error('کلید DeepL نامعتبر است.');
  if (res.status === 456) throw new Error('سهمیه‌ی ماهانه‌ی DeepL تمام شده است.');
  if (!res.ok) throw new Error(`DeepL خطا داد (${res.status}).`);
  const data = (await res.json()) as { translations?: { text: string; detected_source_language?: string }[] };
  const t = data.translations ?? [];
  if (t.length !== texts.length) throw new Error('پاسخ DeepL نامعتبر بود.');
  return { texts: t.map((x) => x.text), detected: t[0]?.detected_source_language?.toLowerCase() };
};

// ── The browser's own on-device translator (Chrome 138+), in an offscreen page ─

const OFFSCREEN = 'ui/offscreen/index.html';

async function ensureOffscreen(): Promise<void> {
  if (!ext.offscreen) throw new Error('ترجمه‌ی داخلی فقط در کروم و مرورگرهای مشابه هست.');
  const has = await ext.offscreen.hasDocument?.();
  if (has) return;
  await ext.offscreen.createDocument({
    url: OFFSCREEN,
    reasons: [ext.offscreen.Reason.DOM_PARSER],
    justification: 'Runs the browser built-in Translator API, which needs a document.',
  }).catch((err: unknown) => {
    if (!String(err).includes('single offscreen')) throw err;
  });
}

const browserTranslator: Provider = async (texts, source, target, html) => {
  await ensureOffscreen();
  const reply = (await ext.runtime.sendMessage({ type: 'offscreen:translate', texts, source, target, html })) as
    | { ok: true; texts: string[]; detected: string }
    | { ok: false; error: string }
    | undefined;
  if (!reply) throw new Error('ترجمه‌ی داخلی مرورگر پاسخ نداد.');
  if (!reply.ok) throw new Error(reply.error);
  return { texts: reply.texts, detected: reply.detected };
};

const PROVIDERS: Record<ProviderId, Provider> = { google, microsoft, browser: browserTranslator, deepl, gemini, openai };

// ── Cache and entry point ───────────────────────────────────────────────────

const CACHE_LIMIT = 2000;
const cache = new Map<string, { text: string; detected?: string }>();

function remember(key: string, value: { text: string; detected?: string }) {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
}

async function run(provider: ProviderId, texts: string[], source: string, target: string, html: boolean, s: TranslateSettings) {
  const keys = texts.map((t) => `${provider}|${source}|${target}|${html ? 1 : 0}|${t}`);
  const missing = texts.flatMap((t, i) => (cache.has(keys[i]!) ? [] : [{ t, i }]));
  if (missing.length) {
    const result = await PROVIDERS[provider](missing.map((m) => m.t), source, target, html, s);
    missing.forEach((m, j) => remember(keys[m.i]!, { text: result.texts[j]!, detected: result.detected }));
  }
  const hits = keys.map((k) => cache.get(k)!);
  return { texts: hits.map((h) => h.text), detected: hits.find((h) => h.detected)?.detected };
}

const sameLang = (a?: string, b?: string) => !!a && !!b && a.split('-')[0]!.toLowerCase() === b.split('-')[0]!.toLowerCase();

export async function translate(req: Req): Promise<Res> {
  const s = await translateStore.load();
  const provider = req.provider ?? s.provider;
  const source = req.source ?? s.source;
  let target = req.target ?? s.target;
  const html = req.html ?? false;
  let result = await run(provider, req.texts, source, target, html, s);
  // Selected Persian with Persian as target: translate to the fallback language instead.
  if (!req.target && source === 'auto' && sameLang(result.detected, target) && !sameLang(target, s.fallbackTarget)) {
    target = s.fallbackTarget;
    result = await run(provider, req.texts, source, target, html, s);
  }
  const out = { texts: result.texts, source: result.detected ?? source, target, provider };
  if (req.remember && !html && s.history) {
    req.texts.forEach((text, i) => addToHistory({ at: Date.now(), source: out.source, target, text, result: out.texts[i] ?? '' }));
  }
  return out;
}

/** Dictionary senses for one word (Google only; quietly empty elsewhere or on failure). */
export async function dictionary(word: string, source: string, target: string): Promise<{ pos: string; terms: string[] }[]> {
  const params = new URLSearchParams({ client: 'gtx', sl: source, tl: target, dj: '1' });
  params.append('dt', 'bd');
  try {
    const data = await http<{ dict?: { pos: string; terms: string[] }[] }>(
      `https://translate.googleapis.com/translate_a/single?${params}`,
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: new URLSearchParams({ q: word }) },
    );
    return (data.dict ?? []).map((d) => ({ pos: d.pos, terms: d.terms.slice(0, 8) }));
  } catch {
    return [];
  }
}

// ── Text in an image (screenshot editor) ────────────────────────────────────

export interface ImageText {
  original: string;
  translation: string;
  source: string;
  target: string;
}

const imagePrompt = (target: string) =>
  [
    'Read all the text in this image, in reading order, keeping line breaks between separate lines or blocks.',
    `Then translate it into language "${target}". Write natural, fluent text; keep numbers, names, code and URLs as they are.`,
    'Reply with JSON only: {"source": "<ISO code of the original language>", "original": "<the text as read>", "translation": "<the translation>"}.',
    'If there is no text, reply {"source": "", "original": "", "translation": ""}.',
  ].join('\n');

function parseImage(raw: string, target: string): ImageText {
  try {
    const p = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as Partial<ImageText>;
    return { original: String(p.original ?? ''), translation: String(p.translation ?? ''), source: String(p.source ?? ''), target };
  } catch {
    throw new Error('پاسخ مدل هوش مصنوعی قابل خواندن نبود.');
  }
}

/** Read and translate the text in an image with the user's Gemini or OpenAI-compatible key. */
export async function translateImage(dataUrl: string, target?: string): Promise<ImageText> {
  const s = await translateStore.load();
  const to = target ?? s.target;
  const [, mime = 'image/png', b64 = ''] = dataUrl.match(/^data:([^;]+);base64,(.*)$/) ?? [];
  if (!b64) throw new Error('تصویر خوانده نشد.');
  const useGemini = s.provider === 'gemini' ? !!s.geminiKey : s.provider === 'openai' ? !s.openaiKey && !!s.geminiKey : !!s.geminiKey;
  if (useGemini) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.geminiModel)}:generateContent`;
    const data = await http<{ candidates?: { content?: { parts?: { text?: string }[] } }[] }>(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': s.geminiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: imagePrompt(to) }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
      }),
    });
    return parseImage(data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '', to);
  }
  if (s.openaiKey) {
    const data = await http<{ choices?: { message?: { content?: string } }[] }>(`${s.openaiUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.openaiKey}` },
      body: JSON.stringify({
        model: s.openaiModel,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'You read text in images and translate it. You reply with JSON only.' },
          { role: 'user', content: [{ type: 'text', text: imagePrompt(to) }, { type: 'image_url', image_url: { url: dataUrl } }] },
        ],
      }),
    });
    return parseImage(data.choices?.[0]?.message?.content ?? '', to);
  }
  throw new Error('برای ترجمه‌ی متن تصویر، کلید Gemini یا OpenAI را در تنظیمات ترجمه وارد کنید.');
}
