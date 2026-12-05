'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { campaignFromLocation, captureAttribution, clearAttribution, saveGaId } from '@/lib/attribution';
import { category, clearAnalyticsStorage, clearGaCookies, consentCommand, consented, enabledHost, flushPendingEvents, getConsentChoice, gpc, item, knownProduct, normalizePath, pageFields, recordPageViewPath, requestGaIds, resetPageViewDedup, safePath, setConsentChoice, setDefaultAnalyticsAllowed, setGooglePageContext, track } from '@/lib/analytics';
import { products, productPath } from '@/lib/catalog';

let loaded = false;
function loadGtm() {
 if (loaded || !consented() || location.hostname !== 'breezeblockusa.com') return;
 loaded = true;
 window.dataLayer ||= [];
 window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
 const script = document.createElement('script'); script.async = true;
 script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-MDG6FWHM';
 document.head.appendChild(script);
}
function page() {
 if (!consented()) return;
 const navigation = normalizePath(location.pathname); // Use the actual route for deduplication, never the /other/ reporting bucket.
 const previous = recordPageViewPath(navigation);
 if (previous === null) return;
 const referrer = previous ? `https://breezeblockusa.com${safePath(previous)}` : document.referrer;
 captureAttribution();
 const fields = pageFields(navigation, referrer);
 setGooglePageContext(fields, campaignFromLocation());
 loadGtm();
 track('page_view', fields);
 flushPendingEvents();
 if (fields.page_location.endsWith('/inspiration/')) track('view_gallery');
 if (fields.page_location.endsWith('/delivery/')) track('view_shipping');
}
export default function AnalyticsProvider({optOut}:{optOut:boolean}) {
 const pathname = usePathname();
 const [choice, setChoice] = useState<'granted' | 'denied' | null>(null);
 const [open, setOpen] = useState(false);
 const [ready, setReady] = useState(false);
 useEffect(() => {
  setDefaultAnalyticsAllowed(optOut);
  const stored = getConsentChoice();
  if (gpc()) { setConsentChoice('denied'); clearAttribution(); clearAnalyticsStorage(); clearGaCookies(); }
  const active=consented();
  consentCommand(active ? 'granted' : 'denied', 'default');
  queueMicrotask(() => { setChoice(gpc() ? 'denied' : stored); setReady(true); });
  if (active) { page(); loadGtm(); requestGaIds(saveGaId); if (optOut && stored === null) window.dispatchEvent(new Event('breezeblock:analytics-consent-granted')); }
  const onOpen = () => setOpen(true);
  window.addEventListener('breezeblock:cookie-settings', onOpen);
  return () => window.removeEventListener('breezeblock:cookie-settings', onOpen);
 }, [optOut]);
 useEffect(() => { page(); }, [pathname]);
 useEffect(() => {
  const onClick = (event: MouseEvent) => {
   if (!(event.target instanceof Element)) return;
   const link = event.target.closest('a[href]') as HTMLAnchorElement | null;
   if (!link) return;
   const href = link.getAttribute('href') || '';
   const path = link.pathname;
   const product = knownProduct(new URL(link.href, location.href).searchParams.get('pattern'));
   const locationValue = category(link.closest('header') ? 'header' : link.closest('footer') ? 'footer' : link.closest('.product-summary') ? 'product' : link.closest('.catalog-section') ? 'catalog' : 'content', ['header','footer','product','catalog','content']);
   if (href.startsWith('mailto:') || href.startsWith('tel:')) track('contact_click', { contact_type: href.startsWith('mailto:') ? 'email' : 'phone', cta_location: locationValue });
   else if (path === '/request-a-quote/') {
    const interest = new URL(link.href).searchParams.get('interest');
    track(interest === 'samples' ? 'sample_request_click' : 'request_quote_click', { lead_type: category(interest, ['quote','trade','samples','technical']) || 'quote', cta_location: locationValue, product_pattern: product?.pattern, product_size: product?.size, product_finish: product?.finish });
   } else if (href === '#trade-application') track('trade_application_click', { lead_type: 'trade', cta_location: 'content' });
   else if (link.classList.contains('product-option') && link.getAttribute('aria-current') !== 'page') {
    const selected = products.find(p => productPath(p) === path);
    if (selected) track('select_variant', { product_pattern: selected.pattern, product_size: selected.size, product_finish: selected.finish, items: [item(selected)] });
   }
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
 }, []);
 function choose(value: 'granted' | 'denied') {
  if (value === 'granted' && gpc()) return;
  setConsentChoice(value);
  setChoice(value); setOpen(false);
  consentCommand(value, 'update');
  if (value === 'granted') { resetPageViewDedup(); page(); loadGtm(); requestGaIds(saveGaId); window.dispatchEvent(new Event('breezeblock:analytics-consent-granted')); }
  else { clearAttribution(); clearAnalyticsStorage(); clearGaCookies(); resetPageViewDedup(); if (loaded) location.reload(); }
 }
 if (!enabledHost() || !ready || (!open && (optOut || choice !== null))) return null;
 return <div className="cookie-preferences" role="dialog" aria-modal="false" aria-label="Analytics preferences"><p>{optOut ? 'Analytics are on to help us understand site use. You can turn them off at any time.' : 'Choose whether to allow optional analytics. Your choice won’t affect enquiries.'} {gpc() ? 'Your browser’s Global Privacy Control keeps analytics off.' : ''}</p><div><button type="button" onClick={() => choose('denied')}>Turn off analytics</button><button type="button" disabled={gpc()} onClick={() => choose('granted')}>Allow analytics</button>{(choice !== null || optOut) && <button type="button" onClick={() => setOpen(false)}>Close</button>}</div></div>;
}
