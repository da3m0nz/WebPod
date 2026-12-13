import { LATIN_RE, RTL_RE } from '@/shared/text';

export interface Slice {
  start: number;
  end: number;
}

const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”', '‘': '’' };
const CLOSE: Record<string, string> = { ')': '(', ']': '[', '}': '{', '»': '«', '”': '“', '’': '‘' };

/** "Let's" — an apostrophe between two Latin letters is part of the word. */
const isWordApostrophe = (t: string, i: number) =>
  (t[i] === "'" || t[i] === '’') && i > 0 && i < t.length - 1 && LATIN_RE.test(t[i - 1]!) && LATIN_RE.test(t[i + 1]!);

/**
 * Plans the Latin runs inside RTL prose that need their own LTR isolate, so
 * neutral punctuation next to them stays put. Pure function over plain text.
 *
 * Brackets/quotes that enclose RTL text, or that open a run (not inside one),
 * are hard boundaries; brackets inside a Latin phrase ("f(x)") are kept with it.
 * Whitespace-delimited dashes are section separators. Trailing spaces, commas
 * and semicolons are trimmed so they keep the paragraph's direction.
 */
export function planLTRIsolates(text: string): Slice[] {
  if (!text || !LATIN_RE.test(text)) return [];

  const separators = new Set<number>();
  for (const m of text.matchAll(/\s+[—–-]+\s*|\s*[—–-]+\s+/g)) {
    for (let i = m.index; i < m.index + m[0].length; i++) separators.add(i);
  }

  const pairs: { open: number; close: number }[] = [];
  const boundaries = new Set<number>(separators);
  const stack: { ch: string; index: number }[] = [];
  let dq = -1;
  let sq = -1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (isWordApostrophe(text, i)) continue;
    if (ch === '"') {
      if (dq >= 0) (pairs.push({ open: dq, close: i }), (dq = -1));
      else dq = i;
    } else if (ch === "'") {
      if (sq >= 0) (pairs.push({ open: sq, close: i }), (sq = -1));
      else sq = i;
    } else if (OPEN[ch]) {
      stack.push({ ch, index: i });
    } else if (CLOSE[ch]) {
      if (stack.at(-1)?.ch === CLOSE[ch]) pairs.push({ open: stack.pop()!.index, close: i });
      else boundaries.add(i);
    }
  }
  for (const s of stack) boundaries.add(s.index);
  if (dq >= 0) boundaries.add(dq);
  if (sq >= 0) boundaries.add(sq);

  for (const p of pairs) {
    const enclosesRTL = RTL_RE.test(text.slice(p.open + 1, p.close));
    let internal = false;
    if (!enclosesRTL) {
      for (let j = p.open - 1; j >= 0; j--) {
        if (separators.has(j) || RTL_RE.test(text[j]!)) break;
        if (LATIN_RE.test(text[j]!)) {
          internal = true;
          break;
        }
      }
    }
    if (!internal) {
      boundaries.add(p.open);
      boundaries.add(p.close);
    }
  }

  const slices: Slice[] = [];
  let start = -1;
  for (let i = 0; i <= text.length; i++) {
    const isBoundary = i === text.length || boundaries.has(i) || RTL_RE.test(text[i]!);
    if (!isBoundary) {
      if (start < 0) start = i;
      continue;
    }
    if (start < 0) continue;
    let s = start;
    let e = i;
    start = -1;
    while (s < e && !LATIN_RE.test(text[s]!)) s++;
    for (;;) {
      while (e > s && /\s/.test(text[e - 1]!)) e--;
      if (e > s && (text[e - 1] === ',' || text[e - 1] === ';')) e--;
      else break;
    }
    if (s < e && LATIN_RE.test(text.slice(s, e))) slices.push({ start: s, end: e });
  }
  return slices;
}
