import { ext } from './browser';

/** Fonts bundled under public/fonts and offered for Persian text. */
export const FONTS = {
  Vazirmatn: { file: 'fonts/vazir/variable/Vazirmatn[wght].woff2', weight: '100 900' },
  Estedad: { file: 'fonts/estedad/variable/Estedad[KSHD,wght].woff2', weight: '100 900' },
  Sahel: { file: 'fonts/sahel/variable/Sahel-VF.woff2', weight: '100 900' },
  Shabnam: { file: 'fonts/shabnam/Shabnam.woff2', weight: 'normal' },
  Samim: { file: 'fonts/samim/Samim.woff2', weight: 'normal' },
  Gandom: { file: 'fonts/gandom/Gandom.woff2', weight: 'normal' },
} as const;

export type FontName = keyof typeof FONTS;

export interface RtlSettings {
  enabled: boolean;
  /** Per known site key (see modules/rtl/sites.ts); missing means on. */
  sites: Record<string, boolean>;
  /** Extra match patterns the user turned WebPod on for, e.g. "https://example.com/*". */
  customSites: string[];
  font: FontName;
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
  /** Rewrite copied selections into clean, direction-aware HTML. */
  cleanCopy: boolean;
}

export const RTL_DEFAULTS: Readonly<RtlSettings> = Object.freeze({
  enabled: true,
  sites: {},
  customSites: [],
  font: 'Vazirmatn',
  fontEnabled: true,
  readabilityEnabled: true,
  fontSize: 15,
  lineHeight: 1.9,
  fontWeight: 400,
  letterSpacing: 0,
  justify: false,
  measure: 0,
  digits: 'off',
  inputDir: true,
  cleanCopy: true,
});

const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Coerce anything read from storage into valid settings. */
export function normalizeRtl(raw: unknown): RtlSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof RtlSettings, unknown>>;
  const d = RTL_DEFAULTS;
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const sites: Record<string, boolean> = {};
  if (r.sites && typeof r.sites === 'object') {
    for (const [k, v] of Object.entries(r.sites)) if (typeof v === 'boolean') sites[k] = v;
  }
  const measure = clamp(r.measure, 0, 120, 0);
  return {
    enabled: bool(r.enabled, d.enabled),
    sites,
    customSites: Array.isArray(r.customSites)
      ? [...new Set(r.customSites.filter((s): s is string => typeof s === 'string'))]
      : [],
    font: typeof r.font === 'string' && r.font in FONTS ? (r.font as FontName) : d.font,
    fontEnabled: bool(r.fontEnabled, d.fontEnabled),
    readabilityEnabled: bool(r.readabilityEnabled, d.readabilityEnabled),
    fontSize: clamp(r.fontSize, 12, 24, d.fontSize),
    lineHeight: clamp(r.lineHeight, 1.2, 2.6, d.lineHeight),
    fontWeight: clamp(r.fontWeight, 300, 800, d.fontWeight),
    letterSpacing: clamp(r.letterSpacing, 0, 2, d.letterSpacing),
    justify: bool(r.justify, d.justify),
    measure: measure && measure < 40 ? 40 : measure,
    digits: r.digits === 'fa' || r.digits === 'ar' ? r.digits : 'off',
    inputDir: bool(r.inputDir, d.inputDir),
    cleanCopy: bool(r.cleanCopy, d.cleanCopy),
  };
}

/** Storage layout: one key per module, so a change wakes only that module's listeners. */
const KEY = 'rtl';

export async function loadRtl(): Promise<RtlSettings> {
  try {
    const stored = await ext.storage.local.get(KEY);
    return normalizeRtl(stored[KEY]);
  } catch {
    return normalizeRtl(null);
  }
}

export async function saveRtl(patch: Partial<RtlSettings>): Promise<RtlSettings> {
  const next = normalizeRtl({ ...(await loadRtl()), ...patch });
  await ext.storage.local.set({ [KEY]: next });
  return next;
}

export function onRtlChange(listener: (settings: RtlSettings) => void): void {
  ext.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[KEY]) listener(normalizeRtl(changes[KEY].newValue));
  });
}
