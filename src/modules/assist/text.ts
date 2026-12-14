/** Pure helpers for the page assistant: splitting page text and reading answers. */

/** Splits text into pieces of at most `size` characters, at paragraph breaks where it can. */
export function chunks(text: string, size: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const para of text.split(/\n+/)) {
    for (let p = para; p; ) {
      const room = size - cur.length - (cur ? 1 : 0);
      if (p.length <= room) {
        cur = cur ? `${cur}\n${p}` : p;
        p = '';
      } else if (cur) {
        out.push(cur);
        cur = '';
      } else {
        out.push(p.slice(0, size));
        p = p.slice(size);
      }
    }
  }
  if (cur) out.push(cur);
  return out;
}

const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1),
  );

/**
 * For a question about a page too long to send whole: the start of the page
 * plus the pieces sharing the most words with the question, in page order,
 * within `limit` characters.
 */
export function pickChunks(text: string, question: string, limit: number, size = 4000): string {
  if (text.length <= limit) return text;
  const parts = chunks(text, size);
  const q = words(question);
  const score = parts.map((p, i) => {
    let s = 0;
    for (const w of words(p)) if (q.has(w)) s++;
    return { i, s: i === 0 ? Infinity : s };
  });
  score.sort((a, b) => b.s - a.s || a.i - b.i);
  const keep = new Set<number>();
  let used = 0;
  for (const { i } of score) {
    if (used + parts[i].length > limit) continue;
    keep.add(i);
    used += parts[i].length + 2;
  }
  return parts.filter((_, i) => keep.has(i)).join('\n…\n');
}

export interface Block {
  kind: 'p' | 'li';
  text: string;
}

/** Reads a model's reply as paragraphs and list items, dropping Markdown marks. */
export function toBlocks(reply: string): Block[] {
  const out: Block[] = [];
  for (const raw of reply.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;
    const item = line.match(/^(?:[-*•]|\d+[.)]|[۰-۹]+[.)])\s+(.*)$/);
    const clean = (s: string) => s.replace(/^#+\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
    if (item) out.push({ kind: 'li', text: clean(item[1]) });
    else out.push({ kind: 'p', text: clean(line) });
  }
  return out.filter((b) => b.text);
}

/** Plain text of reply blocks, for copying. */
export const blocksText = (blocks: Block[]) => blocks.map((b) => (b.kind === 'li' ? `• ${b.text}` : b.text)).join('\n');

export type Group = { kind: 'p'; text: string } | { kind: 'ul'; items: string[] };

/** Blocks with runs of list items gathered into lists. */
export function groupBlocks(blocks: Block[]): Group[] {
  const out: Group[] = [];
  for (const b of blocks) {
    const last = out.at(-1);
    if (b.kind === 'p') out.push({ kind: 'p', text: b.text });
    else if (last?.kind === 'ul') last.items.push(b.text);
    else out.push({ kind: 'ul', items: [b.text] });
  }
  return out;
}
