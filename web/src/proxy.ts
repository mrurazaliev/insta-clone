import { NextResponse, type NextRequest } from 'next/server';

// Tells the browser what it may load and run (R-058). A fresh nonce marks our own scripts.
export function proxy(request: NextRequest) {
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

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');

  return response;
}

export const config = {
  // every address except the site's files and the backend's answers
  matcher: ['/((?!api/|_next/static/|_next/image$|icon\\.svg$).*)'],
};
