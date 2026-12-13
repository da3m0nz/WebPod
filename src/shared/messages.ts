import type { ProviderId } from './settings';

export type CaptureMode = 'region' | 'visible' | 'page';

/** Messages exchanged between extension contexts. Every request has a typed reply. */
export interface Requests {
  'rtl:state': { req: { active: boolean }; res: void };
  translate: {
    req: { texts: string[]; html?: boolean; source?: string; target?: string; provider?: ProviderId };
    res: { texts: string[]; source: string; target: string; provider: ProviderId };
  };
  dictionary: { req: { word: string; source: string; target: string }; res: { entries: { pos: string; terms: string[] }[] } };
  capture: { req: { mode: CaptureMode; tabId?: number }; res: void };
}

export type RequestType = keyof Requests;
export type Request<K extends RequestType = RequestType> = { type: K } & Requests[K]['req'];
export type Reply<K extends RequestType> = { ok: true; data: Requests[K]['res'] } | { ok: false; error: string };

/** Commands the background sends to a tab's content scripts. */
export type TabCommand = { type: 'translate:selection' } | { type: 'translate:page' } | { type: 'translate:restore' };
