import { isCustomFont } from './custom-fonts';
import { FONT_NAMES, type FontChoice } from './fonts';
import { bool, defineStore, num, str, strings, text } from './store';

// ── RTL fix for AI chats ────────────────────────────────────────────────────

export interface RtlSettings {
  enabled: boolean;
  /** Per known site key (modules/rtl/sites.json); missing means on. */
  sites: Record<string, boolean>;
  /** Extra match patterns the user turned the fix on for, e.g. "https://example.com/*". */
  customSites: string[];
  /** Fix Persian text on every site, not only the listed ones (needs access to all sites). */
  everywhere: boolean;
  /** With `everywhere`: sites (match patterns) the user turned off. */
  offSites: string[];
  font: FontChoice;
  fontEnabled: boolean;
  readabilityEnabled: boolean;
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
  letterSpacing: number;
  justify: boolean;
  /** Reading column width in `ch`; 0 means unlimited. */
  measure: number;
  digits: 'off' | 'fa' | 'ar';
  /** Text fields: dir="auto", and each line of a box takes its own direction. */
  inputDir: boolean;
  /** Rewrite copied Persian text (selection and the sites' copy buttons) into direction-aware HTML. */
  cleanCopy: boolean;
}

const fontChoice = (v: unknown): FontChoice => (isCustomFont(v) ? v : str(v, FONT_NAMES, 'Vazirmatn'));

export const rtlStore = defineStore<RtlSettings>('rtl', (r) => {
  const sites: Record<string, boolean> = {};
  if (r.sites && typeof r.sites === 'object') {
    for (const [k, v] of Object.entries(r.sites)) if (typeof v === 'boolean') sites[k] = v;
  }
  const measure = num(r.measure, 0, 120, 0);
  return {
    enabled: bool(r.enabled, true),
    sites,
    customSites: strings(r.customSites),
    everywhere: bool(r.everywhere, false),
    offSites: strings(r.offSites),
    font: fontChoice(r.font),
    fontEnabled: bool(r.fontEnabled, true),
    readabilityEnabled: bool(r.readabilityEnabled, true),
    fontSize: num(r.fontSize, 12, 24, 15),
    lineHeight: num(r.lineHeight, 1.2, 2.6, 1.9),
    fontWeight: num(r.fontWeight, 300, 800, 400),
    letterSpacing: num(r.letterSpacing, 0, 2, 0),
    justify: bool(r.justify, false),
    measure: measure && measure < 40 ? 40 : measure,
    digits: str(r.digits, ['off', 'fa', 'ar'] as const, 'off'),
    inputDir: bool(r.inputDir, true),
    cleanCopy: bool(r.cleanCopy, true),
  };
});

// ── Persian font on every site ──────────────────────────────────────────────

export interface FontSettings {
  enabled: boolean;
  font: FontChoice;
  /** true: only Persian/Arabic letters change, here and in right-to-left text; Latin text keeps the site's font. */
  persianOnly: boolean;
  /** Also restyle text fields. */
  inputs: boolean;
  /** Hostnames where the font is not applied. */
  excluded: string[];
  /** Glyph size of the font in percent (CSS size-adjust); layout stays the site's. */
  size: number;
  /** Per-hostname font and size that replace the ones above on that site. */
  sites: Record<string, SiteFont>;
}

export interface SiteFont {
  font: FontChoice;
  size: number;
}

const fontSize = (v: unknown) => num(v, 80, 150, 100);

export const fontStore = defineStore<FontSettings>('fonts', (r) => {
  const sites: Record<string, SiteFont> = {};
  if (r.sites && typeof r.sites === 'object') {
    for (const [host, v] of Object.entries(r.sites).slice(0, 300)) {
      if (v && typeof v === 'object' && host.length < 200) {
        const o = v as Record<string, unknown>;
        sites[host] = { font: fontChoice(o.font), size: fontSize(o.size) };
      }
    }
  }
  return {
    enabled: bool(r.enabled, true),
    font: fontChoice(r.font),
    persianOnly: bool(r.persianOnly, true),
    inputs: bool(r.inputs, true),
    excluded: strings(r.excluded),
    size: fontSize(r.size),
    sites,
  };
});

/** The font and size that apply on one site. */
export const fontFor = (s: FontSettings, host: string): SiteFont => s.sites[host] ?? { font: s.font, size: s.size };

// ── Translation ─────────────────────────────────────────────────────────────

export const PROVIDERS = ['google', 'microsoft', 'browser', 'deepl', 'gemini', 'openai'] as const;
export type ProviderId = (typeof PROVIDERS)[number];

