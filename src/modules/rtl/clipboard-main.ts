import { RTL_RE } from '@/shared/text';
import { COPY_FLAG } from './attrs';
import { directionalHtml } from './copy';
import { markdownToHtml } from './markdown';

/**
 * Runs in the page's own JavaScript world (MAIN), at document_start, on the AI
 * chat sites. Their "Copy" buttons write Markdown or raw HTML through the async
 * Clipboard API; this wraps that API so Persian answers also carry clean,
 * direction-aware HTML. It is inert unless the isolated content script has
 * set COPY_FLAG on <html> (RTL fix and clean copy both on).
 */

const enabled = () => document.documentElement?.hasAttribute(COPY_FLAG) === true;
const blob = (text: string, type: string) => new Blob([text], { type });

function fromPlain(text: string): ClipboardItem {
  return new ClipboardItem({
    'text/plain': blob(text, 'text/plain'),
    'text/html': blob(directionalHtml(markdownToHtml(text)), 'text/html'),
  });
}

async function rewrite(item: ClipboardItem): Promise<ClipboardItem> {
  const types = item.types;
  if (!types.includes('text/plain')) return item;
  const plain = await (await item.getType('text/plain')).text();
  if (!RTL_RE.test(plain)) return item;
  if (!types.includes('text/html')) return fromPlain(plain);
  const html = await (await item.getType('text/html')).text();
  const parts: Record<string, Blob> = {};
  for (const t of types) parts[t] = await item.getType(t);
  parts['text/html'] = blob(directionalHtml(html), 'text/html');
  return new ClipboardItem(parts);
}

const proto = globalThis.Clipboard?.prototype;
if (proto && !(proto as { __wp?: boolean }).__wp) {
  (proto as { __wp?: boolean }).__wp = true;
  const writeText = proto.writeText;
  const write = proto.write;

  proto.writeText = function (this: Clipboard, text: string) {
    if (!enabled() || !RTL_RE.test(text) || typeof ClipboardItem === 'undefined') return writeText.call(this, text);
    return write.call(this, [fromPlain(text)]).catch(() => writeText.call(this, text));
  };

  proto.write = function (this: Clipboard, items: ClipboardItems) {
    if (!enabled()) return write.call(this, items);
    return Promise.all([...items].map(rewrite)).then(
      (next) => write.call(this, next),
      () => write.call(this, items),
    );
  };
}
