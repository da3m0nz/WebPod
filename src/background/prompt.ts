import { ext } from '@/shared/browser';

/**
 * Puts a prompt into the page's text box: the focused one, or else the last
 * visible text box on the page (where chat sites keep theirs). Text goes in
 * through execCommand('insertText'), so the site's editor sees normal typing.
 * Runs as a self-contained function through activeTab; nothing stays behind.
 */
export async function insertPrompt(tabId: number, text: string): Promise<{ inserted: boolean }> {
  const tab = await ext.tabs.get(tabId);
  if (!/^(https?|file):/.test(tab.url ?? '')) return { inserted: false };
  const [res] = await ext.scripting.executeScript({
    target: { tabId },
    args: [text],
    func: (value: string) => {
      const editable = (el: Element | null): el is HTMLElement =>
        !!el && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search)$/.test(el.type))
          || (el instanceof HTMLElement && el.isContentEditable));
      let el: Element | null = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      if (!editable(el)) {
        const boxes = [...document.querySelectorAll('textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]')]
          .filter((b): b is HTMLElement => {
            if (!editable(b)) return false;
            const r = b.getBoundingClientRect();
            return r.width > 40 && r.height > 16 && getComputedStyle(b).visibility !== 'hidden';
          });
        el = boxes.at(-1) ?? null;
      }
      if (!editable(el)) return false;
      el.focus();
      if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
        el.setSelectionRange(el.value.length, el.value.length);
      } else {
        const sel = getSelection();
        if (sel && !el.contains(sel.anchorNode)) {
          const r = document.createRange();
          r.selectNodeContents(el);
          r.collapse(false);
          sel.removeAllRanges();
          sel.addRange(r);
        }
      }
      return document.execCommand('insertText', false, value);
    },
  });
  return { inserted: res?.result === true };
}
