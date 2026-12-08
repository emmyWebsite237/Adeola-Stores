import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { processReferralRewardOnOrder } from '@/lib/referrals';
import { getAuthenticatedCustomer } from '@/lib/auth/serverAuth';
import {
  FREE_DELIVERY_THRESHOLD,
  getAuthoritativeBundles,
  getServerCatalog,
  resolveDeliveryZone,
} from '@/lib/catalog/serverCatalog';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

export async function POST(request: Request) {
  try {
    if (!isServerSupabaseConfigured) {
      return NextResponse.json(
        { success: false, error: 'Database is not configured on the server.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { reference, orderData } = body;

    if (!reference || !orderData || !Array.isArray(orderData.items) || orderData.items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Payment reference and order items are required.' },
        { status: 400 }
      );
    }

    const cleanRef = String(reference).trim();
    const paymentMethod = orderData.paymentMethod === 'wallet' ? 'wallet' : 'paystack';
    const customer = await getAuthenticatedCustomer(request);

    if (paymentMethod === 'wallet' && !customer) {
      return NextResponse.json(
        { success: false, error: 'Authentication required for wallet checkout.' },
        { status: 401 }
      );
    }

    // 1. Check if this reference already exists as a paid order (prevent overwrite / replay)
    const existingOrderRes = await fetch(
      `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(cleanRef)}&select=id,payment_status&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );
    if (existingOrderRes.ok) {
      const existingRows = await existingOrderRes.json();
      if (Array.isArray(existingRows) && existingRows.length > 0) {
        if (existingRows[0].payment_status === 'paid') {
          return NextResponse.json(
            { success: false, error: 'Order reference has already been paid and recorded.' },
            { status: 409 }
          );
        }
      }
    }

    // 2. Authoritative server-side pricing & stock validation
    const [catalog, bundles] = await Promise.all([
      getServerCatalog(),
      Promise.resolve(getAuthoritativeBundles()),
    ]);
    const catalogMap = new Map(catalog.map((p) => [p.id, p]));
    const bundleMap = new Map(bundles.map((b) => [b.id, b]));

    const validatedItems: Array<{
      id: string;
      name: string;
      size: string;
      qty: number;
      price: number;
    }> = [];
    const stockUpdates: Array<{ product: any; nextStock: number }> = [];

    for (const rawItem of orderData.items) {
      const itemId = String(rawItem?.id || rawItem?.productId || '').trim();
      const qty = Math.floor(Number(rawItem?.qty || rawItem?.quantity || 0));

      if (!itemId || !Number.isFinite(qty) || qty <= 0 || qty > 99) {
        return NextResponse.json(
          { success: false, error: 'Invalid item quantity in order.' },
          { status: 400 }
        );
      }

      const prod = catalogMap.get(itemId);
      const bundle = bundleMap.get(itemId);
      const authoritative = prod || bundle;

      if (!authoritative) {
        return NextResponse.json(
          { success: false, error: `Unknown product in order: ${itemId}` },
          { status: 400 }
        );
      }

      if (prod && prod.stock < qty) {
        return NextResponse.json(
          {
            success: false,
            error: `Insufficient stock for ${prod.name} (available: ${prod.stock}).`,
          },
          { status: 409 }
        );
      }

      validatedItems.push({
        id: authoritative.id,
        name: authoritative.name,
        size: authoritative.size,
        qty,
        price: authoritative.price,
      });

      if (prod) {
        stockUpdates.push({
          product: prod,
          nextStock: Math.max(0, prod.stock - qty),
        });
      }
    }

    const serverSubtotal = validatedItems.reduce((sum, it) => sum + it.price * it.qty, 0);
    const zone = resolveDeliveryZone(orderData.zoneId || orderData.zone);
    const serverDeliveryFee = serverSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : zone.fee;
    const serverTotal = serverSubtotal + serverDeliveryFee;

    if (serverTotal <= 0) {
      return NextResponse.json(
        { success: false, error: 'Order total must be positive.' },
        { status: 400 }
      );
    }

    // 3. Verify payment strictly
    let isVerified = false;
    let paystackConfirmed = false;
    let paystackData: any = null;

    if (paymentMethod === 'wallet' && customer) {
      const walletTxRes = await fetch(
        `${SUPABASE_URL}/rest/v1/wallet_transactions?reference=eq.${encodeURIComponent(cleanRef)}&type=eq.payment&user_id=eq.${encodeURIComponent(customer.id)}&select=id,user_id,amount`,
        { headers: supabaseServiceHeaders(), cache: 'no-store' }
      );
      if (walletTxRes.ok) {
        const txs = await walletTxRes.json();
        if (Array.isArray(txs) && txs.length > 0) {
          const tx = txs[0];
          if (Math.abs(Number(tx.amount)) >= serverTotal) {
            isVerified = true;
          }
        }
      }

      if (!isVerified) {
        return NextResponse.json(
          { success: false, error: 'Matching wallet payment transaction not found.' },
          { status: 402 }
        );
      }
    } else {
      if (
        !PAYSTACK_SECRET_KEY ||
        PAYSTACK_SECRET_KEY.includes('placeholder') ||
        PAYSTACK_SECRET_KEY.includes('sample_key')
      ) {
        return NextResponse.json(
          { success: false, error: 'Paystack verification is not configured on the server.' },
          { status: 503 }
        );
      }

      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
        {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          cache: 'no-store',
        }
      );

      const verifyJson = await verifyRes.json();
      if (
        verifyJson.status &&
        verifyJson.data?.status === 'success' &&
        verifyJson.data?.currency === 'NGN'
      ) {
        const paidNaira = Number(verifyJson.data.amount || 0) / 100;
        if (paidNaira >= serverTotal - 1) {
          isVerified = true;
          paystackConfirmed = true;
          paystackData = verifyJson.data;
        }
      }

      if (!isVerified) {
        return NextResponse.json(
          { success: false, error: 'Paystack payment verification failed or amount mismatch.' },
          { status: 402 }
        );
      }
    }

    // 4. Persist order to Supabase using authoritative values
    const customerEmail = String(orderData.email || customer?.email || '').trim();
    const userId = customer?.id || null;

    const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/store_orders?on_conflict=reference`, {
      method: 'POST',
      headers: supabaseServiceHeaders({
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify([
        {
          reference: cleanRef,
          user_id: userId,
          customer_name:
            String(orderData.name || '').trim() ||
            `${orderData.firstName || ''} ${orderData.lastName || ''}`.trim() ||
            'Customer',
          customer_email: customerEmail,
          customer_phone: String(orderData.phone || '').trim(),
          delivery_address: String(orderData.address || '').trim(),
          delivery_zone: zone.name,
          items: validatedItems,
          subtotal: serverSubtotal,
          delivery_fee: serverDeliveryFee,
          discount: 0,
          vat: 0,
          total: serverTotal,
          payment_method:
            paymentMethod === 'wallet'
              ? 'Ladydee Customer Wallet (Paid)'
              : 'Paystack Online (Paid)',
          payment_status: 'paid',
          fulfillment_status: 'confirmed',
          updated_at: new Date().toISOString(),
        },
      ]),
    });

    if (!insertRes.ok) {
      const errText = await insertRes.text();
      return NextResponse.json(
        { success: false, error: `Failed to record order: ${errText}` },
        { status: 500 }
      );
    }

    // 5. Deduct stock for catalog products
    if (stockUpdates.length > 0) {
      const now = new Date().toISOString();
      const stockPayload = stockUpdates.map(({ product, nextStock }) => ({
        id: product.id,
        name: product.name,
        category: product.category,
        price: product.price,
        size: product.size,
        image: product.image,
        short: product.short,
        description: product.description,
        stock: nextStock,
        updated_at: now,
      }));
      await fetch(`${SUPABASE_URL}/rest/v1/store_products?on_conflict=id`, {
        method: 'POST',
        headers: supabaseServiceHeaders({ Prefer: 'resolution=merge-duplicates' }),
        body: JSON.stringify(stockPayload),
      }).catch((e) => console.warn('[Checkout stock update warning]:', e));
    }

    // 6. Trigger ₦100 Referral Bonus ONLY when Paystack payment genuinely succeeded for a registered user
    let referralResult: { triggered: boolean; reason?: string } = { triggered: false };
    if (paymentMethod === 'paystack' && paystackConfirmed && userId) {
      referralResult = await processReferralRewardOnOrder({
        userId,
        customerEmail,
        orderReference: cleanRef,
        orderAmount: serverTotal,
        paymentMethod,
        paystackSuccess: true,
      });
    }

    return NextResponse.json({
      success: true,
      verified: true,
      paystackConfirmed,
      referralTriggered: referralResult.triggered,
      reference: cleanRef,
      serverTotals: {
        subtotal: serverSubtotal,
        deliveryFee: serverDeliveryFee,
        total: serverTotal,
        items: validatedItems,
      },
      data: paystackData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
