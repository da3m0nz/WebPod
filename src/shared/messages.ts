import type { UsageSnapshot } from '@/modules/usage/parse';
import type { ProviderId, SummaryLength } from './settings';
import type { UpdateInfo } from './update';
import type { Issue } from '@/modules/write/check';

export type RewriteTone = 'fix' | 'clear' | 'formal' | 'friendly' | 'shorter';

export type CaptureMode = 'region' | 'visible' | 'page';

/** Messages exchanged between extension contexts. Every request has a typed reply. */
export interface Requests {
  /** The RTL fix's state in a tab; `auto`: the page is right to left already and left alone. */
  'rtl:state': { req: { active: boolean; auto?: boolean }; res: void };
  /** A bundled font's files, for a content script to build FontFace objects from bytes. */
  'font:bytes': { req: { font: string }; res: { faces: { b64: string; weight: string }[] } };
  translate: {
    /** `remember`: a translation the user asked for, kept in the history. */
    req: { texts: string[]; html?: boolean; source?: string; target?: string; provider?: ProviderId; remember?: boolean };
    res: { texts: string[]; source: string; target: string; provider: ProviderId };
  };
  dictionary: { req: { word: string; source: string; target: string }; res: { entries: { pos: string; terms: string[] }[] } };
  capture: { req: { mode: CaptureMode; tabId?: number }; res: void };
  /** A usage content script read a service's limits. */
  'usage:report': { req: { snapshot: UsageSnapshot }; res: void };
  /** Ask open AI tabs and the API-key services for fresh numbers. */
  'usage:refresh': { req: Record<string, never>; res: void };
  'chat:export': { req: { tabId: number; format: ChatFormat }; res: void };
  /** Pick a part of the page, to set it right to left or to translate it. */
  pick: { req: { tabId: number; mode: 'rtl' | 'translate' }; res: void };
  /** Put a saved prompt into the tab's text box; `inserted` is false when no box was found. */
  'prompt:insert': { req: { tabId: number; text: string }; res: { inserted: boolean } };
  /** Open the Persian find bar in a tab. */
  find: { req: { tabId: number }; res: void };
  /** Look for a newer release now (copies installed by hand only). */
  'update:check': { req: Record<string, never>; res: { info: UpdateInfo | null } };
  /** Page assistant: a summary of the tab's page, from the user's AI key. */
  'assist:summary': { req: { tabId: number; length?: SummaryLength }; res: { title: string; url: string; text: string } };
  /** Page assistant: an answer about the tab's page; `history` holds the earlier questions and answers. */
  'assist:ask': { req: { tabId: number; question: string; history: { role: 'user' | 'model'; text: string }[] }; res: { text: string } };
  /** Writing assistant: LanguageTool's issues for a text (only when the user turned it on). */
  'write:check': { req: { text: string }; res: { issues: Issue[] } };
  /** Writing assistant: the text rewritten by the user's AI key, in a tone. */
  'write:rewrite': { req: { text: string; tone: RewriteTone }; res: { text: string } };
  /** Tools page: a Persian address in English, written by the user's AI key from the address and a rule-based draft. */
  'address:english': { req: { text: string; draft: string }; res: { text: string } };
  /** Open the settings page at a section. */
  'options:open': { req: { section?: string }; res: void };
  /** Read and translate the text in an image (screenshot editor). */
  'image:translate': { req: { dataUrl: string; target?: string }; res: { original: string; translation: string; source: string; target: string } };
}

export type ChatFormat = 'md' | 'doc' | 'pdf';

export type RequestType = keyof Requests;
export type Request<K extends RequestType = RequestType> = { type: K } & Requests[K]['req'];
export type Reply<K extends RequestType> = { ok: true; data: Requests[K]['res'] } | { ok: false; error: string };

/** Commands the background sends to a tab's content scripts. */
export type TabCommand = { type: 'translate:selection' } | { type: 'translate:page' } | { type: 'translate:restore' }
  | { type: 'translate:field' }
  | { type: 'translate:element' }
  | { type: 'usage:refresh' }
  | { type: 'rtl:query' }
  | { type: 'fixer:run'; mode: 'tidy' | 'layout' }
  | { type: 'numbers:show'; text: string };
