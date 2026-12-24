const base = 'http://site.invalid';

// Where to go after login. Only a page of this site: the link could come from anyone (002-AC4).
export function safeNext(next: string | undefined) {
  if (!next) return '/';
  try {
    const url = new URL(next, base);
    // "//host" would be read as another site
    if (url.origin !== base || url.pathname.startsWith('//')) return '/';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}
