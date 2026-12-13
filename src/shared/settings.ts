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
  /** Give text fields dir="auto" so typing Persian lays out correctly. */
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
  /** true: only Persian/Arabic letters change; Latin text keeps the site's look as far as possible. */
  persianOnly: boolean;
  /** Also restyle text fields. */
  inputs: boolean;
  /** Hostnames where the font is not applied. */
  excluded: string[];
}

export const fontStore = defineStore<FontSettings>('fonts', (r) => ({
  enabled: bool(r.enabled, true),
  font: fontChoice(r.font),
  persianOnly: bool(r.persianOnly, false),
  inputs: bool(r.inputs, true),
  excluded: strings(r.excluded),
}));

// ── Translation ─────────────────────────────────────────────────────────────

export const PROVIDERS = ['google', 'microsoft', 'gemini', 'openai'] as const;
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
}

export const captureStore = defineStore<CaptureSettings>('capture', (r) => ({
  format: str(r.format, ['png', 'jpeg'] as const, 'png'),
  quality: num(r.quality, 0.5, 1, 0.92),
  openEditor: bool(r.openEditor, true),
}));

// ── Appearance of the extension's own pages ─────────────────────────────────

export const THEMES = ['system', 'light', 'dark'] as const;
export const ACCENTS = ['orange', 'green', 'blue', 'violet', 'rose'] as const;
export type Accent = (typeof ACCENTS)[number];

export interface UiSettings {
  theme: (typeof THEMES)[number];
  accent: Accent;
}

export const uiStore = defineStore<UiSettings>('ui', (r) => ({
  theme: str(r.theme, THEMES, 'system'),
  accent: str(r.accent, ACCENTS, 'orange'),
}));

// ── Persian text fixer ──────────────────────────────────────────────────────

export interface FixerSettings {
  enabled: boolean;
  /** Turn Arabic ي and ك into Persian ی and ک while typing. */
  arabicLetters: boolean;
  /** Write «می» and «نمی» with a half-space while typing. */
  autoZwnj: boolean;
}

export const fixerStore = defineStore<FixerSettings>('fixer', (r) => ({
  enabled: bool(r.enabled, true),
  arabicLetters: bool(r.arabicLetters, true),
  autoZwnj: bool(r.autoZwnj, false),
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
