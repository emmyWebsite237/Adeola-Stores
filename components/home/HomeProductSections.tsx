'use client';

import Link from 'next/link';
import { Tag } from 'lucide-react';
import { useStoreProducts } from '@/lib/useStoreProducts';
import ProductCard from '@/components/product/ProductCard';

export default function HomeProductSections() {
  const { products } = useStoreProducts();
  const featuredProducts = products.slice(0, 8);
  const dealProducts = products.filter((p) => p.oldPrice).slice(0, 4);

  return (
    <>
      {/* 4. FLASH DEALS / PRICE DROPS */}
      {dealProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-brand-coral-soft text-brand-coral flex items-center justify-center font-bold">
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-brand-ink">Price Drops &amp; Deals</h2>
                <p className="text-xs text-brand-muted">Discounted while stock lasts — no coupon needed.</p>
              </div>
            </div>
            <Link href="/shop" className="text-xs font-bold text-brand-green hover:underline">
              See All Deals &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {dealProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 5. POPULAR EVERYDAY GROCERIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-brand-ink">Popular This Week</h2>
            <p className="text-xs text-brand-muted">The staples Nigerian households reorder most.</p>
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
