import { consented, safePath } from './analytics';

const MAX_AGE = 90 * 86400000;
const campaign = (value: string | null) => value && /^[a-zA-Z0-9 _.-]{1,80}$/.test(value) ? value : '';
const domain = (value: string) => { try { const host = new URL(value).hostname.toLowerCase(); return /^[a-z0-9.-]{1,100}$/.test(host) && host !== location.hostname ? host : ''; } catch { return ''; } };
export type Touch = { source: string; medium: string; campaign: string; content: string; term: string; landing: string; referrer: string; acquiredAt: number };
export type Attribution = { first?: Touch; latest?: Touch; clientId?: string; sessionId?: string };
export function readAttribution(): Attribution {
 if (!consented()) return {};
 try { const value = JSON.parse(localStorage.getItem('bb_attribution_v2') || '{}') as Attribution; const now = Date.now(); return value.first && now - value.first.acquiredAt <= MAX_AGE && value.first.acquiredAt <= now ? value : {}; } catch { return {}; }
}
export function captureAttribution() {
 if (!consented()) return;
 try {
  const query = new URLSearchParams(location.search);
  const touch: Touch = { source: campaign(query.get('utm_source')), medium: campaign(query.get('utm_medium')), campaign: campaign(query.get('utm_campaign')), content: campaign(query.get('utm_content')), term: campaign(query.get('utm_term')), landing: safePath(location.pathname), referrer: domain(document.referrer), acquiredAt: Date.now() };
  const current = readAttribution();
  const nonDirect = !!(touch.source || touch.referrer);
  const next: Attribution = { ...current, first: current.first || touch, latest: nonDirect ? touch : current.latest };
  const ga = document.cookie.match(/(?:^|; )_ga=GA\d+\.\d+\.(\d+\.\d+)/)?.[1];
  if (ga) next.clientId = ga;
  const session = document.cookie.match(/(?:^|; )_ga_[A-Z0-9]+=GS\d+\.\d+\.(\d+)/)?.[1];
  if (session) next.sessionId = session;
  localStorage.setItem('bb_attribution_v2', JSON.stringify(next));
 } catch {}
}
export function clearAttribution() { try { localStorage.removeItem('bb_attribution_v2'); sessionStorage.removeItem('bb_first_source'); } catch {} }
