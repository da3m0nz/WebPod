import { ext } from '@/shared/browser';
import { focusedField, insertText, takeText } from '@/shared/field';
import { languageName } from '@/shared/languages';
import type { TabCommand } from '@/shared/messages';
import { call } from '@/shared/rpc';
import { translateStore, type TranslateSettings } from '@/shared/settings';
import { PageTranslator } from './page';
import { el, isOwnUi, podIcon, uiRoot } from './ui';

/**
 * Translation on every page: a small button next to selected text (or Shift
 * right after selecting), a bubble with the result, and whole-page translation
 * on request. Nothing is created until the user selects text.
 */

const MAX_SELECTION = 5000;
const EDITABLE = 'input, textarea, [contenteditable]:not([contenteditable="false"])';

const guard = globalThis as { __webpodTranslate?: boolean };
if (!guard.__webpodTranslate && window.top === window) {
  guard.__webpodTranslate = true;

  let settings: TranslateSettings = translateStore.defaults;
  let icon: HTMLElement | null = null;
  let bubble: HTMLElement | null = null;
  let pill: HTMLElement | null = null;
  const page = new PageTranslator();

  const selectionInfo = () => {
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString().trim();
    if (!text || text.length > MAX_SELECTION) return null;
    const anchor = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
    if (!anchor || anchor.closest(EDITABLE) || isOwnUi(anchor)) return null;
    const rects = sel.getRangeAt(0).getClientRects();
    const rect = rects[rects.length - 1] ?? sel.getRangeAt(0).getBoundingClientRect();
    return { text, rect };
  };

  const enabledHere = () => settings.enabled && !settings.excluded.includes(location.hostname);

  function hideIcon() {
    icon?.remove();
    icon = null;
  }

  function hideBubble() {
    bubble?.remove();
    bubble = null;
  }

  function showIcon(rect: DOMRect) {
    hideIcon();
    icon = el('button', { className: 'icon', title: 'ترجمه با وب‌پاد', type: 'button' }, podIcon());
    icon.style.left = `${Math.min(rect.right + scrollX + 4, scrollX + innerWidth - 36)}px`;
    icon.style.top = `${rect.bottom + scrollY + 6}px`;
    icon.addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection
    icon.addEventListener('click', () => {
      const info = selectionInfo();
      hideIcon();
      if (info) void translateSelection(info.text, info.rect);
    });
    uiRoot().append(icon);
  }

  async function translateSelection(text: string, rect: DOMRect) {
    hideBubble();
    const head = el('div', { className: 'head' }, el('span', {}, 'وب‌پاد'));
    const body = el('div', { className: 'body muted' }, el('span', { className: 'spin' }), 'در حال ترجمه…');
    const actions = el('div', { className: 'actions' });
    const close = el('button', { className: 'ghost', type: 'button', textContent: 'بستن' });
    close.addEventListener('click', hideBubble);
    bubble = el('div', { className: 'bubble', role: 'dialog' }, head, body, actions);
    const width = Math.min(360, innerWidth - 24);
    bubble.style.left = `${Math.max(scrollX + 12, Math.min(rect.left + scrollX, scrollX + innerWidth - width - 12))}px`;
    bubble.style.top = `${rect.bottom + scrollY + 8}px`;
    uiRoot().append(bubble);
    const current = bubble;

    try {
      const res = await call('translate', { texts: [text], remember: true });
      if (bubble !== current) return;
      const result = res.texts[0] ?? '';
      head.firstChild!.textContent = `${languageName(res.source)} ← ${languageName(res.target)}`;
      body.className = 'body';
      body.textContent = result;
      body.dir = 'auto';

      const copy = el('button', { className: 'ghost', type: 'button', textContent: 'کپی' });
      copy.addEventListener('click', () => {
        void navigator.clipboard.writeText(result).then(() => (copy.textContent = 'کپی شد'));
      });
      const speak = el('button', { className: 'ghost', type: 'button', textContent: 'شنیدن متن اصلی' });
      speak.addEventListener('click', () => {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = res.source;
        speechSynthesis.speak(u);
      });
      actions.append(copy, speak, close);

      // Single words get dictionary senses when the service has them.
      if (/^\p{L}[\p{L}'-]*$/u.test(text) && text.length < 40 && res.provider === 'google') {
        const { entries } = await call('dictionary', { word: text, source: res.source, target: res.target });
        if (entries.length && bubble === current) {
          const dict = el('div', { className: 'dict', dir: 'auto' });
          for (const e of entries) dict.append(el('div', {}, el('b', { textContent: `${e.pos}: ` }), e.terms.join('، ')));
          body.append(dict);
        }
      }
    } catch (err) {
      if (bubble !== current) return;
      body.textContent = err instanceof Error ? err.message : String(err);
      actions.append(close);
    }
  }

  function showPill(message: string, withRestore: boolean) {
    pill?.remove();
    const restore = el('button', { className: 'ghost', type: 'button', textContent: 'نمایش متن اصلی' });
    restore.addEventListener('click', restorePage);
    const close = el('button', { className: 'ghost', type: 'button', textContent: '×', title: 'بستن' });
    close.addEventListener('click', () => {
      pill?.remove();
      pill = null;
    });
    pill = el('div', { className: 'pill', role: 'status' }, el('span', { textContent: message }), ...(withRestore ? [restore] : []), close);
    uiRoot().append(pill);
  }

  function translatePage() {
    if (page.isActive) return;
    page.onError = (msg) => showPill(msg, true);
    page.start(settings.target);
    showPill(`این صفحه به ${languageName(settings.target)} ترجمه می‌شود`, true);
  }

  /** Translate a part of the page the user picked (marked by the picker). */
  function translateElement() {
    const el = document.querySelector('[data-wp-pick-target]');
    el?.removeAttribute('data-wp-pick-target');
    if (!el) return;
    page.stop();
    page.onError = (msg) => showPill(msg, true);
    page.start(settings.target, el);
    showPill(`این بخش به ${languageName(settings.target)} ترجمه می‌شود`, true);
  }

  /**
   * Translate what is written in the focused text field, in place, before it
   * is sent: into the "write in" language, or back into the reading language
   * when the text is already in it.
   */
  async function translateField() {
    const field = focusedField();
    if (!field) return showPill('اول روی یک کادر متن کلیک کنید.', false);
    const text = takeText(field);
    if (!text.trim()) return showPill('کادر متن خالی است.', false);
    showPill('در حال ترجمه‌ی نوشته…', false);
    try {
      let res = await call('translate', { texts: [text], source: 'auto', target: settings.fieldTarget, remember: true });
      if (res.source.split('-')[0] === settings.fieldTarget.split('-')[0] && settings.target !== settings.fieldTarget) {
        res = await call('translate', { texts: [text], source: 'auto', target: settings.target, remember: true });
      }
      const result = res.texts[0];
      if (!result) return;
      // Select the same text again if the selection moved while waiting.
      if (takeText(field) !== text) {
        pill?.remove();
        return showPill('متن کادر عوض شد؛ دوباره امتحان کنید.', false);
      }
      insertText(result);
      showPill(`نوشته به ${languageName(res.target)} ترجمه شد. با Ctrl + Z برمی‌گردد.`, false);
      setTimeout(() => pill?.remove(), 4000);
    } catch (err) {
      showPill(err instanceof Error ? err.message : String(err), false);
    }
  }

  function restorePage() {
    page.stop();
    pill?.remove();
    pill = null;
  }

  // ── events ────────────────────────────────────────────────────────────────

  let lastSelectAt = 0;
  document.addEventListener(
    'mouseup',
    (e) => {
      if (!enabledHere() || isOwnUi(e.target) || e.button !== 0) return;
      setTimeout(() => {
        const info = selectionInfo();
        if (!info) return;
        lastSelectAt = Date.now();
        if (settings.selectionIcon) showIcon(info.rect);
      }, 0);
    },
    true,
  );

  document.addEventListener(
    'mousedown',
    (e) => {
      if (isOwnUi(e.target)) return;
      hideIcon();
      hideBubble();
    },
    true,
  );

  // Double-click a word: its meaning right away.
  document.addEventListener(
    'dblclick',
    (e) => {
      if (!enabledHere() || !settings.dblclick || isOwnUi(e.target)) return;
      setTimeout(() => {
        const info = selectionInfo();
        if (!info || !/^\p{L}[\p{L}'’-]*$/u.test(info.text) || info.text.length > 40) return;
        hideIcon();
        void translateSelection(info.text, info.rect);
      }, 0);
    },
    true,
  );

  // Shift alone, shortly after a selection: translate it.
  let shiftDown = false;
  document.addEventListener(
    'keydown',
    (e) => {
      shiftDown = e.key === 'Shift' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey;
      if (e.key === 'Escape') {
        hideIcon();
        hideBubble();
      }
    },
    true,
  );
  document.addEventListener(
    'keyup',
    (e) => {
      if (e.key !== 'Shift' || !shiftDown) return;
      shiftDown = false;
      if (!enabledHere() || !settings.shiftTrigger || Date.now() - lastSelectAt > 10_000) return;
      const info = selectionInfo();
      if (info) {
        hideIcon();
        void translateSelection(info.text, info.rect);
      }
    },
    true,
  );

  ext.runtime.onMessage.addListener((msg: TabCommand, _sender, reply) => {
    if (!msg?.type?.startsWith('translate:')) return;
    reply(true);
    if (msg.type === 'translate:selection') {
      const info = selectionInfo();
      if (info) void translateSelection(info.text, info.rect);
    } else if (msg.type === 'translate:page') {
      translatePage();
    } else if (msg.type === 'translate:restore') {
      restorePage();
    } else if (msg.type === 'translate:field') {
      void translateField();
    } else if (msg.type === 'translate:element') {
      translateElement();
    }
  });

  void translateStore.load().then((s) => (settings = s));
  translateStore.watch((s) => (settings = s));
}
