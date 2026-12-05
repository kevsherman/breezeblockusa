'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { captureAttribution, clearAttribution } from '@/lib/attribution';
import { category, consentCommand, consented, enabledHost, gpc, item, knownProduct, safePath, track } from '@/lib/analytics';
import { products, productPath } from '@/lib/catalog';

let loaded = false;
let lastPage = '';
const consentKey = 'bb_analytics_consent';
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
 const path = safePath(location.pathname);
 if (lastPage === path) return;
 lastPage = path;
 track('page_view', { page_location: `https://breezeblockusa.com${path}`, page_title: path });
 if (path === '/inspiration/') track('view_gallery');
 if (path === '/delivery/') track('view_shipping');
}
export default function AnalyticsProvider() {
 const pathname = usePathname();
 const [choice, setChoice] = useState<'granted' | 'denied' | null>(null);
 const [open, setOpen] = useState(false);
 useEffect(() => {
  try { const stored = localStorage.getItem(consentKey); queueMicrotask(() => setChoice(gpc() ? 'denied' : stored === 'granted' || stored === 'denied' ? stored : null)); } catch { queueMicrotask(() => setChoice(null)); }
  consentCommand('denied', 'default');
  if (consented()) { consentCommand('granted', 'update'); captureAttribution(); loadGtm(); page(); }
  const onOpen = () => setOpen(true);
  window.addEventListener('breezeblock:cookie-settings', onOpen);
  return () => window.removeEventListener('breezeblock:cookie-settings', onOpen);
 }, []);
 useEffect(() => { if (consented()) { captureAttribution(); page(); } }, [pathname]);
 useEffect(() => {
  const onClick = (event: MouseEvent) => {
   const target = event.target as Element;
   const link = target.closest('a[href]') as HTMLAnchorElement | null;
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
  try { localStorage.setItem(consentKey, value); } catch {}
  setChoice(value); setOpen(false);
  consentCommand(value, 'update');
  if (value === 'granted') { captureAttribution(); loadGtm(); lastPage = ''; page(); window.dispatchEvent(new Event('breezeblock:analytics-consent-granted')); }
  else { clearAttribution(); lastPage = ''; document.cookie.split(';').forEach(part => { const name = part.trim().split('=')[0]; if (/^_ga(?:_|$)/.test(name)) document.cookie = `${name}=; Max-Age=0; path=/`; }); if (loaded) location.reload(); }
 }
 if (!enabledHost() || (choice !== null && !open)) return null;
 return <div className="cookie-preferences" role="dialog" aria-modal="false" aria-label="Analytics preferences"><p>We use optional analytics to understand how visitors use the site. Your choice won’t affect enquiries. {gpc() ? 'Your browser’s Global Privacy Control keeps analytics off.' : ''}</p><div><button type="button" onClick={() => choose('denied')}>Decline analytics</button><button type="button" disabled={gpc()} onClick={() => choose('granted')}>Accept analytics</button>{choice !== null && <button type="button" onClick={() => setOpen(false)}>Close</button>}</div></div>;
}
