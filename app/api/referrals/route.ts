import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  getSettingJson,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import {
  bindReferralSignup,
  ReferralRosterEntry,
  REFERRAL_REWARD_AMOUNT,
} from '@/lib/referrals';
import { getAuthenticatedCustomer } from '@/lib/auth/serverAuth';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get('code');

    // Public lookup for referral banner on /signup?ref=CODE
    if (code) {
      if (!isServerSupabaseConfigured) {
        return NextResponse.json({ valid: false });
      }
      const clean = code.trim().replace(/^@/, '');
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
      const url = isUuid
        ? `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(clean)}&select=id,username,full_name`
        : `${SUPABASE_URL}/rest/v1/profiles?username=ilike.${encodeURIComponent(clean.toLowerCase())}&select=id,username,full_name`;

      const res = await fetch(url, { headers: supabaseServiceHeaders(), cache: 'no-store' });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          return NextResponse.json({
            valid: true,
            referrerName: list[0].username ? `@${list[0].username}` : list[0].full_name || 'a Ladydee Shopper',
          });
        }
      }
      return NextResponse.json({ valid: false });
    }

    // Authenticated user's own referral roster
    const customer = await getAuthenticatedCustomer(req);
    if (!customer) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const roster = await getSettingJson<ReferralRosterEntry[]>(
      `referral_roster_${customer.id}`,
      []
    );
    const rewardedCount = roster.filter((r) => r.status === 'rewarded').length;
    const totalEarned = rewardedCount * REFERRAL_REWARD_AMOUNT;

    return NextResponse.json({
      roster,
      stats: {
        totalInvited: roster.length,
        rewardedCount,
        pendingCount: roster.length - rewardedCount,
        totalEarned,
        rewardPerReferral: REFERRAL_REWARD_AMOUNT,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const customer = await getAuthenticatedCustomer(req);
    if (!customer) {
      return NextResponse.json(
        { bound: false, reason: 'Authentication required to bind referral.' },
        { status: 401 }
      );
    }

    const { newUserName, referralCode } = await req.json();

    if (!referralCode) {
      return NextResponse.json(
        { bound: false, reason: 'Missing referralCode' },
        { status: 400 }
      );
    }

    const result = await bindReferralSignup({
      newUserId: customer.id,
      newUserEmail: customer.email || '',
      newUserName: newUserName || '',
      referralCode,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ bound: false, error: err.message || 'Server error' }, { status: 500 });
  }
}
