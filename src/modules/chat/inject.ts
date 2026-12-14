import { cleanFragment } from '@/modules/rtl/copy';
import { RTL_RE } from '@/shared/text';

/**
 * Chat export, injected on demand: reads the conversation on the open AI
 * chat page and leaves it on `window.__webpodChat` as clean, direction-aware
 * HTML plus Markdown. The background turns it into a file.
 */

interface Turn {
  role: 'user' | 'assistant';
  html: string;
  markdown: string;
}

const SITES: { host: RegExp; turns: string; role: (el: Element) => Turn['role'] }[] = [
  {
    host: /chatgpt\.com$/,
    turns: '[data-message-author-role]',
    role: (el) => (el.getAttribute('data-message-author-role') === 'user' ? 'user' : 'assistant'),
  },
  {
    host: /claude\.ai$/,
    turns: '[data-testid="user-message"], .font-claude-response, .font-claude-message',
    role: (el) => (el.matches('[data-testid="user-message"]') ? 'user' : 'assistant'),
  },
  { host: /gemini\.google\.com$/, turns: 'user-query, model-response', role: (el) => (el.localName === 'user-query' ? 'user' : 'assistant') },
  {
    host: /deepseek\.com$/,
    turns: '.ds-message',
    role: (el) => (el.closest('[class*="user"]') || !el.querySelector('.ds-markdown') ? 'user' : 'assistant'),
  },
  {
    host: /grok\.com$/,
    turns: '.message-bubble',
    role: (el) => (el.closest('.items-end') ? 'user' : 'assistant'),
  },
  {
    host: /perplexity\.ai$/,
    turns: '.group\\/query, [id^="markdown-content"]',
    role: (el) => (el.matches('[id^="markdown-content"]') ? 'assistant' : 'user'),
  },
  {
    host: /chat\.mistral\.ai$/,
    turns: '[data-message-author-role]',
    role: (el) => (el.getAttribute('data-message-author-role') === 'user' ? 'user' : 'assistant'),
  },
];

/** Element → Markdown, enough for chat answers: headings, lists, code, tables, quotes, links. */
function toMarkdown(node: Node, depth = 0): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ');
  if (!(node instanceof Element)) return '';
  const kids = () => [...node.childNodes].map((c) => toMarkdown(c, depth)).join('');
  const tag = node.localName;
  switch (tag) {
    case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
      return `\n\n${'#'.repeat(Number(tag[1]))} ${kids().trim()}\n\n`;
    case 'p': return `\n\n${kids().trim()}\n\n`;
    case 'br': return '  \n';
    case 'hr': return '\n\n---\n\n';
    case 'strong': case 'b': return `**${kids()}**`;
    case 'em': case 'i': return `*${kids()}*`;
    case 'del': case 's': return `~~${kids()}~~`;
    case 'a': return `[${kids()}](${node.getAttribute('href') ?? ''})`;
    case 'code': return node.closest('pre') ? node.textContent ?? '' : `\`${node.textContent}\``;
    case 'pre': {
      const lang = node.querySelector('code')?.className.match(/language-([\w-]+)/)?.[1] ?? '';
      return `\n\n\`\`\`${lang}\n${(node.querySelector('code') ?? node).textContent?.replace(/\n$/, '')}\n\`\`\`\n\n`;
    }
    case 'blockquote': return `\n\n${kids().trim().split('\n').map((l) => `> ${l}`).join('\n')}\n\n`;
    case 'ul': case 'ol': {
      const items = [...node.children].filter((c) => c.localName === 'li');
      const pad = '  '.repeat(depth);
      const lines = items.map((li, i) => {
        const marker = tag === 'ol' ? `${i + 1}.` : '-';
        const body = [...li.childNodes].map((c) => toMarkdown(c, depth + 1)).join('').trim().replace(/\n{2,}/g, '\n');
        return `${pad}${marker} ${body}`;
      });
      return `\n${depth ? '' : '\n'}${lines.join('\n')}\n${depth ? '' : '\n'}`;
    }
    case 'table': {
      const rows = [...node.querySelectorAll('tr')].map((tr) =>
        `| ${[...tr.children].map((c) => toMarkdown(c).trim().replace(/\|/g, '\\|')).join(' | ')} |`);
      if (!rows.length) return '';
      const cols = node.querySelector('tr')?.children.length ?? 1;
      rows.splice(1, 0, `|${' --- |'.repeat(cols)}`);
      return `\n\n${rows.join('\n')}\n\n`;
    }
    case 'button': case 'svg': case 'style': case 'script': return '';
    default: return kids();
  }
}

function collect(): { title: string; turns: Turn[] } {
  const site = SITES.find((s) => s.host.test(location.hostname));
  let els = site ? [...document.querySelectorAll(site.turns)] : [];
  // Keep only the outermost match (some selectors match nested parts).
  els = els.filter((el) => !els.some((o) => o !== el && o.contains(el)));
  const turns: Turn[] = [];
  const source = els.length ? els : [document.querySelector('main') ?? document.body];
  for (const el of source) {
    const clone = el.cloneNode(true) as HTMLElement;
    cleanFragment(clone);
    const markdown = toMarkdown(el).replace(/\n{3,}/g, '\n\n').trim();
    if (!markdown) continue;
    turns.push({ role: site && els.length ? site.role(el) : 'assistant', html: clone.innerHTML, markdown });
  }
  const title = document.title.replace(/\s*[-|·–]\s*(ChatGPT|Claude|Gemini|DeepSeek|Grok|Perplexity|Le Chat).*$/i, '').trim() || 'گفتگو';
  return { title, turns };
}

const NAMES = { user: 'شما', assistant: 'دستیار' };

function build(): { title: string; markdown: string; html: string; rtl: boolean } {
  const { title, turns } = collect();
  const markdown = `# ${title}\n\n` + turns.map((t) => `### ${NAMES[t.role]}\n\n${t.markdown}`).join('\n\n---\n\n') + '\n';
  const rtl = RTL_RE.test(turns.map((t) => t.markdown).join(' ').slice(0, 4000));
  const body = turns
    .map((t) => `<section class="turn ${t.role}"><h3>${NAMES[t.role]}</h3><div class="body">${t.html}</div></section>`)
    .join('\n');
  return { title, markdown, html: body, rtl };
}

(window as unknown as { __webpodChat: typeof build }).__webpodChat = build;
