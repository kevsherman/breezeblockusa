import { products, type CatalogProduct } from './catalog';

export type LeadType = 'quote' | 'trade' | 'samples' | 'technical';
export type AnalyticsEvent = 'page_view' | 'view_item_list' | 'select_item' | 'view_item' | 'select_variant' | 'view_gallery' | 'view_shipping' | 'request_quote_click' | 'sample_request_click' | 'trade_application_click' | 'form_start' | 'form_error' | 'generate_lead' | 'contact_click' | 'catalog_filter' | 'catalog_search';
type Parameters = Partial<Record<'lead_type' | 'product_pattern' | 'product_size' | 'product_finish' | 'project_region' | 'customer_type' | 'cta_location' | 'form_type' | 'error_type' | 'filter_type' | 'filter_value' | 'search_category' | 'contact_type' | 'item_list_id' | 'item_list_name' | 'page_location' | 'page_title', string>> & { items?: ReturnType<typeof item>[] };
declare global { interface Window { dataLayer: unknown[]; gtag?: (...args: unknown[]) => void } }
const keys = ['lead_type','product_pattern','product_size','product_finish','project_region','customer_type','cta_location','form_type','error_type','filter_type','filter_value','search_category','contact_type','item_list_id','item_list_name','page_location','page_title'];
const knownPaths = new Set(['/', '/breeze-blocks/', '/inspiration/', '/trade/', '/request-a-quote/', '/delivery/', '/privacy/']);
const debug = () => typeof window !== 'undefined' && location.hostname === 'localhost' && localStorage.getItem('bb_analytics_debug') === 'true';
export const enabledHost = () => typeof window !== 'undefined' && (location.hostname === 'breezeblockusa.com' || debug());
export const gpc = () => typeof navigator !== 'undefined' && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
export const consented = () => { try { return enabledHost() && !gpc() && localStorage.getItem('bb_analytics_consent') === 'granted'; } catch { return false; } };
export const safePath = (path: string) => {
 const clean = path.split('?')[0].split('#')[0];
 if (knownPaths.has(clean)) return clean;
 if (/^\/breeze-blocks\/[a-z-]+\/$/.test(clean) && products.some(p => `/breeze-blocks/${p.patternSlug}/` === clean)) return clean;
 if (/^\/breeze-blocks\/[a-z-]+\/[a-z-]+\/$/.test(clean) && products.some(p => `/breeze-blocks/${p.patternSlug}/${p.variantSlug}/` === clean)) return clean;
 return '/other/';
};
export const item = (p: CatalogProduct) => ({ item_id: p.id, item_name: p.title, item_category: p.pattern, item_variant: `${p.size} ${p.finish}` });
export const knownProduct = (value: unknown) => products.find(p => p.id === value || p.title === value);
export const patternValue = (value: unknown) => products.find(p => p.pattern === value || p.title === value)?.pattern;
export const category = (value: unknown, allowed: readonly string[]) => typeof value === 'string' && allowed.includes(value) ? value : undefined;
export function track(event: AnalyticsEvent, params: Parameters = {}) {
 if (!consented()) return;
 try {
  const layer = window.dataLayer ||= [];
  layer.push({ ecommerce: null, ...Object.fromEntries(keys.map(key => [key, undefined])) });
  const allowed: Record<string, readonly string[]> = {
   lead_type: ['quote','trade','samples','technical'], product_pattern: [...new Set(products.map(p => p.pattern))], product_size: ['Small','Large'], product_finish: ['White','Grey'], project_region: ['Washington','Oregon','Idaho','Montana','Other'], customer_type: ['homeowner','trade','other'], cta_location: ['header','footer','product','catalog','content'], form_type: ['contact','trade'], error_type: ['validation','timeout','submission'], filter_type: ['pattern','size','finish','sort'], filter_value: ['All patterns','All sizes','All finishes','Small','Large','White','Grey','collection','name','size',...new Set(products.map(p => p.pattern))], search_category: ['results','no_results'], contact_type: ['email','phone'], item_list_id: ['catalog',...new Set(products.map(p => `pattern_${p.patternSlug}`))], item_list_name: ['Catalogue','Pattern collection'],
  };
  const safe = Object.fromEntries(Object.entries(params).filter(([key, value]) => key in allowed && typeof value === 'string' && allowed[key].includes(value)));
  if (params.page_location && params.page_location === `https://breezeblockusa.com${safePath(new URL(params.page_location).pathname)}`) safe.page_location = params.page_location;
  if (params.page_title && params.page_title === safePath(params.page_title)) safe.page_title = params.page_title;
  const items = params.items?.map(candidate => products.find(p => p.id === candidate.item_id)).filter((p): p is CatalogProduct => !!p).map(item);
  layer.push({ event, currency: 'USD', ...safe, ...(items?.length ? { ecommerce: { items } } : {}) });
 } catch { /* analytics must never interrupt the site */ }
}
export function consentCommand(state: 'granted' | 'denied', mode: 'default' | 'update') {
 if (typeof window === 'undefined') return;
 window.dataLayer ||= [];
 window.gtag ||= (...args: unknown[]) => { window.dataLayer.push(args); };
 window.gtag('consent', mode, { analytics_storage: state, ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
}
