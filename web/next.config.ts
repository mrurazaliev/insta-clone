import type { NextConfig } from 'next';

const root = import.meta.dirname;
const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  // pages named *.e2e.tsx exist only in the test build
  pageExtensions: process.env.E2E === '1' ? ['e2e.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  // the repository has no package.json at its root
  turbopack: { root },
  outputFileTracingRoot: root,
  // the browser talks only to the site, so login cookies stay first-party (ADR-0001)
  rewrites: async () => [{ source: '/api/:path*', destination: `${backend}/api/:path*` }],
  experimental: {
    // a menu click without internet waits, instead of showing the browser's error page
    useOffline: true,
    // a photo of 10 MB has to get through, and a heavier one has to get its answer from the server (ADR-0012)
    proxyClientMaxBodySize: '11mb',
    // the browser waits 120 seconds for the answer about a video
    proxyTimeout: 130_000,
  },
};

export default nextConfig;
