import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';

/**
 * Beyond Binary 2027 (/beyond-binary, its timeline, awards, privacy notice and rules) ships with a strict, per-request CSP
 * nonce. Inline <script>/<style> must carry it (Next adds it to its own scripts;
 * the page's token <style> and JSON-LD read it from x-nonce). style-src-attr stays
 * open so GSAP / Framer Motion inline transforms work. In dev, HMR injects
 * un-nonced <style> tags, so dev falls back to 'unsafe-inline' for styles.
 *
 * Only those pages get the policy; the rest of the site is unchanged.
 */
function beyondBinaryCsp(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV !== 'production';

  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    isDev ? `style-src-elem 'self' 'unsafe-inline'` : `style-src-elem 'self' 'nonce-${nonce}'`,
    `style-src-attr 'unsafe-inline'`,
    `img-src 'self' data: blob: https:`,
    `media-src 'self' blob: https:`,
    `font-src 'self' data:`,
    `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
    `frame-src 'self' https:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self' mailto:`,
    `frame-ancestors 'none'`,
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

/** Public Beyond Binary pages. /beyond-binary/match needs sign-in, so it is not listed. */
const BEYOND_BINARY_PAGES = new Set(['/beyond-binary', '/beyond-binary/timeline', '/beyond-binary/awards', '/beyond-binary/privacy', '/beyond-binary/rules']);

const clerk = clerkMiddleware();

/**
 * The event pages are public and use no auth, so they skip Clerk entirely: no
 * handshake redirect for first-time visitors or crawlers, just the CSP.
 * Everything else goes through Clerk exactly as before.
 */
export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (BEYOND_BINARY_PAGES.has(request.nextUrl.pathname)) {
    const prefetch =
      request.headers.has('next-router-prefetch') || request.headers.get('purpose') === 'prefetch';
    return prefetch ? NextResponse.next() : beyondBinaryCsp(request);
  }
  return clerk(request, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for Clerk's auto-proxy path
    '/__clerk/:path*',
    // Always run for API routes
    '/api/:path*',
  ],
};
