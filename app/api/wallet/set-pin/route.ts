import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import {
  getAuthenticatedCustomer,
  hashSecret,
  verifySecret,
} from '@/lib/auth/serverAuth';

export async function POST(req: Request) {
  try {
    if (!isServerSupabaseConfigured) {
      return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
    }

    const customer = await getAuthenticatedCustomer(req);
    if (!customer) {
      return NextResponse.json(
        { error: 'Please sign in to set or update your Wallet PIN.' },
        { status: 401 }
      );
    }

    const { pin, currentPin } = await req.json();

    if (!pin || !/^\d{4}$/.test(String(pin).trim())) {
      return NextResponse.json(
        { error: 'A 4-digit numeric PIN is required (e.g. 1234).' },
        { status: 400 }
      );
    }

    const cleanPin = String(pin).trim();

    // Check if user already has a PIN; require currentPin if rotating an existing PIN
    const profileRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}&select=id,wallet_pin`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );

    if (!profileRes.ok) {
      return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
    }

    const profiles = await profileRes.json();
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (!profile) {
      return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
    }

    if (profile.wallet_pin) {
      if (!currentPin || !verifySecret(String(currentPin).trim(), String(profile.wallet_pin))) {
        return NextResponse.json(
          { error: 'Current 4-digit PIN is required and must match to change your PIN.' },
          { status: 403 }
        );
      }
    }

    const hashedPin = hashSecret(cleanPin);

    const updateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(customer.id)}`,
      {
        method: 'PATCH',
        headers: supabaseServiceHeaders(),
        body: JSON.stringify({
          wallet_pin: hashedPin,
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!updateRes.ok) {
      return NextResponse.json({ error: 'Failed to save security PIN.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: '4-digit security PIN set securely.',
    });
  } catch (error: any) {
    console.error('[Set PIN Error]:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
