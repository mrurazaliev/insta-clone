import { NextResponse, type NextRequest } from 'next/server';
import type { Account } from '@/shared/api/account-api';
import { sections } from '@/shared/layout/sections';

const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

// pages only for people who are logged in; add here a page that is not a menu section
const closedPaths = sections.map((section) => section.href);
const guestPaths = ['/login', '/register'];

const isClosed = (pathname: string) =>
  closedPaths.some((path) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)));

type Session = { kind: 'guest' } | { kind: 'unknown' } | { kind: 'user'; account: Account; cookies: string[] };

// Asks the backend who is here (ADR-0006). Only a page load is asked about: the loads made by the
// site's own scripts are checked by the data requests of the page.
async function checkSession(request: NextRequest): Promise<Session> {
  const token = request.cookies.get('session')?.value;
  if (!token) return { kind: 'guest' };
  const destination = request.headers.get('sec-fetch-dest');
  if (destination && destination !== 'document') return { kind: 'unknown' };

  const headers: Record<string, string> = { cookie: `session=${encodeURIComponent(token)}` };
  // the backend counts requests by the visitor's address (ADR-0007)
  const visitor = request.headers.get('x-forwarded-for');
  if (visitor) headers['x-forwarded-for'] = visitor;

  try {
    const res = await fetch(`${backend}/api/account`, { headers, signal: AbortSignal.timeout(3000) });
    if (res.status === 401) return { kind: 'guest' };
    if (!res.ok) return { kind: 'unknown' };
    return { kind: 'user', account: await res.json(), cookies: res.headers.getSetCookie() };
  } catch {
    // a server that cannot answer does not log anybody out (002-AC33)
    return { kind: 'unknown' };
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await checkSession(request);

  if (session.kind === 'guest' && isClosed(pathname)) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname + search)}`, request.url));
  }
  if (session.kind === 'user' && guestPaths.includes(pathname)) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // Tells the browser what it may load and run (R-058). A fresh nonce marks our own scripts.
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';

  const policy = [
    "default-src 'self'",
    // no 'strict-dynamic': our own code must not load scripts from other sites
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ''}`,
    // the menu library positions itself with inline styles
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  // Next.js reads the nonce from the request and puts it on its scripts
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', policy);
  // only we may write this header: the page takes the account's language and theme from it
  requestHeaders.delete('x-preferences');
  if (session.kind === 'user') {
    const { locale, theme } = session.account;
    requestHeaders.set('x-preferences', JSON.stringify({ locale, theme }));
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  // the visit starts the 30 days of the session again
  if (session.kind === 'user') session.cookies.forEach((cookie) => response.headers.append('Set-Cookie', cookie));

  return response;
}

export const config = {
  // every address except the site's files and the backend's answers
  matcher: ['/((?!api/|_next/static/|_next/image$|icon\\.svg$).*)'],
};
