import { notify } from '@/shared/browser';
import { CustomFace, isCustomFont } from '@/shared/custom-fonts';
import type { Request } from '@/shared/messages';
import { fontStore, rtlStore, type FontSettings, type RtlSettings } from '@/shared/settings';
import { setCleanCopy } from './copy';
import { RtlEngine } from './engine';
import { CHAT_FAMILY } from './styles';
import { extendBlocks } from './attrs';
import { SITES, siteKeyFor, urlMatchesPatterns } from './sites';

/** Content-script entry for the RTL module. Runs on the built-in sites and the user's own sites. */
const guard = globalThis as { __webpodRtl?: boolean };
if (!guard.__webpodRtl) {
  guard.__webpodRtl = true;

  const site = siteKeyFor(location.href);
  if (site) extendBlocks(SITES[site]?.blocks);
  const engine = new RtlEngine(site);

  const isOn = (s: RtlSettings) =>
    s.enabled && (site ? s.sites[site] !== false : urlMatchesPatterns(location.href, s.customSites));

  const custom = new CustomFace(CHAT_FAMILY);
  // A font chosen for this site in the font settings also applies to right-to-left text.
  let siteFont: FontSettings['sites'][string] | undefined;
  let last: RtlSettings | null = null;
  const apply = (raw: RtlSettings) => {
    last = raw;
    const s = siteFont ? { ...raw, font: siteFont.font } : raw;
    const on = isOn(s);
    engine.apply(s, on);
    void custom.use(on && s.fontEnabled && isCustomFont(s.font) ? s.font : null);
    setCleanCopy(on && s.cleanCopy);
    notify({ type: 'rtl:state', active: on } satisfies Request<'rtl:state'>);
  };

  const host = location.hostname;
  const onFonts = (f: FontSettings) => {
    const next = f.sites[host];
    if (next?.font === siteFont?.font) return;
    siteFont = next;
    if (last) apply(last);
  };
  void fontStore.load().then((f) => {
    siteFont = f.sites[host];
    return rtlStore.load();
  }).then(apply);
  fontStore.watch(onFonts);
  rtlStore.watch(apply);
}
