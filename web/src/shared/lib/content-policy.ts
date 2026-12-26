// What the browser may load and run (R-058). A fresh nonce marks our own scripts.
export function contentPolicy() {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  // the bucket with photos and videos (ADR-0010), and no other bucket of the same storage
  const storage = process.env.FILES_ENDPOINT;
  const files = storage ? new URL('/files/', storage).href : '';

  return [
    "default-src 'self'",
    // no 'strict-dynamic': our own code must not load scripts from other sites
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ''}`,
    // the menu library positions itself with inline styles
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${files}`,
    // a video that was just chosen is shown from the memory of the browser
    `media-src 'self' blob: ${files}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
