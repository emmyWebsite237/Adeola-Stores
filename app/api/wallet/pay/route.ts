import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  getSettingJson,
  isServerSupabaseConfigured,
  setSettingJson,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { getAuthenticatedCustomer, verifySecret } from '@/lib/auth/serverAuth';

interface PinAttemptState {
  failures: number;
  lockedUntil: number;
}

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export async function POST(req: Request) {
  try {
    if (!isServerSupabaseConfigured) {
      return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
    }

    const customer = await getAuthenticatedCustomer(req);
    if (!customer) {
      return NextResponse.json(
        { error: 'Authentication required to pay with Ladydee Wallet.' },
        { status: 401 }
      );
    }

    const { pin, amount, orderReference, description } = await req.json();
    const payAmount = Number(amount);

    if (
      !pin ||
      !/^\d{4}$/.test(String(pin).trim()) ||
      !Number.isFinite(payAmount) ||
      payAmount <= 0 ||
      !orderReference
    ) {
      return NextResponse.json(
        { error: 'Valid 4-digit PIN, positive numeric amount, and orderReference are required.' },
        { status: 400 }
      );
    }

    const cleanRef = String(orderReference).trim();
    const cleanPin = String(pin).trim();

    // Prevent duplicate payment for the same orderReference
    const dupRes = await fetch(
      `${SUPABASE_URL}/rest/v1/wallet_transactions?reference=eq.${encodeURIComponent(cleanRef)}&select=id&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );
    if (dupRes.ok) {
      const existingTx = await dupRes.json();
      if (Array.isArray(existingTx) && existingTx.length > 0) {
        return NextResponse.json(
          { error: 'This order reference has already been processed.' },
          { status: 409 }
        );
      }
    }

    // Check PIN brute-force lockout
    const lockKey = `wallet_pin_lock_${customer.id}`;
    const lockState = await getSettingJson<PinAttemptState>(lockKey, {
      failures: 0,
      lockedUntil: 0,
    });
    if (lockState.lockedUntil > Date.now()) {
      const minsLeft = Math.ceil((lockState.lockedUntil - Date.now()) / 60000);
      return NextResponse.json(
        { error: `Too many incorrect PIN attempts. Try again in ${minsLeft} minute(s).` },
        { status: 429 }
      );
    }

    // Fetch user profile
    const profileRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}&select=id,wallet_balance,wallet_pin,email,full_name`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );

    if (!profileRes.ok) {
      return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
    }

    const profiles = await profileRes.json();
    const userProfile = Array.isArray(profiles) ? profiles[0] : null;
    if (!userProfile) {
      return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
    }

    if (!userProfile.wallet_pin) {
      return NextResponse.json(
        { error: 'You have not set up a 4-digit Wallet PIN yet. Set your PIN in Account first.' },
        { status: 400 }
      );
    }

    // Verify PIN (supports hashed or legacy PINs)
    if (!verifySecret(cleanPin, String(userProfile.wallet_pin))) {
      const nextFailures = (lockState.failures || 0) + 1;
      const nextState: PinAttemptState =
        nextFailures >= MAX_PIN_ATTEMPTS
          ? { failures: 0, lockedUntil: Date.now() + LOCKOUT_MS }
          : { failures: nextFailures, lockedUntil: 0 };
      await setSettingJson(lockKey, nextState, 'security');

      return NextResponse.json(
        { error: 'Incorrect 4-digit Wallet PIN. Please try again.' },
        { status: 401 }
      );
    }

    // Reset failure counter on success
    if (lockState.failures > 0 || lockState.lockedUntil > 0) {
      await setSettingJson(lockKey, { failures: 0, lockedUntil: 0 }, 'security');
    }

    const currentBalance = Number(userProfile.wallet_balance || 0);
    if (!Number.isFinite(currentBalance) || currentBalance < payAmount) {
      return NextResponse.json(
        {
          error: `Insufficient wallet funds. Current balance is ₦${Math.max(0, currentBalance).toLocaleString()}, but order requires ₦${payAmount.toLocaleString()}.`,
        },
        { status: 400 }
      );
    }

    const newBalance = Math.round((currentBalance - payAmount) * 100) / 100;

    // Optimistic concurrency guard: match exact previous wallet_balance on PATCH
    const updateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}&wallet_balance=eq.${encodeURIComponent(String(userProfile.wallet_balance))}`,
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
      return NextResponse.json({ error: 'Failed to deduct from wallet balance.' }, { status: 500 });
    }

    const updatedRows = await updateRes.json();
    if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
      return NextResponse.json(
        { error: 'Wallet balance changed during checkout. Please try again.' },
        { status: 409 }
      );
    }

    // Record wallet transaction
    const txRes = await fetch(`${SUPABASE_URL}/rest/v1/wallet_transactions`, {
      method: 'POST',
      headers: supabaseServiceHeaders(),
      body: JSON.stringify({
        user_id: customer.id,
        amount: -payAmount,
        type: 'payment',
        reference: cleanRef,
        description: String(description || `Grocery order payment for ref ${cleanRef}`).slice(0, 200),
        balance_after: newBalance,
      }),
    });

    if (!txRes.ok) {
      // Attempt compensating balance restore if ledger insert fails
      await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}`,
        {
          method: 'PATCH',
          headers: supabaseServiceHeaders(),
          body: JSON.stringify({
            wallet_balance: currentBalance,
            updated_at: new Date().toISOString(),
          }),
        }
      ).catch(() => {});
      return NextResponse.json(
        { error: 'Failed to record wallet transaction. Balance was not charged.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Payment completed successfully from Ladydee Wallet.',
      newBalance,
    });
  } catch (error: any) {
    console.error('[Wallet Pay Error]:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
