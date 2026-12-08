import { PRODUCTS, DELIVERY_ZONES } from '@/data/products';
import { BUNDLE_PACKS, STUDENT_PACKS } from '@/data/bundles';
import { Product } from '@/types/product';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';

export const FREE_DELIVERY_THRESHOLD = 50000;

export async function getServerCatalog(): Promise<Product[]> {
  const baseMap = new Map<string, Product>();

  // 1. Static catalog products
  for (const p of PRODUCTS) {
    baseMap.set(p.id, { ...p });
  }

  // 2. Overlay live DB store_products
  if (isServerSupabaseConfigured) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/store_products?select=*`, {
        headers: supabaseServiceHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const dbRows = await res.json();
        if (Array.isArray(dbRows)) {
          for (const live of dbRows) {
            if (!live?.id) continue;
            const existing = baseMap.get(live.id);
            if (existing) {
              baseMap.set(live.id, {
                ...existing,
                name: live.name || existing.name,
                category: live.category || existing.category,
                price:
                  typeof live.price === 'number'
                    ? live.price
                    : Number(live.price ?? existing.price),
                size: live.size || existing.size,
                image: live.image || existing.image,
                description: live.description || existing.description,
                short: live.short || existing.short,
                stock:
                  typeof live.stock === 'number'
                    ? live.stock
                    : Number(live.stock ?? existing.stock),
                badge: live.badge || existing.badge,
                rating:
                  typeof live.rating === 'number'
                    ? live.rating
                    : Number(live.rating ?? existing.rating),
                reviewCount:
                  typeof live.review_count === 'number'
                    ? live.review_count
                    : Number(live.review_count ?? existing.reviewCount),
              });
            } else {
              baseMap.set(live.id, {
                id: live.id,
                name: live.name || 'Ladydee Item',
                category: live.category || 'pantry-grains',
                price: Number(live.price || 0),
                size: live.size || 'Standard',
                image: live.image || '/images/product-placeholder.svg',
                rating: Number(live.rating || 4.8),
                reviewCount: Number(live.review_count || 0),
                stock: Number(live.stock ?? 50),
                badge: live.badge || undefined,
                short: live.short || live.name || '',
                description: live.description || '',
                features: [],
                specs: {},
              });
            }
          }
        }
      }
    } catch {
      // Fall back to static catalog on transient DB error
    }
  }

  return Array.from(baseMap.values());
}

export function getAuthoritativeBundles(): Product[] {
  const list: Product[] = [];

  for (const b of BUNDLE_PACKS) {
    list.push({
      id: `bundle-${b.id}`,
      name: b.name,
      category: 'household-bundles',
      price: b.price,
      size: `${b.items.length}-Item Bundle Pack`,
      image: b.image,
      rating: 4.9,
      reviewCount: 0,
      stock: 50,
      short: b.tagline,
      description: b.tagline,
      features: b.items.map((it) => `${it.name} — ${it.size}`),
      specs: { 'Pack Contents': `${b.items.length} items`, 'Ideal For': b.idealFor },
    });
  }

  for (const s of STUDENT_PACKS) {
    const id = `bundle-${s.id}`;
    if (list.some((x) => x.id === id)) continue;
    list.push({
      id,
      name: s.name,
      category: 'student-campus-deals',
      price: s.price,
      size: `${s.items.length}-Item Campus Pack`,
      image: '/images/products/super-pack-indomie-carton.webp',
      rating: 4.9,
      reviewCount: 0,
      stock: 50,
      short: s.tagline,
      description: s.tagline,
      features: s.items.map((it) => `${it.name} — ${it.size}`),
      specs: { 'Pack Contents': `${s.items.length} items` },
    });
  }

  return list;
}

export function resolveDeliveryZone(zoneInput?: string | null) {
  const clean = (zoneInput || '').trim().toLowerCase();
  return (
    DELIVERY_ZONES.find(
      (z) => z.id.toLowerCase() === clean || z.name.toLowerCase() === clean
    ) || DELIVERY_ZONES.find((z) => z.id === 'mainland') || DELIVERY_ZONES[0]
  );
}
