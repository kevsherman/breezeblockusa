import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import './globals.css';
import './redesign.css';
import AnalyticsProvider from '@/components/analytics-provider';
import CookieSettingsButton from '@/components/cookie-settings-button';
import Navigation, { Wordmark } from '@/components/navigation';
import { publicLaunch, origin } from '@/lib/site';
export const metadata: Metadata = {title:'BreezeBlock USA',description:'Architectural breeze blocks for Northwest projects.',metadataBase:new URL(origin),robots:{index:publicLaunch,follow:publicLaunch},icons:{icon:'/favicon.svg'}};
export default async function RootLayout({children}:{children:React.ReactNode}) {
 const optOut=(await headers()).get('x-bb-analytics-region')==='opt-out';
 return <html lang="en"><body><AnalyticsProvider optOut={optOut}/><a className="skip-link" href="#main">Skip to content</a><Navigation/><main id="main">{children}</main><footer className="site-footer"><div className="wrap footer-simple"><div className="footer-simple-top"><div><Wordmark footer/><p>Architectural breeze blocks for the Pacific Northwest.</p></div><nav aria-label="Footer navigation"><Link href="/breeze-blocks/">Catalog</Link><Link href="/trade/">Trade</Link><Link href="/request-a-quote/">Contact</Link></nav></div><div className="footer-simple-bottom"><span>© {new Date().getFullYear()} BreezeBlock USA</span><div className="footer-simple-policies"><Link href="/privacy/">Privacy</Link><Link href="/returns/">Returns</Link><CookieSettingsButton/></div><span>Washington · Oregon · Idaho · Montana</span></div></div></footer></body></html>;
}
