/** DOM markers WebPod writes. Everything it changes carries one, so teardown is exact. */
export const MARK = 'data-wp'; // 'rtl' | 'ltr' | 'ltr-mixed'
export const RUN = 'data-wp-run'; // span wrapping a Latin run inside RTL prose
export const BOX = 'data-wp-box'; // list/table flipped as a whole
export const DIR = 'data-wp-dir'; // editable we gave dir="auto"
export const ALIGN = 'data-wp-align'; // 'center': the site centered it, keep it centered
/** On <html> while clean copy is active; read by the page-world clipboard wrapper. */
export const COPY_FLAG = 'data-wp-copy';

/** Elements whose text is classified. Wrappers first; nested blocks decide for themselves. */
export let BLOCKS = [
  'p', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'summary', 'figcaption',
  '[data-message-author-role]',
  'textarea', 'input[type="text"]', 'input[type="search"]',
  '[contenteditable]:not([contenteditable="false"])',
  '.markdown', '.prose', '.message-content', '.query-content', '.whitespace-pre-wrap',
  '.response-content-markdown', '.follow-up-text',
  '.qwen-markdown-paragraph', // Qwen paragraphs are divs
  '.paragraph', // Kimi paragraphs are divs
  'paragraph-element-view', 'heading-element-view', 'list-item-element-view', 'mat-card-content', // NotebookLM
].join(',');

/** Add a site's own block selectors (called once, before the engine starts). */
export function extendBlocks(selectors: string | undefined): void {
  if (selectors) BLOCKS += ',' + selectors;
}

export const EDITABLE =
  'textarea, input[type="text"], input[type="search"], [contenteditable]:not([contenteditable="false"])';

/**
 * Site chrome: sidebars, menus, top bars, tabs and buttons. Their rows are flex layouts,
 * and flipping their direction moves icons and hides menu buttons, so only the
 * page's content is classified. Text fields inside them still get dir="auto".
 */
export const CHROME = [
  'nav', 'aside', 'button', 'menu', '[role="contentinfo"]',
  '[role="navigation"]', '[role="menu"]', '[role="menubar"]', '[role="menuitem"]', '[role="tablist"]',
  '[role="tab"]', '[role="toolbar"]', '[role="listbox"]', '[role="option"]', '[role="button"]', '[role="banner"]',
].join(',');

/** Never rewrite inside these. */
export const SKIP = `pre, code, ${EDITABLE}, [${RUN}]`;
