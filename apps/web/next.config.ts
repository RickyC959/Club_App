import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@clubhub/shared', '@clubhub/api-client'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;
