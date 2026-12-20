import { ext, notify } from '@/shared/browser';
import type { Request } from '@/shared/messages';
import { PERSIAN_RANGE, siteFontStack } from '@/shared/fonts';
import { PageFace, whenText } from '@/shared/page-face';
import { fontStore, rtlStore, type FontSettings, type RtlSettings } from '@/shared/settings';
import { RTL_RE } from '@/shared/text';
import { setCleanCopy } from './copy';
import { RtlEngine } from './engine';
import { CHAT_FAMILY } from './styles';
import { extendBlocks } from './attrs';
import { patternFromUrl, SITES, siteKeyFor } from './sites';

/** Languages written right to left: a page in one of them is left alone unless the user turns its site on. */
const RTL_LANGS = new Set(['fa', 'ar', 'ur', 'ps', 'ckb', 'sd', 'ug', 'he', 'yi']);

function pageIsRtl(): boolean {
  const html = document.documentElement;
  const lang = (html.lang || '').toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LANGS.has(lang) || html.dir.toLowerCase() === 'rtl' || document.body?.dir.toLowerCase() === 'rtl';
}

/**
 * Content-script entry for the RTL module. Runs from document_start on the
 * built-in sites, the user's own sites, and every site in "everywhere" mode.
 */
const guard = globalThis as { __webpodRtl?: boolean };
if (!guard.__webpodRtl && /html/.test(document.contentType || 'text/html')) {
  guard.__webpodRtl = true;

  const site = siteKeyFor(location.href);
  const pattern = patternFromUrl(location.href);
  if (site) extendBlocks(SITES[site]?.blocks);
  const engine = new RtlEngine(site);

  /** On, plus whether the page was left alone because it is right to left already. */
  const stateOf = (s: RtlSettings): { on: boolean; auto: boolean } => {
    if (!s.enabled) return { on: false, auto: false };
    if (site) return { on: s.sites[site] !== false, auto: false };
    if (pattern && s.customSites.includes(pattern)) return { on: true, auto: false };
    if (!s.everywhere || !pattern || s.offSites.includes(pattern)) return { on: false, auto: false };
    const auto = pageIsRtl();
    return { on: !auto, auto };
  };

  // Built-in sites are chats and feeds full of Persian: start at once. Any
  // other page starts only once Persian or Arabic text shows up.
  let seen = site !== null;
  let stopWatch: (() => void) | null = null;

  const face = new PageFace(CHAT_FAMILY);
  // A font chosen for this site in the font settings also applies to right-to-left text.
  let siteFont: FontSettings['sites'][string] | undefined;
  // "Persian letters only" (font settings): Latin letters keep the site's font.
  let persianOnly = true;
  let last: RtlSettings | null = null;
  let state = { on: false, auto: false };

  const apply = (raw: RtlSettings) => {
    last = raw;
    const s = { ...raw, font: siteFont?.font ?? raw.font, latin: persianOnly ? siteFontStack() : undefined };
    state = stateOf(s);
    if (state.on && !seen && !stopWatch) {
      // Calls back at once (and applies) when the page already has the text.
      stopWatch = whenText(RTL_RE, () => {
        seen = true;
        if (last) apply(last);
      });
      if (seen) return;
    }
    const run = state.on && seen;
    engine.apply(s, run);
    void face.use(run && s.fontEnabled ? s.font : null, persianOnly ? PERSIAN_RANGE : undefined);
    setCleanCopy(run && s.cleanCopy);
    report();
  };

  const report = () => notify({ type: 'rtl:state', active: state.on, auto: state.auto } satisfies Request<'rtl:state'>);

  const host = location.hostname;
  const onFonts = (f: FontSettings) => {
    const next = f.sites[host];
    if (next?.font === siteFont?.font && f.persianOnly === persianOnly) return;
    siteFont = next;
    persianOnly = f.persianOnly;
    if (last) apply(last);
  };
  void fontStore.load().then((f) => {
    siteFont = f.sites[host];
    persianOnly = f.persianOnly;
    return rtlStore.load();
  }).then(apply);
  fontStore.watch(onFonts);
  rtlStore.watch(apply);

  // <body dir="rtl"> is known only once the body exists. Report again too: the
  // toolbar icon is reset when a page starts loading.
  document.addEventListener('DOMContentLoaded', () => {
    if (last) apply(last);
  }, { once: true });
  // The site's own font is known only once its styles have loaded.
  window.addEventListener('load', () => {
    if (last) apply(last);
  }, { once: true });

  ext.runtime.onMessage.addListener((msg: { type?: string }, _sender, reply) => {
    if (msg?.type === 'rtl:query') reply(state);
  });
}
