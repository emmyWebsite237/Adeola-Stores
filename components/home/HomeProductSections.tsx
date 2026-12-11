'use client';

import Link from 'next/link';
import { ShoppingBasket } from 'lucide-react';
import { useStoreProducts } from '@/lib/useStoreProducts';
import ProductCard from '@/components/product/ProductCard';

export default function HomeProductSections() {
  const { products, loading } = useStoreProducts();

  // Prioritize bestsellers & most-reviewed in-stock staples on the homepage
  const featuredProducts = [...products]
    .sort((a, b) => {
      const aStock = a.stock > 0 ? 1 : 0;
      const bStock = b.stock > 0 ? 1 : 0;
      if (aStock !== bStock) return bStock - aStock;
      const aBest = a.badge === 'bestseller' ? 1 : 0;
      const bBest = b.badge === 'bestseller' ? 1 : 0;
      if (aBest !== bBest) return bBest - aBest;
      return (b.reviewCount || 0) - (a.reviewCount || 0);
    })
    .slice(0, 8);

  const pantryHighlights = products
    .filter((p) => (p.category === 'pantry-grains' || p.category === 'condiments-canned') && p.stock > 0)
    .slice(0, 4);

  return (
    <>
      {pantryHighlights.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-brand-green-soft text-brand-green flex items-center justify-center font-bold">
                <ShoppingBasket className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-brand-ink">
                  Cooking &amp; Pantry Essentials
                </h2>
                <p className="text-xs text-brand-muted">
                  Sealed cooking oils, tomato pastes, seasonings, and grains ready for dispatch.
                </p>
              </div>
            </div>
            <Link href="/shop?cat=pantry-grains" className="text-xs font-bold text-brand-green hover:underline">
              Explore Pantry &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {pantryHighlights.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-brand-ink">Popular This Week</h2>
            <p className="text-xs text-brand-muted">
              The staples Nigerian households reorder most.
              {loading && <span className="ml-2 text-brand-green font-semibold">Syncing live stock…</span>}
            </p>
          </div>
          <Link href="/shop" className="text-xs font-bold text-brand-green hover:underline">
            Browse All {products.length} Items &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {featuredProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </>
  );
}
