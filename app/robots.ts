import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/adeadmin112', '/admin', '/admin-portal', '/account', '/checkout'],
      },
    ],
    sitemap: 'https://ladydeeminimartstores.vercel.app/sitemap.xml',
  };
}
