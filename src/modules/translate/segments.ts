/**
 * Page translation sends a block's text nodes as one string, each node wrapped
 * in <a i="N"> so the translator can reorder words across inline markup. These
 * helpers build that string and map the answer back to the nodes.
 */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function encodeSegments(parts: readonly string[]): string {
  return parts.map((p, i) => `<a i="${i}">${esc(p)}</a>`).join('');
}

/** Entities decoded, any stray markup dropped; DOMParser documents are inert. */
const parser = typeof DOMParser !== 'undefined' ? new DOMParser() : null;
function unescape(s: string): string {
  if (!parser || !/[&<]/.test(s)) return s;
  return parser.parseFromString(s, 'text/html').body.textContent ?? '';
}

/**
 * Text per segment. Text the translator moved outside every tag joins the
 * segment before it (or the first segment), so no words are lost.
 */
export function decodeSegments(html: string, count: number): string[] {
  const out = Array.from({ length: count }, () => '');
  const re = /<a\s+i\s*=\s*"?(\d+)"?\s*>([\s\S]*?)<\/a>/gi;
  let last = 0;
  let prev = -1;
  let pending = '';
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const loose = html.slice(last, m.index);
    const i = Number(m[1]);
    if (i >= count) continue;
    if (prev >= 0) out[prev] += loose;
    else pending += loose;
    out[i] += m[2];
    prev = i;
    last = re.lastIndex;
  }
  const tail = html.slice(last);
  if (prev >= 0) out[prev] += tail;
  else pending += tail;
  if (pending.trim()) out[0] = pending + out[0];
  return out.map((s) => unescape(s.replace(/<[^>]*>/g, '')));
}
