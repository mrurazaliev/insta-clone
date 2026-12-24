import type { NextRequest } from 'next/server';
import type { Account } from '@/shared/api/account-api';

const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

type Session = { kind: 'guest' } | { kind: 'unknown' } | { kind: 'user'; account: Account; cookies: string[] };

// Asks the backend who is here (ADR-0006). The loads made by the site's own scripts
// ("empty") are not asked about: they are checked by the data requests of the page.
export async function checkSession(request: NextRequest): Promise<Session> {
  const token = request.cookies.get('session')?.value;
  if (!token) return { kind: 'guest' };
  if (request.headers.get('sec-fetch-dest') === 'empty') return { kind: 'unknown' };

  const headers: Record<string, string> = {
    cookie: `session=${encodeURIComponent(token)}`,
    // the server answers only the site (ADR-0009)
    'x-site-key': process.env.SITE_KEY ?? '',
  };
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
