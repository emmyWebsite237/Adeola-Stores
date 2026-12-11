'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Clock, MapPin, Truck, ShieldCheck, ArrowRight } from 'lucide-react';
import { DELIVERY_ZONES } from '@/data/products';
import { formatNaira } from '@/lib/utils';
import { useCartStore } from '@/lib/store/useCartStore';

const TRUSTED_BRANDS = [
  'Peak Milk',
  'Golden Penny',
  'Indomie',
  "Devon King's",
  'Gino',
  'Knorr',
  'Checkers',
  'Nestlé NAN',
  'Titus',
  'Dangote Sugar',
];

function isSameDayWindowWAT(): boolean {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      hour: 'numeric',
      hour12: false,
    });
    const hour = Number(formatter.format(new Date()));
    return Number.isFinite(hour) && hour < 12;
  } catch {
    return true;
  }
}

export default function DeliveryZoneEstimator() {
  const { zoneId, setZoneId, getSubtotal, getFreeDeliveryThreshold } = useCartStore();
  const [sameDayOpen, setSameDayOpen] = useState<boolean | null>(null);

  useEffect(() => {
    setSameDayOpen(isSameDayWindowWAT());
  }, []);

  const selectedZone = DELIVERY_ZONES.find((z) => z.id === zoneId) || DELIVERY_ZONES[0];
  const subtotal = getSubtotal();
  const threshold = getFreeDeliveryThreshold();
  const qualifiesFree = subtotal >= threshold;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      {/* Interactive Delivery Zone & Dispatch Cutoff Card */}
      <div className="bg-white rounded-3xl border border-brand-line shadow-soft p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-green-soft text-brand-green text-xs font-extrabold">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {sameDayOpen === null
                ? 'Same-Day Lagos Dispatch (12:00 PM WAT Cutoff)'
                : sameDayOpen
                ? 'Same-Day Dispatch Open (Order before 12:00 PM WAT)'
                : 'Next-Morning Dispatch (Orders ship first thing tomorrow)'}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-brand-ink tracking-tight">
            Check Delivery Rates for Your Area
          </h2>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Pick your Lagos or Abuja zone to preview dispatch speed and delivery pricing. Orders from{' '}
            <strong className="text-brand-ink">{formatNaira(threshold)}</strong> deliver{' '}
            <strong className="text-brand-green">FREE across Lagos</strong>.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {DELIVERY_ZONES.map((z) => {
              const active = z.id === selectedZone.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setZoneId(z.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all border ${
                    active
                      ? 'bg-brand-green text-white border-brand-green shadow-sm'
                      : 'bg-brand-cream text-brand-ink border-brand-line hover:border-brand-green/50 hover:bg-brand-green-soft'
                  }`}
                >
                  {z.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-gradient-to-br from-brand-cream to-white rounded-2xl border border-brand-line p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-brand-green uppercase tracking-wider">
              <MapPin className="w-4 h-4" />
              <span>{selectedZone.name}</span>
            </div>
            <p className="text-xs sm:text-sm text-brand-ink font-semibold">
              Covers: <span className="text-brand-muted font-medium">{selectedZone.coverage}</span>
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-brand-muted pt-1">
              <span className="inline-flex items-center gap-1.5 font-bold text-brand-ink bg-white px-3 py-1 rounded-full border border-brand-line">
                <Truck className="w-3.5 h-3.5 text-brand-green" />
                ETA: {selectedZone.eta}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-brand-amber" />
                Sealed &amp; verified before dispatch
              </span>
            </div>
          </div>

          <div className="sm:text-right shrink-0 space-y-2 border-t sm:border-t-0 sm:border-l border-brand-line pt-4 sm:pt-0 sm:pl-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-muted block">
              Zone Delivery Fee
            </span>
            <span className="text-2xl font-black text-brand-green block leading-none">
              {qualifiesFree ? 'FREE' : formatNaira(selectedZone.fee)}
            </span>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-ink hover:text-brand-green transition-colors pt-1"
            >
              <span>Shop for {selectedZone.name.split(' ')[0]}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Trusted Nigerian Grocery Brands Strip */}
      <div className="bg-brand-cream/80 rounded-2xl border border-brand-line-2 px-5 py-4 flex flex-col md:flex-row items-center justify-between gap-3">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-muted shrink-0">
          Authentic Original Brands:
        </span>
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-2">
          {TRUSTED_BRANDS.map((brand) => (
            <Link
              key={brand}
              href={`/shop?q=${encodeURIComponent(brand.split(' ')[0])}`}
              className="px-3 py-1 rounded-full bg-white border border-brand-line text-xs font-bold text-brand-ink hover:border-brand-green hover:text-brand-green transition-colors"
            >
              {brand}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
