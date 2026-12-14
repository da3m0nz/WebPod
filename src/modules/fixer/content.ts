import { ext } from '@/shared/browser';
import { beforeCaret, fieldOf, focusedField, insertText, rewriteField } from '@/shared/field';
import type { TabCommand } from '@/shared/messages';
import { fixerStore, type FixerSettings } from '@/shared/settings';
import { setIdChip } from './idchip';
import { fixArabic, latinDigits, smartFix, swapLayout, wantsDigits, ZWNJ } from './text';

/**
 * Persian text fixer in text fields. While typing: Arabic ي/ك become Persian
 * ی/ک, and «می »/«نمی » get a half-space. In number, phone and code fields,
 * Persian digits become 0–9 as they are typed or pasted, since many sites
 * refuse ۰۹۱۲. On demand (shortcut or menu): tidy
 * the selection or the whole field, or re-type text from the wrong layout.
 * Edits go through execCommand('insertText'), so the page's editor (React,
 * ProseMirror, …) sees normal typing and undo keeps working.
 */

let settings: FixerSettings = fixerStore.defaults as FixerSettings;

const PERSIAN_DIGIT = /[\u06f0-\u06f9\u0660-\u0669]/;

/** The input under the event, when it wants digits and digit fixing is on. */
function digitField(target: EventTarget | null): HTMLInputElement | null {
  if (!settings.enabled || !settings.latinDigits) return null;
  return target instanceof HTMLInputElement && wantsDigits(target) ? target : null;
}

function onBeforeInput(e: InputEvent): void {
  if (!settings.enabled || e.inputType !== 'insertText' || !e.data || e.isComposing) return;
  if (PERSIAN_DIGIT.test(e.data) && digitField(e.target)) {
    e.preventDefault();
    insertText(latinDigits(e.data));
    return;
  }
  const field = fieldOf(e.target);
  if (!field) return;
  // Space after a word-initial «می»/«نمی» → half-space.
  if (settings.autoZwnj && e.data === ' ' && /(?:^|[^آ-یپچژکگ‌])ن?می$/.test(beforeCaret(field))) {
    e.preventDefault();
    insertText(ZWNJ);
    return;
  }
  if (settings.arabicLetters && /[يىك]/.test(e.data)) {
    e.preventDefault();
    insertText(fixArabic(e.data));
  }
}

function onPaste(e: ClipboardEvent): void {
  const text = e.clipboardData?.getData('text/plain');
  if (!text || !PERSIAN_DIGIT.test(text) || !digitField(e.target)) return;
  e.preventDefault();
  insertText(latinDigits(text));
}

function run(mode: 'tidy' | 'layout'): void {
  const field = focusedField();
  if (field) rewriteField(field, mode === 'layout' ? (s) => swapLayout(s) : smartFix);
}

function apply(s: FixerSettings): void {
  settings = s;
  setIdChip(s.enabled && s.checkIds);
}

void fixerStore.load().then(apply);
fixerStore.watch(apply);

document.addEventListener('beforeinput', onBeforeInput as EventListener, true);
document.addEventListener('paste', onPaste, true);
ext.runtime.onMessage.addListener((msg: TabCommand) => {
  if (msg?.type === 'fixer:run' && settings.enabled) run(msg.mode);
});
