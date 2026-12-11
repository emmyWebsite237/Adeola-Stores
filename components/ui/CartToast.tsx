'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { CheckCircle2, ShoppingBag, X } from 'lucide-react';
import { useCartStore } from '@/lib/store/useCartStore';

export default function CartToast() {
  const lastAdded = useCartStore((s) => s.lastAdded);
  const clearLastAdded = useCartStore((s) => s.clearLastAdded);

  useEffect(() => {
    if (!lastAdded) return;
    const timer = setTimeout(() => {
      clearLastAdded();
    }, 2800);
    return () => clearTimeout(timer);
  }, [lastAdded, clearLastAdded]);

  if (!lastAdded) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 sm:top-24 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md animate-fadeIn"
    >
      <div className="bg-brand-ink text-white rounded-2xl shadow-2xl border border-white/15 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-brand-green text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate">{lastAdded.name}</p>
            <p className="text-[11px] text-emerald-300 font-semibold">
              Added {lastAdded.quantity > 1 ? `(${lastAdded.quantity})` : ''} to your basket
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/cart"
            onClick={clearLastAdded}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand-amber text-brand-ink text-[11px] font-extrabold hover:bg-amber-300 transition-colors"
          >
            <ShoppingBag className="w-3 h-3" />
            <span>Cart</span>
          </Link>
          <button
            type="button"
            onClick={clearLastAdded}
            aria-label="Dismiss notification"
            className="p-1 text-gray-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
