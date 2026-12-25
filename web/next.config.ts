import type { NextConfig } from 'next';
import './src/shared/lib/env';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactCompiler: true,
  experimental: {
    viewTransition: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'championship-2026-nests-backend-09ad.twc1.net',
      },
    ],
  },
};

export default nextConfig;
