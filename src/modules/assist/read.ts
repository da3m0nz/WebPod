import { Readability } from '@mozilla/readability';

/**
 * Reads a page's main text for the page assistant, injected on demand.
 * Mozilla's Readability (Apache-2.0) finds the article on a copy of the page;
 * when it finds none, the page's visible text is used. Nothing on the page
 * changes.
 */

export interface PageText {
  title: string;
  url: string;
  lang: string;
  text: string;
}

type Win = Window & { __webpodRead?: () => PageText };

const MAX = 200_000;
const BLOCK = 'p,div,section,article,li,h1,h2,h3,h4,h5,h6,blockquote,pre,tr,dd,dt,figcaption,br,table,ul,ol';

/** Text of an HTML fragment with its paragraphs, headings and list items on their own lines. */
function textOf(root: Element): string {
  for (const el of root.querySelectorAll('h1,h2,h3,h4,h5,h6')) el.prepend('# ');
  for (const el of root.querySelectorAll('li')) el.prepend('- ');
  for (const el of root.querySelectorAll('td,th')) el.append(' | ');
  for (const el of root.querySelectorAll(BLOCK)) el.append('\n');
  return (root.textContent ?? '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

(window as Win).__webpodRead ??= () => {
  const base = { title: document.title, url: location.href, lang: document.documentElement.lang || '' };
  let text = '';
  try {
    const article = new Readability(document.cloneNode(true) as Document, { charThreshold: 300 }).parse();
    if (article?.content) {
      const doc = new DOMParser().parseFromString(article.content, 'text/html');
      text = textOf(doc.body);
      if (article.title) base.title = article.title;
    }
  } catch {
    /* fall back to the visible text */
  }
  if (text.length < 300) text = (document.body?.innerText ?? '').replace(/\n{3,}/g, '\n\n').trim();
  return { ...base, text: text.slice(0, MAX) };
};
