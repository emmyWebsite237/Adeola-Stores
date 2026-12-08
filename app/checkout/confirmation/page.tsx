'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Printer, ArrowRight } from 'lucide-react';
import { formatNaira } from '@/lib/utils';

export default function OrderConfirmationPage() {
  const [order, setOrder] = useState<any>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem('latest_order');
    if (saved) {
      try {
        setOrder(JSON.parse(saved));
      } catch {}
    }
  }, []);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-brand-line p-6 sm:p-10 shadow-card text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-brand-green-soft text-brand-green flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
        </div>

        <div>
          <span className="text-xs font-bold text-brand-green uppercase tracking-wider block mb-1">
            Order Confirmed &amp; Received
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">
            Thank you for shopping with Ladydee Minimart!
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted mt-1 max-w-md mx-auto">
            Your order has been securely confirmed and passed to our Lagos packing warehouse for dispatch.
          </p>
        </div>

        {order ? (
          <div className="bg-[#fbfcfb] rounded-2xl border border-brand-line p-5 text-left space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-line-2">
              <div>
                <span className="text-gray-400 block text-[10px] uppercase">Order Reference</span>
                <span className="font-extrabold text-brand-ink text-sm">{order.reference}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase">Payment Method</span>
                <span className="font-bold text-brand-green">{order.method}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase">Delivery Zone</span>
                <span className="font-bold text-brand-ink">{order.zone}</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <span className="text-[11px] font-extrabold uppercase text-brand-ink block mb-1">
                Ordered Groceries:
              </span>
              {Array.isArray(order.items) &&
                order.items.map((it: any, idx: number) => {
                  const itemName = it.name || it.product?.name || 'Grocery Item';
                  const itemSize = it.size || it.product?.size || '';
                  const itemQty = Number(it.qty ?? it.quantity ?? 1);
                  const itemPrice = Number(it.price ?? it.product?.price ?? 0);
                  return (
                    <div key={it.id || idx} className="flex justify-between text-gray-700 py-1">
                      <span>
                        • {itemName} {itemSize ? `(${itemSize})` : ''} &times; {itemQty}
                      </span>
                      <span className="font-bold text-brand-ink">
                        {formatNaira(itemPrice * itemQty)}
                      </span>
                    </div>
                  );
                })}
            </div>

            <div className="pt-3 border-t border-brand-line-2 space-y-1.5 text-xs">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal</span>
                <span>{formatNaira(Number(order.subtotal || 0))}</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>Delivery Fee</span>
                <span>{Number(order.deliveryFee) === 0 ? 'FREE' : formatNaira(Number(order.deliveryFee || 0))}</span>
              </div>
              <div className="flex justify-between font-extrabold text-brand-ink text-sm pt-2 border-t border-brand-line-2">
                <span>Total Paid</span>
                <span className="text-brand-green">{formatNaira(Number(order.total || 0))}</span>
              </div>
            </div>

            <div className="pt-2 text-[11px] text-gray-500">
              <p>
                <strong>Delivering to:</strong> {order.name} ({order.phone}), {order.address}, {order.city}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-brand-muted">
            No recent order found in this browser session. You can view your full order history in your account.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
          {order && (
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2.5 rounded-full bg-white border border-brand-line hover:bg-gray-50 text-xs font-bold text-brand-ink flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
          )}
          <Link
            href="/account"
            className="px-6 py-2.5 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold shadow-md shadow-brand-green/20 flex items-center gap-1.5"
          >
            <span>Track Order Status</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
