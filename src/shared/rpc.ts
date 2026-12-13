import { ext } from './browser';
import type { Reply, Request, Requests, RequestType } from './messages';

/** Call the background and unwrap its reply; errors arrive as rejected promises with a Persian message. */
export async function call<K extends RequestType>(type: K, req: Requests[K]['req']): Promise<Requests[K]['res']> {
  const reply = (await ext.runtime.sendMessage({ type, ...req })) as Reply<K> | undefined;
  if (!reply) throw new Error('افزونه پاسخ نداد. صفحه را تازه کنید.');
  if (!reply.ok) throw new Error(reply.error);
  return reply.data;
}

type Handlers = { [K in RequestType]?: (req: Request<K>, sender: chrome.runtime.MessageSender) => Promise<Requests[K]['res']> | Requests[K]['res'] };

/** Background side: route typed requests to handlers and always reply. */
export function serve(handlers: Handlers): void {
  ext.runtime.onMessage.addListener((msg: Request, sender, sendResponse) => {
    const handler = handlers[msg?.type] as ((r: Request, s: chrome.runtime.MessageSender) => unknown) | undefined;
    if (!handler) return false;
    Promise.resolve()
      .then(() => handler(msg, sender))
      .then(
        (data) => sendResponse({ ok: true, data }),
        (err: unknown) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      );
    return true;
  });
}
