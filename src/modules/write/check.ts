/**
 * Writing assistant, the local part: Persian writing rules found as issues
 * with positions and suggested fixes, plus word and character counts. Pure
 * functions; nothing leaves the browser. The rule set follows the Academy of
 * Persian Language's writing guide and the cleanup rules of PersianToolbox's
 * writing studio (Apache-2.0, see NOTICE.md), written anew for positions.
 */

export type IssueKind = 'spelling' | 'grammar' | 'style' | 'punctuation';

export interface Issue {
  start: number;
  end: number;
  kind: IssueKind;
  /** Rule id; LanguageTool ids start with `lt:`. */
  rule: string;
  title: string;
  note?: string;
  /** Replacements for text.slice(start, end), best first. Empty: nothing to offer. */
  fixes: string[];
}

export const ZWNJ = '‌';
const FA = 'آ-یپچژکگ';
const LETTER = `[${FA}]`;
const NOT_LETTER = `(?:^|(?<=[^${FA}${ZWNJ}]))`;
const WORD_END = `(?=$|[^${FA}${ZWNJ}])`;

const SUFFIXES = ['هایشان', 'هایتان', 'هایمان', 'هایش', 'هایت', 'هایم', 'هایی', 'های', 'ها', 'ترین', 'تر'];
/** Short words that are almost never repeated on purpose (unlike «آرام آرام» or «کم کم»). */
const FUNCTION_WORDS = new Set(['و', 'که', 'از', 'به', 'در', 'با', 'را', 'این', 'آن', 'تا', 'هم', 'برای', 'یا', 'اما', 'است', 'بر', 'هر']);

const toPersianDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d.charCodeAt(0) - 0x660]!);
const fixArabic = (s: string) => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک');

interface Rule {
  id: string;
  kind: IssueKind;
  title: string;
  note?: string;
  re: RegExp;
  /** The fix for one match, or null to skip it. Index 1 may mark the part to replace (see `part`). */
  fix: (m: RegExpExecArray) => string | null;
}

const RULES: Rule[] = [
  {
    id: 'arabic-letter', kind: 'spelling', title: 'حرف عربی', note: '«ي» و «ك» عربی جست‌وجو را خراب می‌کنند؛ «ی» و «ک» فارسی بنویسید.',
    re: /[يىك]+/g, fix: (m) => fixArabic(m[0]),
  },
  {
    id: 'arabic-digit', kind: 'spelling', title: 'رقم عربی', note: 'در متن فارسی، رقم فارسی بنویسید.',
    re: /[٠-٩]+/g, fix: (m) => toPersianDigits(m[0]),
  },
  {
    id: 'mi-space', kind: 'spelling', title: 'نیم‌فاصله', note: '«می» و «نمی» با نیم‌فاصله به فعل می‌چسبند.',
    re: new RegExp(`${NOT_LETTER}ن?می +(?=${LETTER})`, 'g'), fix: (m) => m[0].trimEnd() + ZWNJ,
  },
  {
    id: 'suffix-space', kind: 'spelling', title: 'نیم‌فاصله', note: '«ها»، «تر» و «ترین» با نیم‌فاصله به واژه می‌چسبند.',
    re: new RegExp(`(?<=${LETTER}) +(?:${SUFFIXES.join('|')})${WORD_END}`, 'g'), fix: (m) => ZWNJ + m[0].trimStart(),
  },
  {
    id: 'latin-comma', kind: 'punctuation', title: 'ویرگول فارسی', note: 'در متن فارسی «،» بنویسید.',
    re: new RegExp(`(?<=${LETTER}) *, *(?=${LETTER})`, 'g'), fix: () => '، ',
  },
  {
    id: 'latin-semicolon', kind: 'punctuation', title: 'نقطه‌ویرگول فارسی', note: 'در متن فارسی «؛» بنویسید.',
    re: new RegExp(`(?<=${LETTER}) *; *(?=${LETTER})`, 'g'), fix: () => '؛ ',
  },
  {
    id: 'latin-question', kind: 'punctuation', title: 'علامت پرسش فارسی', note: 'در متن فارسی «؟» بنویسید.',
    re: new RegExp(`(?<=${LETTER}) *\\?`, 'g'), fix: () => '؟',
  },
  {
    id: 'space-before-mark', kind: 'punctuation', title: 'فاصله پیش از نشانه', note: 'پیش از نشانه‌های نگارشی فاصله نمی‌آید.',
    re: new RegExp(`(?<=${LETTER})[ \\t]+(?=[،؛:.!؟](?!\\.))`, 'g'), fix: () => '',
  },
  {
    id: 'space-after-mark', kind: 'punctuation', title: 'فاصله پس از نشانه', note: 'پس از نشانه‌های نگارشی یک فاصله می‌آید.',
    // A dot between single letters is an abbreviation («ق.م»), so it needs two letters on each side.
    re: new RegExp(`(?<=${LETTER})[،؛؟!](?=${LETTER})|(?<=${LETTER}{2})\\.(?=${LETTER}{2})`, 'g'), fix: (m) => m[0] + ' ',
  },
  {
    id: 'double-space', kind: 'style', title: 'فاصله‌ی اضافه',
    re: /(?<=\S) {2,}(?=\S)/g, fix: () => ' ',
  },
  {
    id: 'zwnj-extra', kind: 'spelling', title: 'نیم‌فاصله‌ی اضافه',
    re: new RegExp(`${ZWNJ}{2,}| ${ZWNJ}+|${ZWNJ}+ `, 'g'), fix: (m) => (m[0].includes(' ') ? ' ' : ZWNJ),
  },
  {
    id: 'keshide', kind: 'style', title: 'کشیده', note: 'کشیده (ـ) جست‌وجو را خراب می‌کند.',
    re: new RegExp(`(?<=${LETTER})ـ+(?=${LETTER}|$|\\s)`, 'g'), fix: () => '',
  },
  {
    id: 'repeated-mark', kind: 'style', title: 'نشانه‌ی تکراری', note: 'یک نشانه کافی است.',
    re: /([!؟?،,])\1+|(?<!\.)\.\.(?!\.)/g, fix: (m) => m[0][0]!,
  },
  {
    id: 'persian-quotes', kind: 'punctuation', title: 'گیومه‌ی فارسی', note: 'برای نقل قول فارسی «» بنویسید.',
    re: new RegExp(`"([^"\\n]*${LETTER}[^"\\n]*)"`, 'g'), fix: (m) => `«${m[1]!.trim()}»`,
  },
];

