/**
 * Plain text of a rich editor (contenteditable) with a map back to its text
 * nodes, so an issue found at characters 10–14 becomes a DOM Range to
 * underline or replace. Line breaks and block edges count as "\n"; those have
 * no node of their own.
 */

export interface TextMap {
  text: string;
  segs: { node: Text; start: number }[];
}

const BLOCK = /^(P|DIV|LI|UL|OL|H[1-6]|BLOCKQUOTE|PRE|TR|TABLE|SECTION|ARTICLE|HEADER|FOOTER|FIGURE)$/;

export function mapText(root: Node): TextMap {
  let text = '';
  const segs: TextMap['segs'] = [];
  const newline = () => {
    if (text && !text.endsWith('\n')) text += '\n';
  };
  const walk = (n: Node) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === Node.TEXT_NODE) {
        segs.push({ node: c as Text, start: text.length });
        text += (c as Text).data;
      } else if (c.nodeType === Node.ELEMENT_NODE) {
        const el = c as Element;
        if (el.tagName === 'BR') text += '\n';
        else if (/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName)) continue;
        // Mentions, chips and other islands: one placeholder character, never checked.
        else if (el.getAttribute('contenteditable') === 'false') text += '￼';
        else {
          const block = BLOCK.test(el.tagName);
          if (block) newline();
          walk(el);
          if (block) newline();
        }
      }
    }
  };
  walk(root);
  return { text, segs };
}

/** A Range over characters [start, end) of the map, or null when they are not in a text node. */
export function rangeOf(map: TextMap, start: number, end: number): Range | null {
  let from: [Text, number] | null = null;
  let to: [Text, number] | null = null;
  for (const s of map.segs) {
    const len = s.node.data.length;
    if (!from && start < s.start + len) from = [s.node, Math.max(0, start - s.start)];
    if (end > s.start && end <= s.start + len) to = [s.node, end - s.start];
  }
  if (!from && start === end) {
    // A point at the very end of a text node.
    const s = map.segs.find((x) => start === x.start + x.node.data.length);
    if (s) from = to = [s.node, s.node.data.length];
  }
  if (!from || !to) return null;
  const r = document.createRange();
  try {
    r.setStart(...from);
    r.setEnd(...to);
  } catch {
    return null;
  }
  return r;
}

/** The character position of a DOM point (a selection end, say) in the map. */
export function offsetAt(map: TextMap, node: Node, offset: number): number {
  if (node.nodeType === Node.TEXT_NODE) {
    const s = map.segs.find((x) => x.node === node);
    if (s) return s.start + Math.min(offset, s.node.data.length);
  }
  const point = document.createRange();
  point.setStart(node, offset);
  for (const s of map.segs) if (point.comparePoint(s.node, 0) >= 0) return s.start;
  return map.text.length;
}
