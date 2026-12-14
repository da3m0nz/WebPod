/**
 * Text folding for Persian find: Arabic and Persian forms of the same letter
 * match (ي/ی, ك/ک, ة/ه, أ/إ/آ/ا, ؤ/و), Persian and Arabic digits match Latin
 * ones, and spaces, half-spaces, tatweel and short vowels are ignored, since
 * Persian is written «می خواهم», «می‌خواهم» and «میخواهم» alike. Latin
 * letters ignore case.
 */

const FOLD: Record<string, string> = {
  'ي': 'ی', 'ى': 'ی', 'ئ': 'ی', 'ك': 'ک', 'ة': 'ه', 'ۀ': 'ه', 'ؤ': 'و',
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا',
};
/** Dropped: ZWNJ, ZWJ, LRM, RLM, tatweel, Arabic short vowels and marks. */
const DROP = /[‌‍‎‏ـً-ٰٟۖ-ۭ]/;

/** One character folded: '' to drop it. */
export function foldChar(c: string): string {
  if (DROP.test(c)) return '';
  const code = c.charCodeAt(0);
  if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
  if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
  if (/\s/.test(c)) return '';
  return FOLD[c] ?? c.toLowerCase();
}

/** A whole string folded. */
export function fold(s: string): string {
  let out = '';
  for (const c of s) out += foldChar(c);
  return out;
}

/** Where each folded character came from: a chunk index and an offset in it. */
export interface Folded {
  text: string;
  chunk: number[];
  offset: number[];
}

/** Folds several chunks (text nodes) into one string, keeping a map back to each character. */
export function foldChunks(chunks: readonly string[]): Folded {
  const out: Folded = { text: '', chunk: [], offset: [] };
  chunks.forEach((s, ci) => {
    for (let i = 0; i < s.length; i++) {
      const f = foldChar(s[i]!);
      // toLowerCase can give two characters (rare); both map to the same place.
      for (const ch of f) {
        out.text += ch;
        out.chunk.push(ci);
        out.offset.push(i);
      }
    }
  });
  return out;
}

/** Start and end (exclusive) of every match of the folded query, up to `limit`. */
export function findAll(haystack: string, query: string, limit = 1000): [number, number][] {
  const q = fold(query);
  const hits: [number, number][] = [];
  if (!q) return hits;
  let at = haystack.indexOf(q);
  while (at !== -1 && hits.length < limit) {
    hits.push([at, at + q.length]);
    at = haystack.indexOf(q, at + q.length);
  }
  return hits;
}
