import type { Issue, IssueKind } from '@/modules/write/check';
import { ext } from '@/shared/browser';
import type { RewriteTone } from '@/shared/messages';
import { writeStore } from '@/shared/settings';
import { complete } from './assist';

/**
 * Writing assistant, the online parts. LanguageTool's public service checks
 * spelling and grammar in English and other languages, only once the user
 * has turned it on (and the browser has granted its host). Rewriting uses the
 * user's own Gemini or OpenAI-compatible key, only when they press a button.
 */

export const LANGUAGETOOL = 'https://api.languagetool.org/*';
const LT_URL = 'https://api.languagetool.org/v2/check';
/** The public service takes up to 20 KB a request. */
const LT_MAX = 18_000;

interface LtMatch {
  message: string;
  shortMessage?: string;
  offset: number;
  length: number;
  replacements: { value: string }[];
  rule: { id: string; issueType?: string; category?: { id?: string } };
}

const KINDS: Record<string, [IssueKind, string]> = {
  misspelling: ['spelling', 'املا'],
  typographical: ['punctuation', 'نشانه‌گذاری'],
  whitespace: ['punctuation', 'فاصله'],
  duplication: ['grammar', 'تکرار'],
  style: ['style', 'سبک'],
  'locale-violation': ['style', 'گونه‌ی زبان'],
  grammar: ['grammar', 'دستور زبان'],
};

const cache = new Map<string, Issue[]>();

export async function checkOnline(text: string): Promise<Issue[]> {
  const s = await writeStore.load();
  if (!s.languageTool || !text.trim()) return [];
  if (!(await ext.permissions.contains({ origins: [LANGUAGETOOL] }))) throw new Error('اجازه‌ی LanguageTool داده نشده است. از تنظیمات دوباره روشنش کنید.');
  const body = text.slice(0, LT_MAX);
  const hit = cache.get(body);
  if (hit) return hit;
  let res: Response;
  try {
    res = await fetch(LT_URL, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ text: body, language: 'auto', motherTongue: 'fa' }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error('اتصال به LanguageTool برقرار نشد.');
  }
  if (res.status === 429) throw new Error('LanguageTool فعلاً درخواست بیشتری نمی‌پذیرد. کمی بعد دوباره امتحان کنید.');
  if (!res.ok) throw new Error(`LanguageTool خطا داد (${res.status}).`);
  const data = (await res.json()) as { matches?: LtMatch[] };
  const issues = (data.matches ?? []).map((m): Issue => {
    const [kind, title] = KINDS[m.rule.issueType ?? ''] ?? ['grammar', 'پیشنهاد'];
    return {
      start: m.offset,
      end: m.offset + m.length,
      kind,
      rule: `lt:${m.rule.id}`,
      title,
      note: m.message,
      fixes: m.replacements.slice(0, 4).map((r) => r.value),
    };
  });
  if (cache.size > 30) cache.delete(cache.keys().next().value!);
  cache.set(body, issues);
  return issues;
}

const TONES: Record<RewriteTone, string> = {
  fix: 'Correct spelling, grammar and punctuation only. Keep the wording, meaning and tone.',
  clear: 'Rewrite it to read more clearly and smoothly. Keep the meaning and roughly the same length.',
  formal: 'Rewrite it in a polite, formal register suitable for work or official letters.',
  friendly: 'Rewrite it in a warm, friendly, natural register.',
  shorter: 'Rewrite it more concisely, keeping every key point.',
};

export async function rewrite(text: string, tone: RewriteTone): Promise<{ text: string }> {
  const source = text.trim();
  if (!source) throw new Error('متنی برای بازنویسی نیست.');
  if (source.length > 12_000) throw new Error('متن برای بازنویسی خیلی بلند است؛ بخشی از آن را انتخاب کنید.');
  const system = [
    'You are a careful editor. The user gives you a text they wrote. ' + TONES[tone],
    'Answer in the same language as the text. For Persian, follow the Academy of Persian Language and Literature style: half-spaces (ZWNJ) in words like «می‌روم» and «کتاب‌ها», Persian ی and ک, Persian punctuation (، ؛ ؟ «»).',
    'Reply with the rewritten text only: no quotes around it, no notes, no Markdown unless the text already uses it. Keep line breaks, names, numbers, links and emoji.',
  ].join('\n');
  const out = await complete(system, [{ role: 'user', text: source }]);
  return { text: out.replace(/^```\w*\n?|\n?```$/g, '').trim() };
}

/** A Persian postal address in English, for forms and parcels abroad. */
export async function addressEnglish(text: string, draft: string): Promise<{ text: string }> {
  const source = text.trim();
  if (!source) throw new Error('نشانی را بنویسید.');
  if (source.length > 1000) throw new Error('نشانی خیلی بلند است.');
  const system = [
    'You turn Iranian postal addresses written in Persian into English for international forms and shipping labels.',
    'Use the usual English order (unit, floor, number, alley, street, district, city, province, Iran, postal code last), common abbreviations (St., Blvd., Sq., Alley, No., Floor, Unit) and the usual English spelling of Iranian places (Tehran, Isfahan, Valiasr). Spell other names as Iranians would in Latin letters.',
    'Reply with the address on one line only, nothing else.',
  ].join('\n');
  const out = await complete(system, [{ role: 'user', text: `Address: ${source}\nA rule-based draft to improve: ${draft}` }]);
  return { text: out.split('\n').find((l) => l.trim())?.trim() ?? out.trim() };
}
