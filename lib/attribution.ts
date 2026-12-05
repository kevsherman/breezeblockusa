import { consented, safePageReferrer, safePath } from './analytics';

const MAX_AGE = 90 * 86400000;
export const isCampaignToken = (value: string) => value === '' || (/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value) && !/\d{7,}/.test(value));
const campaign = (value: string | null) => { const normalized = (value || '').trim().replace(/\s+/g, '_'); return isCampaignToken(normalized) ? normalized : ''; };
export type Touch = { source: string; medium: string; campaign: string; content: string; term: string; landing: string; referrer: string; acquiredAt: number };
export type Attribution = { first?: Touch; latest?: Touch; clientId?: string; sessionId?: string };
let sawDocumentEntry = false;
export function campaignFromLocation(): Pick<Touch, 'source'|'medium'|'campaign'|'content'|'term'> {
 try { const q = new URLSearchParams(location.search); return { source: campaign(q.get('utm_source')), medium: campaign(q.get('utm_medium')), campaign: campaign(q.get('utm_campaign')), content: campaign(q.get('utm_content')), term: campaign(q.get('utm_term')) }; } catch { return { source: '', medium: '', campaign: '', content: '', term: '' }; }
}
export function readAttribution(): Attribution {
 if (!consented()) return {};
 try { const value = JSON.parse(localStorage.getItem('bb_attribution_v2') || '{}') as Attribution; const now = Date.now(); return value.first && now - value.first.acquiredAt <= MAX_AGE && value.first.acquiredAt <= now ? value : {}; } catch { return {}; }
}
export function captureAttribution(): Attribution {
 if (!consented()) return {};
 const current = readAttribution();
 try {
  const utm = campaignFromLocation();
  const referrer = !sawDocumentEntry ? safePageReferrer(document.referrer) : '';
  sawDocumentEntry = true;
  const externalReferrer = referrer && !referrer.startsWith('https://breezeblockusa.com/') ? new URL(referrer).hostname : '';
  const nonDirect = !!(utm.source || utm.medium || utm.campaign || externalReferrer);
  if (!nonDirect && current.first) return current;
  const touch: Touch = { ...utm, landing: safePath(location.pathname), referrer: externalReferrer, acquiredAt: Date.now() };
  const next: Attribution = { ...current, first: current.first || touch, latest: nonDirect ? touch : current.latest };
  localStorage.setItem('bb_attribution_v2', JSON.stringify(next));
  return next;
 } catch { return current; }
}
export function saveGaId(name: 'clientId' | 'sessionId', value: string) {
 if (!consented()) return;
 try { const current = readAttribution(); if (!current.first) return; localStorage.setItem('bb_attribution_v2', JSON.stringify({ ...current, [name]: value })); } catch {}
}
export function clearAttribution() { try { localStorage.removeItem('bb_attribution_v2'); } catch {} try { sessionStorage.removeItem('bb_first_source'); } catch {} }
