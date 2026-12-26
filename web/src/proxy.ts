import { NextResponse, type NextRequest } from 'next/server';
import { sections } from '@/shared/layout/sections';
import { checkSession } from '@/shared/lib/check-session';
import { contentPolicy } from '@/shared/lib/content-policy';
import { usernameSchema } from '@/shared/lib/username';

// pages only for people who are logged in; add here a page that is not a menu section
const closedPaths = [...sections.map((section) => section.href), '/p', '/stories', '/settings', '/archive', '/highlights'];
const guestPaths = ['/login', '/register'];

// they look like usernames, but browsers and search engines ask for them
const siteFiles = ['/favicon.ico', '/robots.txt', '/sitemap.xml'];

// /anna, /anna/followers and /anna/following, whether there is such a person or not
function isPerson(pathname: string) {
  const [, username, list, ...more] = pathname.split('/');
  if (guestPaths.includes(pathname) || siteFiles.includes(pathname) || more.length > 0) return false;
  return usernameSchema.safeParse(username).success && [undefined, 'followers', 'following'].includes(list);
}

const isClosed = (pathname: string) =>
  isPerson(pathname) || closedPaths.some((path) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)));

// The server answers only requests with the key of the site (ADR-0009). A key sent by the visitor is replaced.
function withSiteKey(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set('x-site-key', process.env.SITE_KEY ?? '');
  return NextResponse.next({ request: { headers } });
}

// Runs before every page and request: sends people to the right screen and sets the protection headers.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith('/api/')) return withSiteKey(request);

  const session = await checkSession(request);

  if (session.kind === 'guest' && isClosed(pathname)) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname + search)}`, request.url));
  }
  if (session.kind === 'user' && guestPaths.includes(pathname)) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  const policy = contentPolicy();
  const requestHeaders = new Headers(request.headers);
  // Next.js reads the nonce from the request and puts it on its scripts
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
  // every address except the site's files
  matcher: ['/((?!_next/static/|_next/image$|icon\\.svg$).*)'],
};
