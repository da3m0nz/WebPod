import { inNestedBlock } from './runs';

const TABLES = {
  fa: '۰۱۲۳۴۵۶۷۸۹',
  ar: '٠١٢٣٤٥٦٧٨٩',
} as const;

export type DigitScript = keyof typeof TABLES;

interface Record_ {
  original: string;
  written: string;
  script: DigitScript;
}

/** Text nodes we converted, with their exact original, so undo is lossless. */
const converted = new WeakMap<Text, Record_>();

const SKIP_DIGITS = 'pre, code, textarea, input, [contenteditable]:not([contenteditable="false"]), [href], [data-wp-run]';

/** Convert Latin digits in the text a block owns directly. */
export function localizeDigits(el: Element, script: DigitScript): void {
  const table = TABLES[script];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const text = node as Text;
      const rec = converted.get(text);
      const ours = rec?.written === text.data;
      if (!/[0-9]/.test(text.data) && !(ours && rec!.script !== script)) return NodeFilter.FILTER_REJECT;
      if (!text.parentElement || text.parentElement.closest(SKIP_DIGITS)) return NodeFilter.FILTER_REJECT;
      return inNestedBlock(text, el) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  for (const node of nodes) {
    const rec = converted.get(node);
    const source = rec && rec.written === node.data && rec.script !== script ? rec.original : node.data;
    const written = source.replace(/[0-9]/g, (d) => table[Number(d)]!);
    converted.set(node, { original: source, written, script });
    node.data = written;
  }
}

/** Restore digits we converted (only where the site has not rewritten the text since). */
export function restoreDigits(el: Node, scope: 'block' | 'tree' = 'block'): void {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    if (scope === 'block' && inNestedBlock(n, el)) continue;
    const rec = converted.get(n);
    if (!rec) continue;
    if (n.data === rec.written) n.data = rec.original;
    converted.delete(n);
  }
}
