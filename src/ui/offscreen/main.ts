import { ext } from '@/shared/browser';

/**
 * Offscreen page for the browser's built-in translator (Chrome's Translator
 * and LanguageDetector APIs, which need a document). Text never leaves the
 * device. Models the browser has not downloaded yet must first be prepared
 * from the settings page, because a download needs a click.
 */

interface TranslatorLike {
  translate(text: string): Promise<string>;
}
interface TranslatorApi {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<TranslatorLike>;
}
interface DetectorApi {
  availability(): Promise<string>;
  create(): Promise<{ detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]> }>;
}
const g = globalThis as { Translator?: TranslatorApi; LanguageDetector?: DetectorApi };

const base = (code: string) => code.split('-')[0]!.toLowerCase();
const translators = new Map<string, Promise<TranslatorLike>>();
let detector: ReturnType<DetectorApi['create']> | null = null;

async function detect(text: string): Promise<string> {
  if (!g.LanguageDetector || (await g.LanguageDetector.availability()) !== 'available') {
    return /[؀-ۿ]/.test(text) ? 'fa' : 'en';
  }
  detector ??= g.LanguageDetector.create();
  const [best] = await (await detector).detect(text);
  return best && best.detectedLanguage !== 'und' ? base(best.detectedLanguage) : 'en';
}

async function translator(source: string, target: string): Promise<TranslatorLike> {
  if (!g.Translator) throw new Error('این مرورگر ترجمه‌ی داخلی ندارد (کروم ۱۳۸ به بعد).');
  const key = `${source}>${target}`;
  if (!translators.has(key)) {
    const state = await g.Translator.availability({ sourceLanguage: source, targetLanguage: target });
    if (state === 'unavailable') throw new Error('ترجمه‌ی داخلی مرورگر این دو زبان را ندارد.');
    if (state !== 'available') throw new Error('مدل ترجمه هنوز دانلود نشده؛ در تنظیمات ترجمه «آماده کردن» را بزنید.');
    translators.set(key, g.Translator.create({ sourceLanguage: source, targetLanguage: target }));
  }
  return translators.get(key)!;
}

/** Strings with markup (page translation): translate the text between the tags only. */
async function translateHtml(t: TranslatorLike, html: string): Promise<string> {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n as Text).data.trim()) nodes.push(n as Text);
  for (const n of nodes) n.data = await t.translate(n.data);
  return doc.body.innerHTML;
}

ext.runtime.onMessage.addListener((msg: { type?: string; texts: string[]; source: string; target: string; html: boolean }, _s, reply) => {
  if (msg?.type !== 'offscreen:translate') return false;
  (async () => {
    const source = msg.source === 'auto' ? await detect(msg.texts.join(' ').slice(0, 1000)) : base(msg.source);
    const target = base(msg.target);
    if (source === target) return { ok: true, texts: msg.texts, detected: source };
    const t = await translator(source, target);
    const texts = [];
    for (const text of msg.texts) texts.push(msg.html ? await translateHtml(t, text) : await t.translate(text));
    return { ok: true, texts, detected: source };
  })().then(reply, (err: unknown) => reply({ ok: false, error: err instanceof Error ? err.message : String(err) }));
  return true;
});
