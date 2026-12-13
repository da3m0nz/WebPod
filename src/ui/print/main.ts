import { ext } from '@/shared/browser';
import './print.css';

/**
 * Print page for chat export to PDF. The conversation arrives through
 * session storage; it is page content, so it is sanitized before display.
 */

type Chat = { title: string; html: string; rtl: boolean };

const BLOCKED = 'script, style, link, meta, iframe, frame, object, embed, form, input, button, textarea, select, base, template';

function sanitize(html: string): DocumentFragment {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  for (const el of doc.body.querySelectorAll(BLOCKED)) el.remove();
  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const v = attr.value.trim().toLowerCase();
      if (attr.name.startsWith('on') || (/^(href|src|xlink:href)$/.test(attr.name) && !/^(https?:|data:image\/|#)/.test(v))) {
        el.removeAttribute(attr.name);
      }
    }
  }
  const frag = document.createDocumentFragment();
  frag.append(...doc.body.childNodes);
  return frag;
}

async function main() {
  const key = 'chatPrint';
  const chat = (await ext.storage.session.get(key))[key] as Chat | undefined;
  const root = document.getElementById('doc')!;
  if (!chat) {
    root.querySelector('.empty')!.textContent = 'گفتگویی برای چاپ نیست. از منوی وب‌پاد دوباره «خروجی PDF» را بزنید.';
    return;
  }
  await ext.storage.session.remove(key);
  document.title = `${chat.title} · وب‌پاد`;
  root.dir = chat.rtl ? 'rtl' : 'ltr';
  root.replaceChildren();
  const h1 = document.createElement('h1');
  h1.textContent = chat.title;
  root.append(h1, sanitize(chat.html));
  document.getElementById('print')!.addEventListener('click', () => print());
  await document.fonts.ready;
  setTimeout(() => print(), 300);
}

void main();
