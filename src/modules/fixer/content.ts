import { ext } from '@/shared/browser';
import { beforeCaret, fieldOf, focusedField, insertText, rewriteField } from '@/shared/field';
import type { TabCommand } from '@/shared/messages';
import { fixerStore, type FixerSettings } from '@/shared/settings';
import { fixArabic, smartFix, swapLayout, ZWNJ } from './text';

/**
 * Persian text fixer in text fields. While typing: Arabic ي/ك become Persian
 * ی/ک, and «می »/«نمی » get a half-space. On demand (shortcut or menu): tidy
 * the selection or the whole field, or re-type text from the wrong layout.
 * Edits go through execCommand('insertText'), so the page's editor (React,
 * ProseMirror, …) sees normal typing and undo keeps working.
 */

let settings: FixerSettings = fixerStore.defaults as FixerSettings;

function onBeforeInput(e: InputEvent): void {
  if (!settings.enabled || e.inputType !== 'insertText' || !e.data || e.isComposing) return;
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

function run(mode: 'tidy' | 'layout'): void {
  const field = focusedField();
  if (field) rewriteField(field, mode === 'layout' ? (s) => swapLayout(s) : smartFix);
}

void fixerStore.load().then((s) => (settings = s));
fixerStore.watch((s) => (settings = s));

document.addEventListener('beforeinput', onBeforeInput as EventListener, true);
ext.runtime.onMessage.addListener((msg: TabCommand) => {
  if (msg?.type === 'fixer:run' && settings.enabled) run(msg.mode);
});
