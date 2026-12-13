/**
 * Minimal Markdown → HTML for clipboard text from AI chats' copy buttons:
 * headings, paragraphs, lists (nested by indent), quotes, fenced code,
 * tables, rules, and inline bold/italic/strike/code/links. Output is plain
 * HTML; direction is added afterwards by cleanFragment.
 */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function inline(src: string): string {
  const codes: string[] = [];
  let s = esc(src).replace(/`([^`]+)`/g, (_, c: string) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => `<strong>${a ?? b}</strong>`)
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_(?!\s)(.+?)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => `<code>${codes[Number(i)]}</code>`);
}

const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const cells = (row: string) =>
  row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = line.match(/^\s*(```|~~~)/);
    if (fence) {
      flush();
      const body: string[] = [];
      while (++i < lines.length && !lines[i]!.trimStart().startsWith(fence[1]!)) body.push(lines[i]!);
      out.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*?)\s*#*$/);
    if (heading) {
      flush();
      out.push(`<h${heading[1]!.length}>${inline(heading[2]!)}</h${heading[1]!.length}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      out.push('<hr>');
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] ?? '')) {
      flush();
      const head = cells(line);
      i++;
      const rows: string[][] = [];
      while (i + 1 < lines.length && /^\s*\|.*\|\s*$/.test(lines[i + 1]!)) rows.push(cells(lines[++i]!));
      out.push(
        `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>` +
          rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('') +
          '</tbody></table>',
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      flush();
      const body: string[] = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]!); i++) body.push(lines[i]!.replace(/^\s*>\s?/, ''));
      i--;
      out.push(`<blockquote>${markdownToHtml(body.join('\n'))}</blockquote>`);
      continue;
    }
    if (LIST_RE.test(line)) {
      flush();
      const items: string[] = [];
      const kind = (l: string) => (/^\s*\d/.test(l) ? 'ol' : 'ul');
      const first = line;
      for (; i < lines.length; i++) {
        const l = lines[i]!;
        // A top-level item of the other list type starts a new list.
        if (items.length && LIST_RE.test(l) && indentOf(l) <= indentOf(first) && kind(l) !== kind(first)) break;
        if (LIST_RE.test(l) || (/^\s+\S/.test(l) && items.length)) items.push(l);
        else if (!l.trim() && LIST_RE.test(lines[i + 1] ?? '')) continue;
        else break;
      }
      i--;
      out.push(renderList(items));
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return out.join('\n');
}

const indentOf = (l: string) => l.match(/^\s*/)![0].replace(/\t/g, '    ').length;

/** Lists nest by indentation; continuation lines join their item. */
function renderList(lines: string[]): string {
  const base = indentOf(lines[0]!);
  const ordered = /^\s*\d/.test(lines[0]!);
  const items: { text: string; children: string[] }[] = [];
  for (const l of lines) {
    const m = l.match(LIST_RE);
    if (m && indentOf(l) <= base + 1) items.push({ text: m[3]!, children: [] });
    else if (items.length) {
      if (m) items.at(-1)!.children.push(l);
      else if (items.at(-1)!.children.length) items.at(-1)!.children.push(l);
      else items.at(-1)!.text += ' ' + l.trim();
    }
  }
  const tag = ordered ? 'ol' : 'ul';
  return `<${tag}>${items
    .map((it) => `<li>${inline(it.text)}${it.children.length ? renderList(it.children) : ''}</li>`)
    .join('')}</${tag}>`;
}
