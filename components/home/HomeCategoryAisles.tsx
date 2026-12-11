'use client';

import Link from 'next/link';
import {
  Wheat,
  Coffee,
  Droplets,
  GlassWater,
  Cookie,
  UtensilsCrossed,
  Baby,
  ArrowRight,
  ShoppingBasket,
} from 'lucide-react';
import { CATEGORIES } from '@/data/products';
import { useStoreProducts } from '@/lib/useStoreProducts';

const ICON_MAP: Record<string, { icon: any; bg: string; text: string }> = {
  'pantry-grains': { icon: Wheat, bg: 'bg-amber-50', text: 'text-amber-700' },
  'breakfast-cereals': { icon: Coffee, bg: 'bg-orange-50', text: 'text-orange-700' },
  'milk-dairy': { icon: Droplets, bg: 'bg-sky-50', text: 'text-sky-700' },
  'beverages-drinks': { icon: GlassWater, bg: 'bg-emerald-50', text: 'text-emerald-700' },
  'snacks-sugar': { icon: Cookie, bg: 'bg-pink-50', text: 'text-pink-700' },
  'condiments-canned': { icon: UtensilsCrossed, bg: 'bg-red-50', text: 'text-red-700' },
  'baby-care': { icon: Baby, bg: 'bg-indigo-50', text: 'text-indigo-700' },
};

export default function HomeCategoryAisles() {
  const { products } = useStoreProducts();

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-green block mb-1">
            Market Aisles
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-ink tracking-tight">
            Shop by Supermarket Aisle
          </h2>
          <p className="text-xs sm:text-sm text-brand-muted mt-1">
            Jump straight to rice &amp; grains, cooking condiments, dairy, drinks, or baby essentials.
          </p>
        </div>

        <Link
          href="/shop"
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-brand-green hover:underline shrink-0"
        >
          <span>View All Aisles</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5 sm:gap-4">
        {CATEGORIES.map((cat) => {
          const catProducts = products.filter((p) => p.category === cat.id);
          const previewImage = catProducts[0]?.image;
          const style = ICON_MAP[cat.id] || {
            icon: ShoppingBasket,
            bg: 'bg-brand-green-soft',
            text: 'text-brand-green',
          };
          const IconComponent = style.icon;

          return (
            <Link
              key={cat.id}
              href={`/shop?cat=${cat.id}`}
              className="group bg-white rounded-2xl border border-brand-line hover:border-brand-green/40 hover:shadow-card transition-all p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`w-10 h-10 rounded-xl ${style.bg} ${style.text} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
                >
                  <IconComponent className="w-5 h-5" />
                </div>
                {previewImage && (
                  <div className="w-11 h-11 rounded-xl bg-[#fbfcfb] border border-brand-line-2 p-1 flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={previewImage}
                      alt={cat.name}
                      loading="lazy"
                      className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                    />
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-extrabold text-xs sm:text-sm text-brand-ink group-hover:text-brand-green transition-colors leading-snug line-clamp-2">
                  {cat.name}
                </h3>
                <p className="text-[11px] text-brand-muted line-clamp-1 mt-0.5">{cat.blurb}</p>
                <span className="inline-block mt-2 text-[10px] font-bold text-brand-green bg-brand-green-soft px-2 py-0.5 rounded-full">
                  {catProducts.length} items
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