export interface TranslateSettings {
  enabled: boolean;
  provider: ProviderId;
  /** Language codes; "auto" detects the source. */
  source: string;
  target: string;
  /** If the text is already in the target language, translate into this one instead. */
  fallbackTarget: string;
  /** Show the small WebPod button next to a text selection. */
  selectionIcon: boolean;
  /** Translate a selection by pressing Shift right after selecting. */
  shiftTrigger: boolean;
  /** Hostnames where selection translation is off. */
  excluded: string[];
  /** Double-click a word to see its meaning. */
  dblclick: boolean;
  /** Language that text written in a text field is translated into. */
  fieldTarget: string;
  /** Keep translations the user asked for in a local history. */
  history: boolean;
  deeplKey: string;
  geminiKey: string;
  geminiModel: string;
  openaiKey: string;
  openaiUrl: string;
  openaiModel: string;
}

export const translateStore = defineStore<TranslateSettings>('translate', (r) => ({
  enabled: bool(r.enabled, true),
  provider: str(r.provider, PROVIDERS, 'google'),
  source: text(r.source, 'auto', 12) || 'auto',
  target: text(r.target, 'fa', 12) || 'fa',
  fallbackTarget: text(r.fallbackTarget, 'en', 12) || 'en',
  selectionIcon: bool(r.selectionIcon, true),
  shiftTrigger: bool(r.shiftTrigger, true),
  excluded: strings(r.excluded),
  dblclick: bool(r.dblclick, true),
  fieldTarget: text(r.fieldTarget, 'en', 12) || 'en',
  history: bool(r.history, true),
  deeplKey: text(r.deeplKey, '', 200).trim(),
  geminiKey: text(r.geminiKey, '', 200).trim(),
  geminiModel: text(r.geminiModel, 'gemini-2.5-flash', 80).trim() || 'gemini-2.5-flash',
  openaiKey: text(r.openaiKey, '', 300).trim(),
  openaiUrl: text(r.openaiUrl, 'https://api.openai.com/v1', 300).trim() || 'https://api.openai.com/v1',
  openaiModel: text(r.openaiModel, 'gpt-4o-mini', 80).trim() || 'gpt-4o-mini',
}));

// ── Screenshot ──────────────────────────────────────────────────────────────

export interface CaptureSettings {
  format: 'png' | 'jpeg';
  /** JPEG quality, 0.5–1. */
  quality: number;
  /** Open the editor after capturing; otherwise download right away. */
  openEditor: boolean;
  /** Seconds to wait before a visible-area or full-page capture. */
  delay: number;
}

export const captureStore = defineStore<CaptureSettings>('capture', (r) => ({
  format: str(r.format, ['png', 'jpeg'] as const, 'png'),
  quality: num(r.quality, 0.5, 1, 0.92),
  openEditor: bool(r.openEditor, true),
  delay: [0, 3, 5, 10].includes(Number(r.delay)) ? Number(r.delay) : 0,
}));

// ── Appearance of the extension's own pages ─────────────────────────────────

export const THEMES = ['system', 'light', 'dark'] as const;
export const ACCENTS = ['blue', 'green', 'violet', 'rose'] as const;
export type Accent = (typeof ACCENTS)[number];

export interface UiSettings {
  theme: (typeof THEMES)[number];
  accent: Accent;
  /** Copies installed by hand (not from a store) look for a new release on GitHub once a day. */
  checkUpdates: boolean;
  /** Font of WebPod's own pages and of the boxes it shows on pages. */
  font: FontChoice;
}

export const uiStore = defineStore<UiSettings>('ui', (r) => ({
  theme: str(r.theme, THEMES, 'system'),
  accent: str(r.accent, ACCENTS, 'blue'),
  checkUpdates: bool(r.checkUpdates, true),
  font: fontChoice(r.font),
}));

// ── Persian text fixer ──────────────────────────────────────────────────────

export interface FixerSettings {
  enabled: boolean;
  /** Turn Arabic ي and ك into Persian ی and ک while typing. */
  arabicLetters: boolean;
  /** Write «می» and «نمی» with a half-space while typing. */
  autoZwnj: boolean;
  /** Persian and Arabic digits become 0–9 in number, phone and code fields. */
  latinDigits: boolean;
  /** A label under national ID, card, Sheba, mobile and postal code fields. */
  checkIds: boolean;
}

export const fixerStore = defineStore<FixerSettings>('fixer', (r) => ({
  enabled: bool(r.enabled, true),
  arabicLetters: bool(r.arabicLetters, true),
  autoZwnj: bool(r.autoZwnj, false),
  latinDigits: bool(r.latinDigits, true),
  checkIds: bool(r.checkIds, true),
}));

// ── Writing assistant ──────────────────────────────────────────────────────

export interface WriteSettings {
  enabled: boolean;
  /** Wavy lines under the issues inside text boxes. */
  underline: boolean;
  /** Also send the text to LanguageTool's public service (English and other languages). Off until the user turns it on. */
  languageTool: boolean;
  /** Words the user added: never flagged. */
  dictionary: string[];
  /** Hostnames where the assistant stays off. */
  excluded: string[];
}

