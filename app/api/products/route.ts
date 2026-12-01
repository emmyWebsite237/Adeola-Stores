import { NextResponse } from 'next/server';
import { PRODUCTS } from '@/data/products';
import { Product } from '@/types/product';
import { SUPABASE_URL, supabaseServiceHeaders } from '@/lib/db/serverAdmin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/store_products?select=*`, {
      headers: supabaseServiceHeaders(),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ products: PRODUCTS, source: 'static' });
    }

    const dbRows = await res.json();
    if (!Array.isArray(dbRows) || dbRows.length === 0) {
      return NextResponse.json({ products: PRODUCTS, source: 'static' });
    }

    const dbMap = new Map<string, any>();
    for (const row of dbRows) {
      if (row && row.id) {
        dbMap.set(row.id, row);
      }
    }

    // Overlay live DB edits onto static catalog while preserving rich specs/features
    const merged: Product[] = PRODUCTS.map((base) => {
      const live = dbMap.get(base.id);
      if (!live) return base;
      dbMap.delete(base.id);
      return {
        ...base,
        name: live.name || base.name,
        category: live.category || base.category,
        price: typeof live.price === 'number' ? live.price : Number(live.price || base.price),
        oldPrice:
          live.old_price !== null && live.old_price !== undefined
            ? Number(live.old_price)
            : base.oldPrice,
        size: live.size || base.size,
        image: live.image || base.image,
        description: live.description || base.description,
        short: live.short || base.short,
        stock: typeof live.stock === 'number' ? live.stock : Number(live.stock ?? base.stock),
        badge: live.badge || base.badge,
        rating: typeof live.rating === 'number' ? live.rating : Number(live.rating ?? base.rating),
        reviewCount:
          typeof live.review_count === 'number'
            ? live.review_count
            : Number(live.review_count ?? base.reviewCount),
      };
    });

    // Append any custom products created directly in DB
    for (const extra of dbMap.values()) {
      merged.push({
        id: extra.id,
        name: extra.name || 'Ladydee Item',
        category: extra.category || 'pantry-grains',
        price: Number(extra.price || 0),
        oldPrice: extra.old_price ? Number(extra.old_price) : undefined,
        size: extra.size || 'Standard',
        image: extra.image || '/images/product-placeholder.svg',
        rating: Number(extra.rating || 4.8),
        reviewCount: Number(extra.review_count || 0),
        stock: Number(extra.stock ?? 50),
        badge: extra.badge || undefined,
        short: extra.short || extra.name || '',
        description: extra.description || '',
        features: [],
        specs: {},
      });
    }

    return NextResponse.json({ products: merged, source: 'live' });
  } catch {
    return NextResponse.json({ products: PRODUCTS, source: 'fallback' });
  }
}
