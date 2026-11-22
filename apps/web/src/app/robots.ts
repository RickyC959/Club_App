import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://clubhub.app';

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/calendar',
          '/c/*',
          '/e/*',
          '/privacy',
          '/terms',
          '/dmca',
          '/unsubscribe',
          '/login',
        ],
        disallow: [
          '/studio/*',
          '/dashboard/*',
          '/api/*',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
