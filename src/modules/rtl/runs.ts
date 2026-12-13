import { LATIN_RE } from '@/shared/text';
import { BLOCKS, RUN, SKIP } from './attrs';
import { planLTRIsolates } from './plan';

/** True when `node` sits in a nested block that is classified on its own. */
export function inNestedBlock(node: Node, root: Node): boolean {
  for (let p = node.parentElement; p && p !== root; p = p.parentElement) {
    if (p.matches(BLOCKS)) return true;
  }
  return false;
}

function nextInTree(node: Node, root: Node): Node | null {
  if (node.firstChild) return node.firstChild;
  for (let n: Node | null = node; n && n !== root; n = n.parentNode) {
    if (n.nextSibling) return n.nextSibling;
  }
  return null;
}

/** A skipped element (code, nested block…) between two text nodes splits the run. */
function brokenBetween(a: Node, b: Node, root: Node): boolean {
  for (let n = nextInTree(a, root); n && n !== b; n = nextInTree(n, root)) {
    if (n instanceof Element && (n.matches(SKIP) || n.matches(BLOCKS))) return true;
  }
  return false;
}

function within(node: Node, first: Node, last: Node): boolean {
  if (node === first || node === last) return true;
  return (
    (first.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
    (last.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING) !== 0
  );
}

function fullyCovered(parent: Node, first: Node, last: Node): boolean {
  const w = document.createTreeWalker(parent, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (!within(n, first, last)) return false;
  return true;
}

/** Climb to the outermost inline ancestor the run fully covers, so <b> stays intact. */
function lift(edge: Node, first: Node, last: Node, root: Node, side: 'start' | 'end'): Node {
  let n = edge;
  while (n.parentNode && n.parentNode !== root) {
    const parent = n.parentNode;
    if (!(parent instanceof Element)) break;
    if (side === 'start' ? n.previousSibling : n.nextSibling) break;
    if (parent.matches(SKIP) || !fullyCovered(parent, first, last)) break;
    n = parent;
  }
  return n;
}

interface Piece {
  node: Text;
  start: number;
  end: number;
}

function locate(map: Piece[], offset: number, isEnd: boolean) {
  for (const m of map) {
    if (isEnd ? offset > m.start && offset <= m.end : offset >= m.start && offset < m.end) {
      return { node: m.node, local: offset - m.start };
    }
  }
  return null;
}

function wrap(map: Piece[], start: number, end: number, root: Element): void {
  const s = locate(map, start, false);
  const e = locate(map, end, true);
  if (!s || !e || !s.node.parentNode || !e.node.parentNode) return;

  let first: Text = s.node;
  let last: Text = e.node;
  if (first === last) {
    if (s.local >= e.local) return;
    if (e.local < first.length) first.splitText(e.local);
    if (s.local > 0) first = first.splitText(s.local);
    last = first;
  } else {
    if (s.local > 0) first = first.splitText(s.local);
    if (e.local < last.length) last.splitText(e.local);
  }

  const range = document.createRange();
  range.setStartBefore(lift(first, first, last, root, 'start'));
  range.setEndAfter(lift(last, first, last, root, 'end'));

  const span = document.createElement('span');
  span.dir = 'ltr';
  span.setAttribute(RUN, 'ltr');
  try {
    range.surroundContents(span);
  } catch {
    span.append(range.extractContents());
    range.insertNode(span);
  }
}

/**
 * Wrap the Latin runs of an RTL block in LTR isolates. Planning runs over the
 * block's concatenated inline text, so "<b>den richtig</b>en Mann" is one run.
 */
export function isolateRuns(el: Element): void {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.nodeValue && !node.parentElement?.closest(SKIP) && !inNestedBlock(node, el)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  });
  const groups: Text[][] = [];
  let prev: Text | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    if (!prev || brokenBetween(prev, n, el)) groups.push([n]);
    else groups.at(-1)!.push(n);
    prev = n;
  }

  for (const group of groups) {
    let text = '';
    const map: Piece[] = group.map((node) => {
      const piece = { node, start: text.length, end: text.length + node.length };
      text += node.data;
      return piece;
    });
    if (!LATIN_RE.test(text)) continue;
    const slices = planLTRIsolates(text);
    // Right to left, so earlier offsets stay valid while later nodes are split.
    for (let i = slices.length - 1; i >= 0; i--) wrap(map, slices[i]!.start, slices[i]!.end, el);
  }
}

/** Undo isolateRuns. 'tree' also unwraps runs owned by nested blocks. */
export function unwrapRuns(el: Element | Document | ShadowRoot, scope: 'block' | 'tree' = 'block'): void {
  for (const span of el.querySelectorAll(`[${RUN}]`)) {
    if (scope === 'block' && inNestedBlock(span, el)) continue;
    const parent = span.parentNode;
    if (!parent) continue;
    span.replaceWith(...span.childNodes);
    parent.normalize();
  }
}