const WORD = /[\p{L}\p{M}‌]+/gu;

/** Words repeated by mistake: «از از»; Latin words too («the the»). */
function repeated(text: string): Issue[] {
  const out: Issue[] = [];
  let prev: { word: string; end: number } | null = null;
  for (const m of text.matchAll(WORD)) {
    const word = m[0];
    const start = m.index!;
    const between = prev ? text.slice(prev.end, start) : '';
    if (prev && /^[ \t]+$/.test(between) && word.toLowerCase() === prev.word.toLowerCase()) {
      const latin = /^[a-z]+$/i.test(word);
      if ((latin && !/^(ha|bye|no|yes|very|so)$/i.test(word)) || FUNCTION_WORDS.has(word)) {
        out.push({ start: prev.end, end: start + word.length, kind: 'grammar', rule: 'repeated-word', title: 'واژه‌ی تکراری', note: `«${word}» دو بار آمده است.`, fixes: [''] });
      }
    }
    prev = { word, end: start + word.length };
  }
  return out;
}

/** Spans to leave alone: links, e-mail addresses and inline code. */
function protectedSpans(text: string): [number, number][] {
  const spans: [number, number][] = [];
  for (const m of text.matchAll(/https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.]+|`[^`\n]*`/g)) spans.push([m.index!, m.index! + m[0].length]);
  return spans;
}

/** Local issues, sorted by position, without overlaps. Words in `dictionary` are never flagged. */
export function findIssues(text: string, dictionary: readonly string[] = []): Issue[] {
  const found: Issue[] = [];
  for (const rule of RULES) {
    for (const m of text.matchAll(rule.re)) {
      const fix = rule.fix(m);
      if (fix === null || fix === m[0]) continue;
      found.push({ start: m.index!, end: m.index! + m[0].length, kind: rule.kind, rule: rule.id, title: rule.title, note: rule.note, fixes: [fix] });
    }
  }
  found.push(...repeated(text));
  return settle(text, found, dictionary);
}

/** Sort, drop issues inside links and code or on dictionary words, and keep the first of overlapping ones. */
export function settle(text: string, issues: Issue[], dictionary: readonly string[] = []): Issue[] {
  const spans = protectedSpans(text);
  const dict = new Set(dictionary.map((w) => w.toLowerCase()));
  const sorted = issues
    .filter((i) => !spans.some(([a, b]) => i.start < b && i.end > a))
    .filter((i) => !dict.size || !dict.has(wordAround(text, i.start, i.end).toLowerCase()))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Issue[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start < last.end) continue;
    out.push(i);
  }
  return out;
}

const IN_WORD = /[\p{L}\p{M}\p{N}\u200c'’-]/u;

/** The whole word (or words) an issue touches. */
export function wordAround(text: string, start: number, end: number): string {
  while (start > 0 && IN_WORD.test(text[start - 1]!)) start--;
  while (end < text.length && IN_WORD.test(text[end]!)) end++;
  return text.slice(start, end).trim();
}

/** Apply one replacement. */
export const applyFix = (text: string, issue: Issue, fix: string): string => text.slice(0, issue.start) + fix + text.slice(issue.end);

/** Apply the first fix of every issue that has one, from the end so positions stay valid. */
export function applyAll(text: string, issues: Issue[]): string {
  let out = text;
  for (const i of [...issues].sort((a, b) => b.start - a.start)) if (i.fixes.length) out = applyFix(out, i, i.fixes[0]!);
  return out;
}

export interface TextStats {
  words: number;
  characters: number;
  sentences: number;
  paragraphs: number;
  /** Minutes at about 200 words a minute; 0 for no text. */
  readingMinutes: number;
}

/** Counts for the panel. A half-space keeps a word whole («می‌روم» is one word). */
export function textStats(text: string): TextStats {
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}‌'’-]*/gu)?.length ?? 0;
  const trimmed = text.trim();
  return {
    words,
    characters: [...text.replace(/‌/g, '')].length,
    sentences: trimmed ? trimmed.split(/[.!?؟]+(?:\s|$)|\n+/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length : 0,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim()).length : 0,
    readingMinutes: words ? Math.max(1, Math.round(words / 200)) : 0,
  };
}
