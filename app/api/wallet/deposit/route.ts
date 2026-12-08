import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { getAuthenticatedCustomer } from '@/lib/auth/serverAuth';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

export async function POST(req: Request) {
  try {
    if (!isServerSupabaseConfigured) {
      return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
    }

    const customer = await getAuthenticatedCustomer(req);
    if (!customer) {
      return NextResponse.json(
        { error: 'Please sign in to fund your Ladydee Wallet.' },
        { status: 401 }
      );
    }

    if (
      !PAYSTACK_SECRET_KEY ||
      PAYSTACK_SECRET_KEY.includes('placeholder') ||
      PAYSTACK_SECRET_KEY.includes('sample_key')
    ) {
      return NextResponse.json(
        { error: 'Payment gateway is not configured on the server.' },
        { status: 503 }
      );
    }

    const { amount, reference } = await req.json();
    const depositAmount = Number(amount);

    if (!Number.isFinite(depositAmount) || depositAmount < 500 || !reference) {
      return NextResponse.json(
        { error: 'Minimum wallet deposit of ₦500 and valid Paystack reference are required.' },
        { status: 400 }
      );
    }

    const cleanRef = String(reference).trim();

    // 1. Prevent replay/duplicate credits across wallet_transactions and store_orders
    const [walletDupRes, orderDupRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/wallet_transactions?reference=eq.${encodeURIComponent(cleanRef)}&select=id&limit=1`,
        { headers: supabaseServiceHeaders(), cache: 'no-store' }
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(cleanRef)}&select=id&limit=1`,
        { headers: supabaseServiceHeaders(), cache: 'no-store' }
      ),
    ]);

    if (walletDupRes.ok) {
      const existing = await walletDupRes.json();
      if (Array.isArray(existing) && existing.length > 0) {
        return NextResponse.json(
          { error: 'This payment reference has already been credited to your wallet.' },
          { status: 409 }
        );
      }
    }
    if (orderDupRes.ok) {
      const existingOrder = await orderDupRes.json();
      if (Array.isArray(existingOrder) && existingOrder.length > 0) {
        return NextResponse.json(
          { error: 'This reference belongs to an order and cannot be credited to a wallet.' },
          { status: 409 }
        );
      }
    }

    // 2. Verify strictly with Paystack API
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
      !verifyJson.status ||
      verifyJson.data?.status !== 'success' ||
      verifyJson.data?.currency !== 'NGN'
    ) {
      return NextResponse.json(
        { error: 'Paystack payment could not be verified as a successful NGN transaction.' },
        { status: 402 }
      );
    }

    const paidNaira = Number(verifyJson.data.amount || 0) / 100;
    if (!Number.isFinite(paidNaira) || paidNaira < depositAmount) {
      return NextResponse.json(
        { error: `Paid amount (₦${paidNaira.toLocaleString()}) is less than requested deposit.` },
        { status: 400 }
      );
    }

    // 3. Fetch current user profile
    const profileRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}&select=id,wallet_balance,email,full_name`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );

    if (!profileRes.ok) {
      return NextResponse.json({ error: 'Failed to find user profile.' }, { status: 404 });
    }

    const profiles = await profileRes.json();
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (!profile) {
      return NextResponse.json({ error: 'User profile does not exist.' }, { status: 404 });
    }

    const currentBalance = Number(profile.wallet_balance || 0);
    const newBalance = Math.round((currentBalance + paidNaira) * 100) / 100;

    // 4. Update wallet balance with optimistic concurrency check
    const updateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}&wallet_balance=eq.${encodeURIComponent(String(profile.wallet_balance ?? 0))}`,
      {
        method: 'PATCH',
        headers: supabaseServiceHeaders({ Prefer: 'return=representation' }),
        body: JSON.stringify({
          wallet_balance: newBalance,
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!updateRes.ok) {
      return NextResponse.json({ error: 'Failed to update wallet balance.' }, { status: 500 });
    }

    const updatedRows = await updateRes.json();
    if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
      return NextResponse.json(
        { error: 'Concurrent wallet update detected. Please refresh and verify.' },
        { status: 409 }
      );
    }

    // 5. Record wallet transaction
    const txRes = await fetch(`${SUPABASE_URL}/rest/v1/wallet_transactions`, {
      method: 'POST',
      headers: supabaseServiceHeaders(),
      body: JSON.stringify({
        user_id: customer.id,
        amount: paidNaira,
        type: 'deposit',
        reference: cleanRef,
        description: `Wallet top-up via Paystack`,
        balance_after: newBalance,
      }),
    });

    if (!txRes.ok) {
      return NextResponse.json(
        { error: 'Wallet credited, but failed to log transaction history.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Wallet funded successfully',
      newBalance,
    });
  } catch (error: any) {
    console.error('[Wallet Deposit Error]:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
