/**
 * Text fields on web pages: find the one being edited, read its selection (or
 * all of its text), and write a replacement the way typing would, through
 * execCommand('insertText'), so site editors (React, ProseMirror, …) see the
 * change and undo keeps working.
 */

export type Field = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

const TEXT_INPUT = /^(text|search|url|email)$/i;

export function fieldOf(target: EventTarget | null): Field | null {
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement) return TEXT_INPUT.test(target.type) ? target : null;
  if (target instanceof HTMLElement && target.isContentEditable) {
    // The editor's root, so "the whole field" means the whole editor.
    let root: HTMLElement = target;
    while (root.parentElement?.isContentEditable) root = root.parentElement;
    return root;
  }
  return null;
}

/** The field with keyboard focus, looking inside open shadow roots. */
export function focusedField(): Field | null {
  let el: Element | null = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return fieldOf(el);
}

export const insertText = (text: string) => document.execCommand('insertText', false, text);

const isPlain = (f: Field): f is HTMLInputElement | HTMLTextAreaElement =>
  f instanceof HTMLInputElement || f instanceof HTMLTextAreaElement;

/** Select the field's whole text when nothing is selected, and return the selected text. */
export function takeText(field: Field): string {
  field.focus();
  if (isPlain(field)) {
    if (field.selectionStart === field.selectionEnd) field.select();
    return field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0);
  }
  const sel = getSelection();
  if (!sel) return '';
  if (sel.isCollapsed || !sel.rangeCount || !field.contains(sel.anchorNode)) {
    const range = document.createRange();
    range.selectNodeContents(field);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  return sel.toString();
}

/** Replace the selection or whole text of a field with fix(text). Returns whether it changed. */
export function rewriteField(field: Field, fix: (s: string) => string): boolean {
  const text = takeText(field);
  const fixed = fix(text);
  if (!text || fixed === text) return false;
  insertText(fixed);
  return true;
}

/** The text just before the caret, up to `count` characters (empty with a selection). */
export function beforeCaret(field: Field, count = 8): string {
  if (isPlain(field)) {
    const end = field.selectionStart ?? 0;
    if (end !== field.selectionEnd) return '';
    return field.value.slice(Math.max(0, end - count), end);
  }
  const sel = getSelection();
  if (!sel?.rangeCount || !sel.isCollapsed) return '';
  const { startContainer, startOffset } = sel.getRangeAt(0);
  return startContainer.nodeType === Node.TEXT_NODE ? (startContainer.textContent ?? '').slice(Math.max(0, startOffset - count), startOffset) : '';
}
