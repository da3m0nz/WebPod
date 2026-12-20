import type { CustomFontId } from './custom-fonts';

/**
 * Bundled Persian fonts (public/fonts: FontARA's set and Dastkhat, all OFL-1.1).
 * `weight` is a CSS weight or a variable range.
 */
export interface FontFile {
  file: string;
  weight: string;
}

export interface FontDef {
  label: string;
  files: readonly FontFile[];
}

const v = (file: string): FontFile[] => [{ file, weight: '100 900' }];

export const FONTS = {
  Vazirmatn: { label: 'وزیرمتن', files: v('vazir/variable/Vazirmatn[wght].woff2') },
  Dastkhat: { label: 'دستخط', files: v('dastkhat/Dastkhat-Variable.woff2') },
  DastkhatRound: { label: 'دستخط گرد', files: v('dastkhat/DastkhatRound-Variable.woff2') },
  Estedad: { label: 'استعداد', files: v('estedad/variable/Estedad[KSHD,wght].woff2') },
  Mikhak: { label: 'میخک', files: v('mikhak/variable/Mikhak[DSTY,KSHD,wght].woff2') },
  Sahel: { label: 'ساحل', files: v('sahel/variable/Sahel-VF.woff2') },
  Arad: { label: 'آراد', files: v('arad/Arad-VF.woff2') },
  Shabnam: {
    label: 'شبنم',
    files: [
      { file: 'shabnam/Shabnam-Thin.woff2', weight: '100' },
      { file: 'shabnam/Shabnam-Light.woff2', weight: '300' },
      { file: 'shabnam/Shabnam.woff2', weight: '400' },
      { file: 'shabnam/Shabnam-Medium.woff2', weight: '500' },
      { file: 'shabnam/Shabnam-Bold.woff2', weight: '700' },
    ],
  },
  Samim: {
    label: 'صمیم',
    files: [
      { file: 'samim/Samim.woff2', weight: '400' },
      { file: 'samim/Samim-Medium.woff2', weight: '500' },
      { file: 'samim/Samim-Bold.woff2', weight: '700' },
    ],
  },
  Parastoo: {
    label: 'پرستو',
    files: [
      { file: 'parastoo/Parastoo.woff2', weight: '400' },
      { file: 'parastoo/Parastoo-Bold.woff2', weight: '700' },
    ],
  },
  Gandom: { label: 'گندم', files: [{ file: 'gandom/Gandom.woff2', weight: '400' }] },
  Tanha: { label: 'تنها', files: [{ file: 'tanha/Tanha.woff2', weight: '400' }] },
  Nahid: { label: 'ناهید', files: [{ file: 'nahid/Nahid.woff2', weight: '400' }] },
  Behdad: { label: 'بهداد', files: [{ file: 'behdad/Behdad-Regular.woff2', weight: '400' }] },
  Nika: { label: 'نیکا', files: [{ file: 'nika/Nika-Regular.woff2', weight: '400' }] },
  GanjNamehSans: { label: 'گنج‌نامه', files: [{ file: 'ganjname/GanjNamehSans-Regular.woff2', weight: '400' }] },
  Shahab: { label: 'شهاب', files: [{ file: 'shahab/Shahab-Regular.woff2', weight: '400' }] },
} as const satisfies Record<string, FontDef>;

export type FontName = keyof typeof FONTS;
/** A bundled font or an uploaded one (`custom:<id>`, see custom-fonts.ts). */
export type FontChoice = FontName | CustomFontId;
export const FONT_NAMES = Object.keys(FONTS) as FontName[];

/** Arabic-script ranges plus ZWNJ/ZWJ and bidi marks, for "Persian letters only". */
export const PERSIAN_RANGE = 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+200C-200F, U+FB50-FDFF, U+FE70-FEFF';

/**
 * The site's own font list, read from <body>, without WebPod's families. With
 * "Persian letters only" it follows WebPod's family, so Latin letters keep the
 * site's look. Elements with a font of their own still get the body's one.
 */
export function siteFontStack(): string {
  const body = document.body;
  if (!body) return '';
  const list = getComputedStyle(body).fontFamily.split(',').map((f) => f.trim()).filter((f) => f && !/^["']?WebPod /.test(f));
  return [...new Set(list)].join(', ');
}

/** Icon fonts keep their own font. The list follows FontARA's icon exclusions (MIT). */
export const ICONS = [
  '[aria-hidden="true"]', '[class*="fa-"]', '.fa', '.fab', '.fad', '.fal', '.far', '.fas', '.fass', '.fasr', '.fat',
  '.icofont', '[class*="icon"]', '[class*="Icon"]', '[class*="symbol"]', '[class*="Symbol"]', '.glyphicon',
  '[class*="material-symbol"]', '[class*="material-icon"]', 'mu', '[class*="mu-"]', '.typcn', '[class*="vjs-"]',
  '.dashicons', '.codicon', '[data-icon]', 'i:empty',
].join(',');

/** Code, math and preformatted text keep their own fonts (descendants too). */
export const KEEP_TREE =
  'pre, code, kbd, samp, tt, var, svg, math, .katex, .MathJax, mjx-container, .monaco-editor, .CodeMirror, .cm-editor, .ace_editor';
