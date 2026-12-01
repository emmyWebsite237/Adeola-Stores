import { NextResponse } from 'next/server';
import { SUPABASE_URL, supabaseServiceHeaders } from '@/lib/db/serverAdmin';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

export async function POST(req: Request) {
  try {
    const { userId, amount, reference } = await req.json();

    if (!userId || !amount || Number(amount) <= 0 || !reference) {
      return NextResponse.json(
        { error: 'Valid userId, positive amount, and reference are required.' },
        { status: 400 }
      );
    }

    const depositAmount = Number(amount);

    // 1. Prevent replay/duplicate credits for the same Paystack reference
    const dupCheckRes = await fetch(
      `${SUPABASE_URL}/rest/v1/wallet_transactions?reference=eq.${encodeURIComponent(reference)}&select=id&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );
    if (dupCheckRes.ok) {
      const existing = await dupCheckRes.json();
      if (Array.isArray(existing) && existing.length > 0) {
        return NextResponse.json(
          { error: 'This payment reference has already been credited to your wallet.' },
          { status: 409 }
        );
      }
    }

    // 2. Verify with Paystack API whenever PAYSTACK_SECRET_KEY is configured
    if (
      PAYSTACK_SECRET_KEY &&
      !PAYSTACK_SECRET_KEY.includes('placeholder') &&
      !PAYSTACK_SECRET_KEY.includes('sample_key')
    ) {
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
      if (!verifyJson.status || verifyJson.data?.status !== 'success') {
        return NextResponse.json(
          { error: 'Paystack payment could not be verified as successful.' },
          { status: 402 }
        );
      }

      const paidNaira = Number(verifyJson.data.amount || 0) / 100;
      if (paidNaira < depositAmount) {
        return NextResponse.json(
          { error: `Paid amount (₦${paidNaira.toLocaleString()}) is less than requested deposit.` },
          { status: 400 }
        );
      }
    }

    // 3. Fetch current user profile
    const profileRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,wallet_balance,email,full_name`,
      {
        headers: supabaseServiceHeaders(),
        cache: 'no-store',
      }
    );

    if (!profileRes.ok) {
      return NextResponse.json({ error: 'Failed to find user profile.' }, { status: 404 });
    }

    const profiles = await profileRes.json();
    if (!profiles || profiles.length === 0) {
      return NextResponse.json({ error: 'User profile does not exist.' }, { status: 404 });
    }

    const currentBalance = Number(profiles[0].wallet_balance || 0);
    const newBalance = currentBalance + depositAmount;

    // 4. Update wallet balance
    const updateRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: supabaseServiceHeaders({
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        wallet_balance: newBalance,
        updated_at: new Date().toISOString(),
      }),
    });

    if (!updateRes.ok) {
      return NextResponse.json({ error: 'Failed to update wallet balance.' }, { status: 500 });
    }

    // 5. Record wallet transaction
    await fetch(`${SUPABASE_URL}/rest/v1/wallet_transactions`, {
      method: 'POST',
      headers: supabaseServiceHeaders(),
      body: JSON.stringify({
        user_id: userId,
        amount: depositAmount,
        type: 'deposit',
        reference,
        description: `Wallet top-up via Paystack`,
        balance_after: newBalance,
      }),
    });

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
