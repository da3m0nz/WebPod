/**
 * A CSS selector that finds the same part of the page on later visits:
 * an id when it looks hand-written, otherwise a short path of tags and
 * readable class names, with :nth-of-type only where needed.
 */

/** Generated names (hashes, numbers, CSS-in-JS) change between builds. */
const UNSTABLE = /\d{3,}|^[a-z]{1,3}-[a-z0-9]{4,}$|^css-|^sc-|^jsx-|^_|__[a-z0-9]{5}$|[A-Z].*[0-9]|^ng-|^v-|^data-v/;
const STABLE_ID = /^[A-Za-z][\w-]{1,40}$/;

const esc = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, '\\$&'));

function part(el: Element): string {
  const tag = el.localName;
  const classes = [...el.classList].filter((c) => c.length < 32 && !UNSTABLE.test(c)).slice(0, 2);
  return tag + classes.map((c) => `.${esc(c)}`).join('');
}

const unique = (doc: ParentNode, sel: string, el: Element) => {
  try {
    const found = doc.querySelectorAll(sel);
    return found.length === 1 && found[0] === el;
  } catch {
    return false;
  }
};

export function selectorFor(el: Element, doc: ParentNode = el.ownerDocument): string {
  if (el.id && STABLE_ID.test(el.id) && !UNSTABLE.test(el.id) && unique(doc, `#${esc(el.id)}`, el)) return `#${esc(el.id)}`;
  const parts: string[] = [];
  for (let node: Element | null = el; node && node.localName !== 'html' && node.localName !== 'body'; node = node.parentElement) {
    let p = part(node);
    if (node.id && STABLE_ID.test(node.id) && !UNSTABLE.test(node.id)) {
      parts.unshift(`#${esc(node.id)}`);
      const sel = parts.join(' > ');
      if (unique(doc, sel, el)) return sel;
      parts[0] = p;
    }
    const parent = node.parentElement;
    if (parent) {
      const same = [...parent.children].filter((c) => c.localName === node!.localName);
      if (same.length > 1 && !unique(parent, `:scope > ${p}`, node)) p += `:nth-of-type(${same.indexOf(node) + 1})`;
    }
    parts.unshift(p);
    const sel = parts.join(' > ');
    if (unique(doc, sel, el)) return sel;
  }
  return parts.join(' > ');
}

/** CSS that sets the picked parts right to left; each paragraph inside takes its own direction. */
export function pickedCss(selectors: string[]): string {
  if (!selectors.length) return '';
  const all = selectors.join(',\n');
  const inner = (s: string) => selectors.map((x) => `${x} ${s}`).join(', ');
  return [
    `${all} { direction: rtl !important; text-align: right !important; }`,
    `${inner(':is(p, li, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, td, th, figcaption, summary)')} { unicode-bidi: plaintext; text-align: start !important; }`,
    `${inner(':is(pre, code, kbd, samp)')} { direction: ltr !important; text-align: left !important; unicode-bidi: isolate; }`,
  ].join('\n');
}
