import { notify } from '@/shared/browser';
import type { Request } from '@/shared/messages';
import { rtlStore, type RtlSettings } from '@/shared/settings';
import { setCleanCopy } from './copy';
import { RtlEngine } from './engine';
import { siteKeyFor, urlMatchesPatterns } from './sites';

/** Content-script entry for the RTL module. Runs on known AI sites and the user's custom sites. */
const guard = globalThis as { __webpodRtl?: boolean };
if (!guard.__webpodRtl) {
  guard.__webpodRtl = true;

  const site = siteKeyFor(location.hostname);
  const engine = new RtlEngine(site);

  const isOn = (s: RtlSettings) =>
    s.enabled && (site ? s.sites[site] !== false : urlMatchesPatterns(location.href, s.customSites));

  const apply = (s: RtlSettings) => {
    const on = isOn(s);
    engine.apply(s, on);
    setCleanCopy(on && s.cleanCopy);
    notify({ type: 'rtl:state', active: on } satisfies Request<'rtl:state'>);
  };

  void rtlStore.load().then(apply);
  rtlStore.watch(apply);
}
