import { NextResponse } from 'next/server';
import { getSettingJson, SUPABASE_URL, supabaseServiceHeaders } from '@/lib/db/serverAdmin';
import { bindReferralSignup, ReferralRosterEntry, REFERRAL_REWARD_AMOUNT } from '@/lib/referrals';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const code = searchParams.get('code');

    // Public lookup for referral banner on /signup?ref=CODE
    if (code) {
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

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const roster = await getSettingJson<ReferralRosterEntry[]>(`referral_roster_${userId}`, []);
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
    const { newUserId, newUserEmail, newUserName, referralCode } = await req.json();

    if (!newUserId || !referralCode) {
      return NextResponse.json({ bound: false, reason: 'Missing userId or referralCode' }, { status: 400 });
    }

    const result = await bindReferralSignup({
      newUserId,
      newUserEmail: newUserEmail || '',
      newUserName: newUserName || '',
      referralCode,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ bound: false, error: err.message || 'Server error' }, { status: 500 });
  }
}
