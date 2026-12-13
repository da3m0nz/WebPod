import { ext } from '@/shared/browser';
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

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

const TEXT_INPUT = /^(text|search|url|email)$/i;

function fieldOf(target: EventTarget | null): Field | null {
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement) return TEXT_INPUT.test(target.type) ? target : null;
  if (target instanceof HTMLElement && target.isContentEditable) return target;
  return null;
}

const insert = (text: string) => document.execCommand('insertText', false, text);

/** The text just before the caret, up to 8 characters. */
function beforeCaret(field: Field): string {
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    const end = field.selectionStart ?? 0;
    if (end !== field.selectionEnd) return '';
    return field.value.slice(Math.max(0, end - 8), end);
  }
  const sel = getSelection();
  if (!sel?.rangeCount || !sel.isCollapsed) return '';
  const { startContainer, startOffset } = sel.getRangeAt(0);
  return startContainer.nodeType === Node.TEXT_NODE ? (startContainer.textContent ?? '').slice(Math.max(0, startOffset - 8), startOffset) : '';
}

function onBeforeInput(e: InputEvent): void {
  if (!settings.enabled || e.inputType !== 'insertText' || !e.data || e.isComposing) return;
  const field = fieldOf(e.target);
  if (!field) return;
  // Space after a word-initial «می»/«نمی» → half-space.
  if (settings.autoZwnj && e.data === ' ' && /(?:^|[^آ-یپچژکگ‌])ن?می$/.test(beforeCaret(field))) {
    e.preventDefault();
    insert(ZWNJ);
    return;
  }
  if (settings.arabicLetters && /[يىك]/.test(e.data)) {
    e.preventDefault();
    insert(fixArabic(e.data));
  }
}

/** Replace the selection in a field, or the whole field when nothing is selected. */
function fixField(field: Field, fix: (s: string) => string): void {
  field.focus();
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    if (field.selectionStart === field.selectionEnd) field.select();
    const text = field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0);
    const fixed = fix(text);
    if (fixed !== text) insert(fixed);
    return;
  }
  const sel = getSelection();
  if (!sel) return;
  if (sel.isCollapsed) {
    const range = document.createRange();
    range.selectNodeContents(field);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  const text = sel.toString();
  const fixed = fix(text);
  if (fixed !== text) insert(fixed);
}

function run(mode: 'tidy' | 'layout'): void {
  const field = fieldOf(document.activeElement);
  if (!field) return;
  fixField(field, mode === 'layout' ? (s) => swapLayout(s) : smartFix);
}

void fixerStore.load().then((s) => (settings = s));
fixerStore.watch((s) => (settings = s));

document.addEventListener('beforeinput', onBeforeInput as EventListener, true);
ext.runtime.onMessage.addListener((msg: TabCommand) => {
  if (msg?.type === 'fixer:run' && settings.enabled) run(msg.mode);
});
