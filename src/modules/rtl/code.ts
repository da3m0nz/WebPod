/**
 * Code detection: code blocks stay LTR even when they contain Persian strings.
 * Every strong pattern needs code-shaped context (a paren, assignment, brace…),
 * because bare keywords ("If", "Return", "For example") are ordinary English.
 */
const STRONG = [
  /(^|\n)[ \t]*#include\b/,
  /(^|\n)#!/,
  /(^|\n)[ \t]*\/\/[ \t]*\S/,
  /(^|\n)[ \t]*(const|let|var)\s+[A-Za-z_$][\w$]*\s*[=:]/,
  /(^|\n)[ \t]*(function|def|fn|func)\s+[A-Za-z_$][\w$]*\s*\(/,
  /(^|\n)[ \t]*(async\s+)?function\s*\(/,
  /(^|\n)[ \t]*(class|struct|enum|interface|trait|impl|namespace)\s+[A-Za-z_$][\w$]*[^\n{]{0,40}\{/,
  /(^|\n)[ \t]*from\s+[\w.]+\s+import\s+/,
  /(^|\n)[ \t]*import\s+[{*]/,
  /(^|\n)[ \t]*import\s+[\w{}$,.*\s]+\s+from\s+['"]/,
  /(^|\n)[ \t]*export\s+(default|const|let|var|function|class|\{)/,
  /(^|\n)[ \t]*(public|private|protected|static)\s+[\w<>[\],\s]+\s+[A-Za-z_$][\w$]*\s*\(/,
  /(^|\n)[ \t]*(if|for|while|switch|catch|elif|except)\s*\(/,
  /(^|\n)[ \t]*(else|try|do|finally)\s*\{/,
  /(^|\n)[ \t]*(elif|else|except|finally|try)\b[^\n]*:[ \t]*(\n|$)/,
  /(^|\n)[ \t]*return\b[^\n]*;/,
  /(^|\n)[ \t]*(throw|raise)\s+[A-Za-z_$][\w$]*\s*[({]/,
  /\brequire\s*\(\s*['"]/,
  /\b(console\.log|System\.out\.print|printf|println|fmt\.Print)\s*\(/,
  /<\/(div|span|p|a|ul|ol|li|table|tr|td|th|h[1-6]|section|article|header|footer|nav|script|style|code|pre|em|strong|body|html|head|button|form|label|select|option|textarea)>/i,
  /<(div|span|p|a|ul|ol|li|table|tr|td|th|h[1-6]|img|br|hr|input|button|form|section|article|header|footer|nav|script|style|code|pre|em|strong|body|html|head|meta|link|label|select|option|textarea)(\s[^<>]*)?\/?>/i,
  // Case-sensitive: lowercase "update … where" is more likely English prose.
  /\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[\s\S]{0,120}?\b(FROM|SET|VALUES|WHERE)\b/,
];

const WEAK_OPERATORS = /=>|->|::|&&|\|\||===|!==/g;

/** Real open/close pairs, so two one-word "{asides}" don't look like nested code. */
function bracePairs(text: string): number {
  let pairs = 0;
  let depth = 0;
  for (const ch of text) {
    if (ch === '{') depth++;
    else if (ch === '}' && depth > 0) {
      depth--;
      pairs++;
    }
  }
  return pairs;
}

export function looksLikeCode(text: string): boolean {
  if (STRONG.some((re) => re.test(text))) return true;
  if (/\/\*[\s\S]*\*\//.test(text)) return true;
  const semicolons = text.match(/;/g)?.length ?? 0;
  const operators = text.match(WEAK_OPERATORS)?.length ?? 0;
  const braces = bracePairs(text);
  return (
    semicolons >= 2 || operators >= 2 || braces >= 3 || (braces >= 2 && semicolons + operators >= 1)
  );
}

/** Highlighter classes or language attributes on a <pre>/<code>. */
export function hasCodeAttrs(el: Element): boolean {
  const probe = el.matches('code') ? el : (el.querySelector(':scope > code') ?? el);
  const cls = typeof probe.className === 'string' ? probe.className : '';
  return (
    /(^|\s)(language-|lang-|hljs|highlight|shiki|prism|token|code-?block)/i.test(cls) ||
    probe.hasAttribute('data-language') ||
    probe.hasAttribute('data-lang') ||
    probe.hasAttribute('data-code-lang')
  );
}
