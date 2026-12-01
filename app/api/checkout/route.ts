import { NextResponse } from 'next/server';
import { SUPABASE_URL, supabaseServiceHeaders } from '@/lib/db/serverAdmin';
import { processReferralRewardOnOrder } from '@/lib/referrals';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { reference, orderData } = body;

    if (!reference) {
      return NextResponse.json(
        { success: false, error: 'Payment reference is required' },
        { status: 400 }
      );
    }

    const paymentMethod = orderData?.paymentMethod || 'paystack';
    const orderTotal = Number(orderData?.total || 0);
    const userId = orderData?.user_id || null;
    const customerEmail = orderData?.email || '';

    let isVerified = false;
    let paystackConfirmed = false;
    let paystackData: any = null;

    if (paymentMethod === 'wallet') {
      // Verify that /api/wallet/pay recorded a matching deduction in wallet_transactions
      const walletTxRes = await fetch(
        `${SUPABASE_URL}/rest/v1/wallet_transactions?reference=eq.${encodeURIComponent(reference)}&type=eq.payment&select=id,user_id,amount`,
        { headers: supabaseServiceHeaders(), cache: 'no-store' }
      );
      if (walletTxRes.ok) {
        const txs = await walletTxRes.json();
        if (Array.isArray(txs) && txs.length > 0) {
          const tx = txs[0];
          if ((!userId || tx.user_id === userId) && Math.abs(Number(tx.amount)) >= orderTotal) {
            isVerified = true;
          }
        }
      }
    } else if (
      PAYSTACK_SECRET_KEY &&
      !PAYSTACK_SECRET_KEY.includes('placeholder') &&
      !PAYSTACK_SECRET_KEY.includes('sample_key')
    ) {
      // Live / Test Paystack Secret verification
      try {
        const verifyRes = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
          {
            headers: {
              Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
              'Content-Type': 'application/json',
            },
            cache: 'no-store',
          }
        );

        const verifyJson = await verifyRes.json();
        if (verifyJson.status && verifyJson.data?.status === 'success') {
          const paidNaira = Number(verifyJson.data.amount || 0) / 100;
          if (orderTotal <= 0 || paidNaira >= orderTotal - 1) {
            isVerified = true;
            paystackConfirmed = true;
            paystackData = verifyJson.data;
          }
        }
      } catch (err) {
        console.error('Error verifying with Paystack API:', err);
      }
    } else {
      // Sandbox / non-live mode when PAYSTACK_SECRET_KEY is not configured yet
      isVerified =
        reference.startsWith('LDM-') ||
        reference.startsWith('LADYDEE-') ||
        reference.startsWith('ADEOLA-') ||
        reference.startsWith('T');
    }

    // Persist order to Supabase using service role key (upsert by reference to avoid duplicates)
    if (orderData) {
      try {
        const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/store_orders?on_conflict=reference`, {
          method: 'POST',
          headers: supabaseServiceHeaders({
            Prefer: 'resolution=merge-duplicates',
          }),
          body: JSON.stringify([
            {
              reference,
              user_id: userId,
              customer_name:
                orderData.name ||
                `${orderData.firstName || ''} ${orderData.lastName || ''}`.trim() ||
                'Customer',
              customer_email: customerEmail,
              customer_phone: orderData.phone || '',
              delivery_address: orderData.address || '',
              delivery_zone: orderData.zone || 'Lagos Mainland',
              items: orderData.items || [],
              subtotal: Number(orderData.subtotal || 0),
              delivery_fee: Number(orderData.deliveryFee || 0),
              discount: Number(orderData.discount || 0),
              vat: Number(orderData.vat || 0),
              total: orderTotal,
              payment_method: orderData.method || paymentMethod,
              payment_status: isVerified ? 'paid' : 'pending',
              fulfillment_status: isVerified ? 'confirmed' : 'pending',
              updated_at: new Date().toISOString(),
            },
          ]),
        });

        if (!insertRes.ok) {
          const errText = await insertRes.text();
          console.warn('Supabase store_orders upsert notice:', errText);
        }
      } catch (dbErr) {
        console.warn('Supabase store_orders error:', dbErr);
      }
    }

    // Trigger ₦100 Referral Bonus ONLY when Paystack payment genuinely succeeded
    let referralResult: { triggered: boolean; reason?: string } = { triggered: false };
    if (paymentMethod === 'paystack' && isVerified && paystackConfirmed) {
      referralResult = await processReferralRewardOnOrder({
        userId,
        customerEmail,
        orderReference: reference,
        orderAmount: orderTotal,
        paymentMethod,
        paystackSuccess: true,
      });
    }

    return NextResponse.json({
      success: true,
      verified: isVerified,
      paystackConfirmed,
      referralTriggered: referralResult.triggered,
      reference,
      data: paystackData,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
