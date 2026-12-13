import { isRtlLang } from '@/shared/languages';
import { call } from '@/shared/rpc';
import { decodeSegments, encodeSegments } from './segments';

/**
 * Whole-page translation. Text nodes are grouped by their block, and only
 * blocks near the viewport are translated (IntersectionObserver), in batches.
 * Originals are kept, so "show original" restores the page exactly.
 */

const SKIP = [
  'script', 'style', 'noscript', 'template', 'code', 'pre', 'kbd', 'samp', 'var', 'textarea', 'input', 'select',
  'svg', 'math', 'iframe', 'canvas', 'video', 'audio', '[contenteditable]:not([contenteditable="false"])',
  '[translate="no"]', '.notranslate', 'webpod-ui',
].join(',');

const INLINE = new Set([
  'A', 'ABBR', 'B', 'BDI', 'BDO', 'BR', 'CITE', 'DATA', 'DFN', 'EM', 'FONT', 'I', 'IMG', 'LABEL', 'MARK', 'Q', 'S',
  'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'U', 'WBR', 'BIG', 'STRIKE', 'DEL', 'INS',
]);

/** Elements that hold running text; only these get a direction, so page layout is never mirrored. */
const TEXT_BLOCKS = new Set(['P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TD', 'TH', 'BLOCKQUOTE', 'DT', 'DD', 'FIGCAPTION', 'CAPTION', 'SUMMARY', 'LEGEND']);

const HAS_LETTER = /\p{L}/u;
const BATCH_CHARS = 3500;
const BATCH_BLOCKS = 40;

interface Block {
  el: Element;
  nodes: Text[];
}

export class PageTranslator {
  private originals = new Map<Text, { original: string; written: string }>();
  private blocks = new Map<Element, Text[]>();
  private queued = new Set<Element>();
  private done = new WeakSet<Element>();
  private dirs = new Map<Element, string | null>();
  private timer = 0;
  private active = false;
  private target = 'fa';
  private visible = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      this.visible.unobserve(e.target);
      this.queued.add(e.target);
    }
    this.scheduleFlush();
  }, { rootMargin: '600px 0px' });
  private mutations = new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) this.collect(n);
  });

  onError: (message: string) => void = () => {};

  get isActive(): boolean {
    return this.active;
  }

  /** Translate the page, or only the part under `root`. */
  start(target: string, root: Element = document.body): void {
    if (this.active) return;
    this.active = true;
    this.target = target;
    this.collect(root);
    this.mutations.observe(root, { childList: true, subtree: true });
  }

  stop(): void {
    this.active = false;
    clearTimeout(this.timer);
    this.mutations.disconnect();
    this.visible.disconnect();
    for (const [node, rec] of this.originals) if (node.data === rec.written) node.data = rec.original;
    for (const [el, dir] of this.dirs) {
      if (dir === null) el.removeAttribute('dir');
      else el.setAttribute('dir', dir);
    }
    this.originals.clear();
    this.dirs.clear();
    this.blocks.clear();
    this.queued.clear();
    this.done = new WeakSet();
  }

  /** Group the text nodes under `root` by their nearest block and watch those blocks. */
  private collect(root: Node): void {
    const start = root instanceof Element ? root : root.parentElement;
    if (!start || start.closest(SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        const t = n as Text;
        if (!HAS_LETTER.test(t.data) || this.originals.has(t)) return NodeFilter.FILTER_REJECT;
        return t.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    const touched = new Set<Element>();
    for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
      let block = n.parentElement!;
      while (INLINE.has(block.tagName) && block.parentElement && block.parentElement !== document.body) block = block.parentElement;
      const list = this.blocks.get(block);
      if (list) list.push(n);
      else this.blocks.set(block, [n]);
      touched.add(block);
    }
    for (const el of touched) {
      this.done.delete(el);
      this.visible.observe(el);
    }
  }

  private scheduleFlush(): void {
    if (!this.timer) this.timer = window.setTimeout(() => void this.flush(), 60);
  }

  private async flush(): Promise<void> {
    this.timer = 0;
    if (!this.active) return;
    const batch: Block[] = [];
    let chars = 0;
    for (const el of this.queued) {
      this.queued.delete(el);
      if (this.done.has(el) || !el.isConnected) continue;
      const nodes = (this.blocks.get(el) ?? []).filter((n) => n.isConnected && !this.originals.has(n));
      this.blocks.delete(el);
      if (!nodes.length) continue;
      this.done.add(el);
      batch.push({ el, nodes });
      chars += nodes.reduce((sum, n) => sum + n.data.length, 0);
      if (chars > BATCH_CHARS || batch.length >= BATCH_BLOCKS) break;
    }
    if (this.queued.size) this.scheduleFlush();
    if (!batch.length) return;

    try {
      const res = await call('translate', {
        texts: batch.map((b) => encodeSegments(b.nodes.map((n) => n.data.trim()))),
        html: true,
        target: this.target,
      });
      if (!this.active) return;
      batch.forEach((b, i) => this.write(b, decodeSegments(res.texts[i] ?? '', b.nodes.length)));
    } catch (err) {
      for (const b of batch) this.done.delete(b.el);
      this.onError(err instanceof Error ? err.message : String(err));
    }
  }

  private write(block: Block, texts: string[]): void {
    block.nodes.forEach((node, i) => {
      const t = texts[i];
      if (t === undefined || !node.isConnected) return;
      // Keep the node's surrounding whitespace so inline spacing survives.
      const lead = node.data.match(/^\s*/)![0];
      const trail = node.data.match(/\s*$/)![0];
      const written = lead + t.trim() + trail;
      this.originals.set(node, { original: node.data, written });
      node.data = written;
    });
    const dir = isRtlLang(this.target) ? 'rtl' : 'ltr';
    if (TEXT_BLOCKS.has(block.el.tagName) && block.el.getAttribute('dir') !== dir) {
      if (!this.dirs.has(block.el)) this.dirs.set(block.el, block.el.getAttribute('dir'));
      block.el.setAttribute('dir', dir);
    }
  }
}
