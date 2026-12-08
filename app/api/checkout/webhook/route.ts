import { NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { processReferralRewardOnOrder } from '@/lib/referrals';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

export async function POST(request: Request) {
  try {
    if (
      !PAYSTACK_SECRET_KEY ||
      PAYSTACK_SECRET_KEY.includes('placeholder') ||
      PAYSTACK_SECRET_KEY.includes('sample_key')
    ) {
      return NextResponse.json(
        { error: 'Paystack webhook secret is not configured.' },
        { status: 503 }
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get('x-paystack-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing Paystack signature' }, { status: 401 });
    }

    const hash = crypto
      .createHmac('sha512', PAYSTACK_SECRET_KEY)
      .update(rawBody)
      .digest('hex');

    const hashBuf = Buffer.from(hash);
    const sigBuf = Buffer.from(signature);
    if (hashBuf.length !== sigBuf.length || !crypto.timingSafeEqual(hashBuf, sigBuf)) {
      return NextResponse.json({ error: 'Invalid Paystack signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);

    if (event.event === 'charge.success' && event.data?.currency === 'NGN') {
      const reference = event.data?.reference;
      const amountPaid = Number(event.data?.amount || 0) / 100;
      const customerEmail = event.data?.customer?.email || '';

      if (reference && isServerSupabaseConfigured) {
        const ordRes = await fetch(
          `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(reference)}&select=user_id,customer_email,total,payment_status&limit=1`,
          { headers: supabaseServiceHeaders(), cache: 'no-store' }
        );

        let orderUserId: string | null = null;
        let orderEmail: string = customerEmail;
        let orderTotal = 0;

        if (ordRes.ok) {
          const rows = await ordRes.json();
          if (Array.isArray(rows) && rows.length > 0) {
            orderUserId = rows[0].user_id || null;
            orderEmail = rows[0].customer_email || customerEmail;
            orderTotal = Number(rows[0].total || 0);

            // Only mark paid if paid amount covers order total
            if (amountPaid >= orderTotal - 1 && rows[0].payment_status !== 'paid') {
              await fetch(
                `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(reference)}`,
                {
                  method: 'PATCH',
                  headers: supabaseServiceHeaders(),
                  body: JSON.stringify({
                    payment_status: 'paid',
                    fulfillment_status: 'confirmed',
                    updated_at: new Date().toISOString(),
                  }),
                }
              );
            }
          }
        }

        if (orderUserId && amountPaid >= orderTotal - 1) {
          await processReferralRewardOnOrder({
            userId: orderUserId,
            customerEmail: orderEmail,
            orderReference: reference,
            orderAmount: amountPaid,
            paymentMethod: 'paystack',
            paystackSuccess: true,
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Paystack webhook error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
