import type { NextConfig } from 'next';

const root = import.meta.dirname;
const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  // the repository has no package.json at its root
  turbopack: { root },
  outputFileTracingRoot: root,
  // the browser talks only to the site, so login cookies stay first-party (ADR-0001)
  rewrites: async () => [{ source: '/api/:path*', destination: `${backend}/api/:path*` }],
  // a menu click without internet waits, instead of showing the browser's error page
  experimental: { useOffline: true },
};

export default nextConfig;
