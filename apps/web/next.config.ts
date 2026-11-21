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
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            // GDPR & Munich Regional Court Font Compliance:
            // Strictly restricts fonts to self-hosted local origins ('self' data:)
            key: 'Content-Security-Policy',
            value: "font-src 'self' data:; default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; connect-src 'self' http://localhost:8000 https: http:; frame-ancestors 'self';",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
