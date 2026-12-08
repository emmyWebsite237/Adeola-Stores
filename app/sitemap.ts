import type { MetadataRoute } from 'next';
import { PRODUCTS } from '@/data/products';
import { RECIPES } from '@/data/recipes';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://ladydeeminimartstores.vercel.app';
  const now = new Date();

  const staticRoutes = [
    '',
    '/shop',
    '/cook',
    '/bundles',
    '/student',
    '/contact',
    '/suggestions',
    '/terms',
    '/returns',
    '/privacy',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const recipeRoutes = RECIPES.map((r) => ({
    url: `${baseUrl}/cook/${r.slug}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const productRoutes = PRODUCTS.map((p) => ({
    url: `${baseUrl}/product/${p.id}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...recipeRoutes, ...productRoutes];
}
