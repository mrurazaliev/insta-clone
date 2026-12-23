import type { NextConfig } from 'next';

const root = import.meta.dirname;

const nextConfig: NextConfig = {
  // the repository has no package.json at its root
  turbopack: { root },
  outputFileTracingRoot: root,
};

export default nextConfig;
