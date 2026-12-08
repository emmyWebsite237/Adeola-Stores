'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  ShoppingBag,
  Check,
  Zap,
  Truck,
  ArrowRight,
  Flame,
  HeartHandshake,
} from 'lucide-react';
import { formatNaira } from '@/lib/utils';
import { useCartStore } from '@/lib/store/useCartStore';
import { STUDENT_PACKS, StudentPack } from '@/data/bundles';
import { Product } from '@/types/product';

export default function StudentPage() {
  const [addedPackId, setAddedPackId] = useState<string | null>(null);
  const addItem = useCartStore((s) => s.addItem);

  const handleAddPack = (pack: StudentPack) => {
    const packProduct: Product = {
      id: `bundle-${pack.id}`,
      name: pack.name,
      category: 'student-campus-deals',
      price: pack.price,
      size: `${pack.items.length}-Item Campus Pack`,
      image: '/images/products/super-pack-indomie-carton.webp',
      rating: 4.9,
      reviewCount: 0,
      stock: 50,
      short: pack.tagline,
      description: `Includes: ${pack.items.map((it) => `${it.name} (${it.size})`).join(', ')}`,
      features: pack.items.map((it) => `${it.name} — ${it.size}`),
      specs: { 'Pack Contents': `${pack.items.length} items` },
    };
    addItem(packProduct, 1);
    setAddedPackId(pack.id);
    setTimeout(() => setAddedPackId(null), 2500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="relative rounded-3xl bg-gradient-to-br from-emerald-950 via-[#14532d] to-teal-900 text-white p-6 sm:p-12 shadow-2xl overflow-hidden border border-emerald-700/40">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400 text-amber-950 text-xs font-black uppercase tracking-wider shadow-sm">
            <GraduationCap className="w-4 h-4 text-amber-950" />
            <span>Campus &amp; Student Survival Store</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
            Pocket-Friendly Student Groceries &amp; Dorm Packs
          </h1>

          <p className="text-xs sm:text-base text-emerald-100/90 leading-relaxed">
            Skip market stress and get bulk noodles, custard, milk, pasta, and cooking essentials delivered straight to your hostel or campus residence in Lagos.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-amber-300 text-xs font-extrabold border border-white/15 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" /> Fast Lagos Hostel Delivery
            </span>
            <span className="px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-emerald-200 text-xs font-extrabold border border-white/15 flex items-center gap-1.5">
              <HeartHandshake className="w-3.5 h-3.5" /> Split Orders with Roommates
            </span>
          </div>
        </div>

        <div className="absolute -right-8 -bottom-10 opacity-10 pointer-events-none">
          <GraduationCap className="w-80 h-80 text-amber-300" />
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-line-2 pb-4">
          <div>
            <h2 className="text-2xl font-black text-brand-ink tracking-tight flex items-center gap-2">
              <Flame className="w-6 h-6 text-amber-500 fill-amber-500" /> Curated Campus Survival Bundles
            </h2>
            <p className="text-xs text-brand-muted mt-0.5">
              Long-lasting, non-perishable staples assembled for dorm and apartment living.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {STUDENT_PACKS.map((pack) => {
            const isAdded = addedPackId === pack.id;

            return (
              <div
                key={pack.id}
                className="bg-white rounded-3xl border border-emerald-100 shadow-card hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between group hover:border-emerald-300"
              >
                <div className="p-6 sm:p-8 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="px-3.5 py-1 rounded-full bg-amber-400 text-amber-950 text-[11px] font-black uppercase tracking-wider shadow-xs">
                      {pack.badge}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      {pack.items.length} Items
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl sm:text-2xl font-black text-brand-ink group-hover:text-brand-green transition-colors">
                      {pack.name}
                    </h3>
                    <p className="text-xs text-brand-muted mt-1 leading-relaxed">
                      {pack.tagline}
                    </p>
                  </div>

                  <div className="bg-emerald-50/50 rounded-2xl p-4 sm:p-5 border border-emerald-100/80 space-y-2.5">
                    <span className="text-[11px] font-black uppercase text-emerald-900 tracking-wider block">
                      Inside this Dorm Pack ({pack.items.length} Items):
                    </span>
                    <div className="space-y-1.5">
                      {pack.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs text-slate-800">
                          <span className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            {it.name}
                          </span>
                          <span className="font-extrabold text-brand-green text-[11px] bg-white px-2 py-0.5 rounded-md border border-emerald-100 shadow-2xs">
                            {it.size}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-6 sm:p-8 pt-0 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
                  <div>
                    <div className="text-2xl font-black text-brand-ink">
                      {formatNaira(pack.price)}
                    </div>
                    <div className="text-xs text-slate-500">
                      Complete dorm bundle
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddPack(pack)}
                    className={`w-full sm:w-auto px-6 py-3.5 rounded-full font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer ${
                      isAdded
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-gradient-to-r from-emerald-800 via-brand-green to-teal-800 hover:brightness-110 text-white shadow-emerald-900/20'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Pack Added to Basket!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        <span>Add Pack to Basket</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl bg-white border border-emerald-200/80 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black">
            <Truck className="w-3.5 h-3.5 text-brand-green" />
            <span>Hostel &amp; Campus Coverage</span>
          </div>
          <h3 className="text-lg sm:text-xl font-black text-slate-900">
            Delivering to UNILAG, LASU, YabaTech, PAU &amp; Off-Campus Hostels
          </h3>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Order individually or team up with roommates to hit ₦50,000 and unlock <strong>Free Lagos Delivery</strong>. Just enter your hostel name, room, or street at checkout!
          </p>
        </div>

        <Link
          href="/shop"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-brand-green hover:bg-brand-green-dark text-white font-extrabold text-xs whitespace-nowrap shadow-md transition-all"
        >
          <span>Shop All Groceries</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
