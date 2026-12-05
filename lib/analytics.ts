import { products, type CatalogProduct } from './catalog';
import { pages } from './content';

export type LeadType = 'quote' | 'trade' | 'samples' | 'technical';
export type AnalyticsEvent = 'page_view' | 'view_item_list' | 'select_item' | 'view_item' | 'select_variant' | 'view_gallery' | 'view_shipping' | 'request_quote_click' | 'sample_request_click' | 'trade_application_click' | 'form_start' | 'form_error' | 'generate_lead' | 'contact_click' | 'catalog_filter' | 'catalog_search';
type ParameterKey = 'lead_type' | 'product_pattern' | 'product_size' | 'product_finish' | 'project_region' | 'customer_type' | 'cta_location' | 'form_type' | 'error_type' | 'filter_type' | 'filter_value' | 'search_category' | 'contact_type' | 'item_list_id' | 'item_list_name' | 'page_location' | 'page_title' | 'page_referrer';
type Parameters = Partial<Record<ParameterKey, string>> & { items?: ReturnType<typeof item>[] };
declare global { interface Window { dataLayer: unknown[]; gtag?: (...args: unknown[]) => void } }
const measurementId = 'G-HQ2HY4QM83';
const consentKey = 'bb_analytics_consent';
const debugKey = 'bb_analytics_debug';
const keys: ParameterKey[] = ['lead_type','product_pattern','product_size','product_finish','project_region','customer_type','cta_location','form_type','error_type','filter_type','filter_value','search_category','contact_type','item_list_id','item_list_name','page_location','page_title','page_referrer'];
const contentPaths = Object.keys(pages).map(key => `/${key}/`);
const knownPaths = new Set(['/', '/breeze-blocks/', '/inspiration/', '/trade/', '/request-a-quote/', ...contentPaths]);
let memoryConsent: 'granted' | 'denied' | null = null;
let defaultAnalyticsAllowed = false;
const sentLeads = new Set<string>();
let currentPageContext: ReturnType<typeof pageFields> | null = null;
let currentContextPath = '';
let lastNavigation = '';
const pendingEvents: { event: AnalyticsEvent; params: Parameters; path: string }[] = [];
export const recordPageViewPath = (path: string) => { const current = normalizePath(path); if (current === lastNavigation) return null; const previous = lastNavigation; lastNavigation = current; return previous; };
export const resetPageViewDedup = () => { lastNavigation = ''; currentPageContext = null; currentContextPath = ''; pendingEvents.length = 0; };
export function flushPendingEvents() { if (!consented()) { pendingEvents.length = 0; return; } const current = normalizePath(location.pathname); const events = pendingEvents.splice(0).filter(entry => entry.path === current); for (const entry of events) track(entry.event, entry.params); }
export const getConsentChoice = () => { try { const value = localStorage.getItem(consentKey); return value === 'granted' || value === 'denied' ? value : memoryConsent; } catch { return memoryConsent; } };
export const setConsentChoice = (value: 'granted' | 'denied') => { memoryConsent = value; try { localStorage.setItem(consentKey, value); } catch { /* session-only choice */ } };
export const setDefaultAnalyticsAllowed = (allowed: boolean) => {
 defaultAnalyticsAllowed = false;
 if (!allowed) return;
 try { localStorage.setItem('bb_analytics_storage_check','1'); localStorage.removeItem('bb_analytics_storage_check'); defaultAnalyticsAllowed = true; } catch { /* a default opt-out cannot be honored across reloads without storage */ }
};
export const debugEnabled = () => { try { return typeof location !== 'undefined' && location.hostname === 'localhost' && localStorage.getItem(debugKey) === 'true'; } catch { return false; } };
export const enabledHost = () => typeof location !== 'undefined' && (location.hostname === 'breezeblockusa.com' || debugEnabled());
export const gpc = () => typeof navigator !== 'undefined' && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
export const consented = () => { const choice=getConsentChoice(); return enabledHost() && !gpc() && (choice === 'granted' || (choice === null && defaultAnalyticsAllowed)); };
export const normalizePath = (path: string) => { const raw = path.split(/[?#]/, 1)[0].replace(/\/+/g, '/'); return raw === '/' ? '/' : `/${raw.replace(/^\/+|\/+$/g, '')}/`; };
export const safePath = (path: string) => {
 const clean = normalizePath(path);
 if (knownPaths.has(clean)) return clean;
 if (products.some(p => `/breeze-blocks/${p.patternSlug}/` === clean || `/breeze-blocks/${p.patternSlug}/${p.variantSlug}/` === clean)) return clean;
 return '/other/';
};
// GA4 receives an origin-only external referrer or a known internal path. No query, fragment or userinfo survives.
export function safePageReferrer(value: string): string {
 try {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) return '';
  if (['breezeblockusa.com', 'www.breezeblockusa.com'].includes(url.hostname)) return `https://breezeblockusa.com${safePath(url.pathname)}`;
  const labels = url.hostname.toLowerCase().split('.');
  if (labels.length < 2 || labels.some(label => !/^[a-z0-9-]{1,63}$/.test(label)) || !/^[a-z]{2,24}$/.test(labels.at(-1)!)) return '';
  const suffix = labels.slice(-2).join('.');
  const multiPart = ['co.uk','com.au','co.nz','co.jp','com.br','co.in'];
  const domain = labels.slice(-(multiPart.includes(suffix) ? 3 : 2)).join('.');
  return `https://${domain}/`;
 } catch { return ''; }
}
export const pageFields = (path: string, referrer: string) => { const safe = safePath(path); return { page_location: `https://breezeblockusa.com${safe}`, page_title: safe, page_referrer: safePageReferrer(referrer) }; };
export const item = (p: CatalogProduct) => ({ item_id: p.id, item_name: p.title, item_category: p.pattern, item_variant: `${p.size} ${p.finish}` });
export const knownProduct = (value: unknown) => products.find(p => p.id === value || p.title === value);
export const patternValue = (value: unknown) => products.find(p => p.pattern === value || p.title === value)?.pattern;
export const category = (value: unknown, allowed: readonly string[]) => typeof value === 'string' && allowed.includes(value) ? value : undefined;
export const leadTypeForForm = (interest: unknown, trade: boolean): LeadType => trade ? 'trade' : (category(interest, ['quote','trade','samples','technical']) as LeadType | undefined) || 'quote';
export function oncePerTask(callback: () => void) { let reported = false; return () => { if (reported) return; reported = true; try { callback(); } finally { queueMicrotask(() => { reported = false; }); } }; }
export const customerType = (role: unknown, profession?: unknown) => {
 if (profession === 'Architect' || profession === 'Interior designer' || profession === 'Landscape designer' || role === 'Architect / designer') return 'architect_designer';
 if (profession === 'Builder / contractor' || role === 'Builder / installer') return 'builder_contractor';
 if (role === 'Homeowner') return 'homeowner';
 if (profession === 'Other design or construction professional') return 'other_trade';
 return role === 'Other' ? 'other' : undefined;
};
export function reserveLeadEvent(id: string): boolean {
 if (!consented() || !/^[0-9a-f-]{36}$/i.test(id) || sentLeads.has(id)) return false;
 try { const stored = JSON.parse(sessionStorage.getItem('bb_tracked_leads') || '[]') as unknown; if (Array.isArray(stored) && stored.includes(id)) return false; sessionStorage.setItem('bb_tracked_leads', JSON.stringify([...(Array.isArray(stored) ? stored.filter(x => typeof x === 'string').slice(-49) : []), id])); } catch { /* memory-only deduplication */ }
 sentLeads.add(id);
 return true;
}
export function clearAnalyticsStorage() { memoryConsent = 'denied'; sentLeads.clear(); try { localStorage.removeItem('bb_attribution_v2'); } catch {} try { sessionStorage.removeItem('bb_first_source'); sessionStorage.removeItem('bb_tracked_leads'); } catch {} }
export function clearGaCookies() {
 if (typeof document === 'undefined') return;
 try { for (const part of document.cookie.split(';')) { const name = part.trim().split('=')[0]; if (!/^_ga(?:_|$)/.test(name)) continue; for (const domain of ['', 'breezeblockusa.com', '.breezeblockusa.com']) document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ''}`; } } catch {}
}
export function consentCommand(state: 'granted' | 'denied', mode: 'default' | 'update') {
 if (typeof window === 'undefined') return;
 window.dataLayer ||= [];
 // Google's supported command shape is an Arguments object, not a plain data-layer event.
 window.gtag ||= function () {
  // The Google tag API specifically consumes the Arguments object.
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
 };
 window.gtag('consent', mode, { analytics_storage: state, ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
}
export function setGooglePageContext(fields: ReturnType<typeof pageFields>, campaign?: Partial<Record<'source'|'medium'|'campaign'|'content'|'term', string>>) {
 if (!consented()) return;
 const safeFields = pageFields(location.pathname, fields.page_referrer);
 currentPageContext = safeFields;
 currentContextPath = normalizePath(location.pathname);
 consentCommand('granted', 'update');
 const values: Record<string, string> = { ...safeFields };
 const safeCampaign = (value: unknown) => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value) && !/\d{7,}/.test(value) ? value : undefined;
 const source = safeCampaign(campaign?.source), medium = safeCampaign(campaign?.medium), name = safeCampaign(campaign?.campaign), content = safeCampaign(campaign?.content), term = safeCampaign(campaign?.term);
 if (source) values.campaign_source = source;
 if (medium) values.campaign_medium = medium;
 if (name) values.campaign_name = name;
 if (content) values.campaign_content = content;
 if (term) values.campaign_term = term;
 // GTM Initialization triggers can read these DLVs before any event tag runs.
 window.dataLayer ||= [];
 window.dataLayer.push({ page_location: safeFields.page_location, page_title: safeFields.page_title, page_referrer: safeFields.page_referrer,
  campaign_source: values.campaign_source, campaign_medium: values.campaign_medium, campaign_name: values.campaign_name,
  campaign_content: values.campaign_content, campaign_term: values.campaign_term });
 window.gtag?.('set', { ...values, send_page_view: false });
}
export function requestGaIds(onValue: (name: 'clientId' | 'sessionId', value: string) => void) {
 if (!consented() || !window.gtag) return;
 for (const [field, name] of [['client_id','clientId'],['session_id','sessionId']] as const) {
  try { window.gtag('get', measurementId, field, (value: unknown) => {
   const normalized = field === 'session_id' && typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? String(value) : value;
   if (consented() && typeof normalized === 'string' && (field === 'client_id' ? /^\d{1,12}\.\d{1,12}$/.test(normalized) : /^\d{1,15}$/.test(normalized))) onValue(name, normalized);
  }); } catch {}
 }
}
export function track(event: AnalyticsEvent, params: Parameters = {}) {
 if (!consented()) return;
 if (event !== 'page_view' && (!currentPageContext || currentContextPath !== normalizePath(location.pathname))) { if (pendingEvents.length < 50) pendingEvents.push({ event, params, path: normalizePath(location.pathname) }); return; }
 try {
  const allowed: Record<string, readonly string[]> = {
   lead_type: ['quote','trade','samples','technical'], product_pattern: [...new Set(products.map(p => p.pattern))], product_size: ['Small','Large'], product_finish: ['White','Grey'], project_region: ['Washington','Oregon','Idaho','Montana','Other'], customer_type: ['homeowner','architect_designer','builder_contractor','other_trade','other'], cta_location: ['header','footer','product','catalog','content'], form_type: ['contact','trade'], error_type: ['validation','timeout','submission'], filter_type: ['pattern','size','finish','sort'], filter_value: ['All patterns','All sizes','All finishes','Small','Large','White','Grey','collection','name','size',...new Set(products.map(p => p.pattern))], search_category: ['results','no_results'], contact_type: ['email','phone'], item_list_id: ['catalog',...new Set(products.map(p => `pattern_${p.patternSlug}`))], item_list_name: ['Catalogue','Pattern collection'],
  };
  const safe = Object.fromEntries(Object.entries(params).filter(([key, value]) => key in allowed && typeof value === 'string' && allowed[key].includes(value)));
  const fields = currentPageContext || pageFields(location.pathname, document.referrer);
  // Every dynamic event carries safe page context, including events generated after a history transition.
  Object.assign(safe, fields);
  const items = params.items?.map(candidate => products.find(p => p.id === candidate.item_id)).filter((p): p is CatalogProduct => !!p).map(p => ({ ...item(p), ...(safe.item_list_id && safe.item_list_name ? { item_list_id: safe.item_list_id, item_list_name: safe.item_list_name } : {}) }));
  const layer = window.dataLayer ||= [];
  layer.push({ ecommerce: null, ...Object.fromEntries(keys.map(key => [key, undefined])) });
  layer.push({ event, currency: 'USD', ...safe, ...(items?.length ? { ecommerce: { items } } : {}) });
 } catch { /* analytics must never interrupt the site */ }
}