export const writeStore = defineStore<WriteSettings>('write', (r) => ({
  enabled: bool(r.enabled, true),
  underline: bool(r.underline, true),
  languageTool: bool(r.languageTool, false),
  dictionary: strings(r.dictionary, 500),
  excluded: strings(r.excluded),
}));

// ── Jalali dates ────────────────────────────────────────────────────────────

export interface JalaliSettings {
  enabled: boolean;
  /** Hostnames where dates stay as they are. */
  excluded: string[];
}

export const jalaliStore = defineStore<JalaliSettings>('jalali', (r) => ({
  enabled: bool(r.enabled, true),
  excluded: strings(r.excluded),
}));

// ── Rials and tomans ────────────────────────────────────────────────────────

export interface MoneySettings {
  /** Show prices in rials as tomans on hover. */
  enabled: boolean;
}

export const moneyStore = defineStore<MoneySettings>('money', (r) => ({
  enabled: bool(r.enabled, true),
}));

// ── Prompt library ──────────────────────────────────────────────────────────

export interface Prompt {
  id: string;
  title: string;
  text: string;
}

export interface PromptSettings {
  prompts: Prompt[];
}

/** A few to start with; the user edits or removes them in settings. */
const STARTER_PROMPTS: Prompt[] = [
  { id: 'summary', title: 'خلاصه', text: 'متن زیر را به فارسی روان و در چند بند کوتاه خلاصه کن و نکته‌های اصلی را فهرست کن:\n\n' },
  { id: 'fa', title: 'ترجمه‌ی روان', text: 'متن زیر را به فارسی روان و طبیعی ترجمه کن؛ اصطلاحات فنی را به انگلیسی در پرانتز نگه دار:\n\n' },
  { id: 'formal', title: 'بازنویسی رسمی', text: 'این متن را رسمی، مؤدبانه و کوتاه بازنویسی کن، بدون تغییر معنا:\n\n' },
  { id: 'explain', title: 'ساده توضیح بده', text: 'این موضوع را ساده و با یک مثال توضیح بده، طوری که کسی بدون پیش‌زمینه بفهمد:\n\n' },
];

export const promptStore = defineStore<PromptSettings>('prompts', (r) => ({
  prompts: Array.isArray(r.prompts)
    ? r.prompts
        .filter((p): p is Prompt => !!p && typeof p === 'object' && typeof (p as Prompt).id === 'string')
        .slice(0, 200)
        .map((p) => ({ id: p.id, title: text(p.title, '', 80), text: text(p.text, '', 8000) }))
    : STARTER_PROMPTS,
}));

// ── AI usage meter ──────────────────────────────────────────────────────────

export interface UsageSettings {
  enabled: boolean;
  /** Per service id (modules/usage/parse.ts); missing means on. */
  services: Record<string, boolean>;
  notify: boolean;
  /** Warn when a window reaches this percent. */
  threshold: number;
  /** Tell when a full window resets. */
  notifyReset: boolean;
  deepseekKey: string;
  openrouterKey: string;
}

export const usageStore = defineStore<UsageSettings>('usage', (r) => {
  const services: Record<string, boolean> = {};
  if (r.services && typeof r.services === 'object') {
    for (const [k, v] of Object.entries(r.services)) if (typeof v === 'boolean') services[k] = v;
  }
  return {
    enabled: bool(r.enabled, true),
    services,
    notify: bool(r.notify, true),
    threshold: num(r.threshold, 50, 99, 80),
    notifyReset: bool(r.notifyReset, true),
    deepseekKey: text(r.deepseekKey, '', 200).trim(),
    openrouterKey: text(r.openrouterKey, '', 300).trim(),
  };
});

// ── Parts of pages the user picked for right-to-left ────────────────────────

export interface PickSettings {
  /** Hostname → CSS selectors of the parts set right to left. */
  sites: Record<string, string[]>;
}

export const pickStore = defineStore<PickSettings>('pick', (r) => {
  const sites: Record<string, string[]> = {};
  if (r.sites && typeof r.sites === 'object') {
    for (const [host, v] of Object.entries(r.sites).slice(0, 300)) {
      const list = strings(v, 50).filter((x) => x.length < 280);
      if (list.length && host.length < 200) sites[host] = list;
    }
  }
  return { sites };
});

// ── Page assistant: summary of and questions about the open page ───────────

export const ASSIST_PROVIDERS = ['gemini', 'openai'] as const;
export type AssistProvider = (typeof ASSIST_PROVIDERS)[number];
export const SUMMARY_LENGTHS = ['short', 'medium', 'long'] as const;
export type SummaryLength = (typeof SUMMARY_LENGTHS)[number];

export interface AssistSettings {
  /** Which AI service answers; the keys are the translation settings' Gemini and OpenAI keys. */
  provider: AssistProvider;
  length: SummaryLength;
}

export const assistStore = defineStore<AssistSettings>('assist', (r) => ({
  provider: str(r.provider, ASSIST_PROVIDERS, 'gemini'),
  length: str(r.length, SUMMARY_LENGTHS, 'medium'),
}));
