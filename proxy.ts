import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
 const headers = new Headers(request.headers);
 // Trust the Cloudflare request metadata, never a visitor-supplied country header.
 const country = (request as NextRequest & { cf?: { country?: string } }).cf?.country;
 headers.delete('x-bb-analytics-region');
 if (country === 'US') headers.set('x-bb-analytics-region', 'opt-out');
 return NextResponse.next({ request: { headers } });
}
