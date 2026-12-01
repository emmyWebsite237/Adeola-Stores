import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { SUPABASE_URL, supabaseServiceHeaders } from '@/lib/db/serverAdmin';
import { processReferralRewardOnOrder } from '@/lib/referrals';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-paystack-signature');

    // Verify webhook signature when Paystack secret key is configured
    if (PAYSTACK_SECRET_KEY && !PAYSTACK_SECRET_KEY.includes('placeholder')) {
      if (!signature) {
        return NextResponse.json({ error: 'Missing Paystack signature' }, { status: 401 });
      }
      const hash = crypto
        .createHmac('sha512', PAYSTACK_SECRET_KEY)
        .update(rawBody)
        .digest('hex');

      if (hash !== signature) {
        return NextResponse.json({ error: 'Invalid Paystack signature' }, { status: 401 });
      }
    }

    const event = JSON.parse(rawBody);

    if (event.event === 'charge.success') {
      const reference = event.data?.reference;
      const amountPaid = (event.data?.amount || 0) / 100; // kobo to naira
      const customerEmail = event.data?.customer?.email || '';

      console.log(`Paystack payment verified for ref: ${reference}, amount: ₦${amountPaid}`);

      if (reference) {
        // Update store_orders payment status
        await fetch(`${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(reference)}`, {
          method: 'PATCH',
          headers: supabaseServiceHeaders(),
          body: JSON.stringify({
            payment_status: 'paid',
            fulfillment_status: 'processing',
            updated_at: new Date().toISOString(),
          }),
        });

        // Look up order to get user_id & trigger idempotent ₦100 referral bonus if eligible
        const ordRes = await fetch(
          `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(reference)}&select=user_id,customer_email,total&limit=1`,
          { headers: supabaseServiceHeaders(), cache: 'no-store' }
        );
        let orderUserId: string | null = null;
        let orderEmail: string = customerEmail;
        if (ordRes.ok) {
          const rows = await ordRes.json();
          if (Array.isArray(rows) && rows.length > 0) {
            orderUserId = rows[0].user_id || null;
            orderEmail = rows[0].customer_email || customerEmail;
          }
        }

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

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Paystack webhook error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
