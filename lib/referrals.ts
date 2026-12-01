import {
  SUPABASE_URL,
  supabaseServiceHeaders,
  getSettingJson,
  setSettingJson,
} from '@/lib/db/serverAdmin';

export const REFERRAL_REWARD_AMOUNT = 100; // ₦100 per first successful Paystack order

export interface ReferralBinding {
  referrerId: string;
  referrerUsername: string;
  newUserId: string;
  newUserEmail: string;
  newUserName?: string;
  status: 'signed_up' | 'rewarded';
  rewarded: boolean;
  rewardAmount: number;
  firstOrderRef?: string;
  createdAt: string;
  rewardedAt?: string;
}

export interface ReferralRosterEntry {
  referredUserId: string;
  referredEmail: string;
  referredName?: string;
  status: 'signed_up' | 'rewarded';
  rewardAmount: number;
  firstOrderRef?: string;
  signedUpAt: string;
  rewardedAt?: string;
}

/**
 * Bind a newly signed-up user to a referrer (by username or user ID).
 */
export async function bindReferralSignup(params: {
  newUserId: string;
  newUserEmail: string;
  newUserName?: string;
  referralCode: string;
}): Promise<{ bound: boolean; reason?: string; referrerUsername?: string }> {
  const { newUserId, newUserEmail, newUserName, referralCode } = params;
  const cleanCode = (referralCode || '').trim().replace(/^@/, '');
  if (!newUserId || !cleanCode) {
    return { bound: false, reason: 'Missing user ID or referral code' };
  }

  // Check if user is already bound
  const existing = await getSettingJson<ReferralBinding | null>(`referral_link_${newUserId}`, null);
  if (existing) {
    return { bound: true, referrerUsername: existing.referrerUsername, reason: 'Already linked' };
  }

  // Resolve referrer by username (case-insensitive) or UUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanCode);
  const queryUrl = isUuid
    ? `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(cleanCode)}&select=id,username,full_name`
    : `${SUPABASE_URL}/rest/v1/profiles?username=ilike.${encodeURIComponent(cleanCode.toLowerCase())}&select=id,username,full_name`;

  const profRes = await fetch(queryUrl, { headers: supabaseServiceHeaders(), cache: 'no-store' });
  if (!profRes.ok) {
    return { bound: false, reason: 'Could not look up referrer profile' };
  }

  const profiles = await profRes.json();
  if (!Array.isArray(profiles) || profiles.length === 0) {
    return { bound: false, reason: 'Referral code not found' };
  }

  const referrer = profiles[0];
  if (referrer.id === newUserId) {
    return { bound: false, reason: 'Self-referral is not allowed' };
  }

  // Ensure new user hasn't already completed a paid order
  const priorOrdersRes = await fetch(
    `${SUPABASE_URL}/rest/v1/store_orders?or=(user_id.eq.${encodeURIComponent(newUserId)},customer_email.eq.${encodeURIComponent(newUserEmail)})&payment_status=eq.paid&select=reference&limit=1`,
    { headers: supabaseServiceHeaders(), cache: 'no-store' }
  );
  if (priorOrdersRes.ok) {
    const priorOrders = await priorOrdersRes.json();
    if (Array.isArray(priorOrders) && priorOrders.length > 0) {
      return { bound: false, reason: 'User already has prior paid orders' };
    }
  }

  const referrerLabel = referrer.username || referrer.full_name || 'Ladydee Shopper';
  const now = new Date().toISOString();

  const binding: ReferralBinding = {
    referrerId: referrer.id,
    referrerUsername: referrerLabel,
    newUserId,
    newUserEmail,
    newUserName: newUserName || '',
    status: 'signed_up',
    rewarded: false,
    rewardAmount: 0,
    createdAt: now,
  };

  await setSettingJson(`referral_link_${newUserId}`, binding, 'referral_system');

  // Update referrer's roster list
  const roster = await getSettingJson<ReferralRosterEntry[]>(`referral_roster_${referrer.id}`, []);
  if (!roster.some((r) => r.referredUserId === newUserId)) {
    const maskedEmail = newUserEmail.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => `${a}${'*'.repeat(Math.min(4, b.length))}${c}`);
    roster.unshift({
      referredUserId: newUserId,
      referredEmail: maskedEmail,
      referredName: newUserName || maskedEmail,
      status: 'signed_up',
      rewardAmount: 0,
      signedUpAt: now,
    });
    await setSettingJson(`referral_roster_${referrer.id}`, roster, 'referral_system');
  }

  return { bound: true, referrerUsername: referrerLabel };
}

/**
 * Trigger automatic ₦100 referral bonus into the referrer's Ladydee Wallet
 * ONLY when:
 * 1. The referred user's Paystack transaction succeeded (verified).
 * 2. It is their first paid order.
 * 3. The referral has not already been rewarded.
 */
export async function processReferralRewardOnOrder(params: {
  userId?: string | null;
  customerEmail?: string | null;
  orderReference: string;
  orderAmount: number;
  paymentMethod: string;
  paystackSuccess: boolean;
}): Promise<{ triggered: boolean; reason?: string; referrerId?: string }> {
  const { userId, customerEmail, orderReference, orderAmount, paymentMethod, paystackSuccess } = params;

  if (!paystackSuccess || paymentMethod !== 'paystack') {
    return { triggered: false, reason: 'Referral bonus only triggers after a successful Paystack payment' };
  }

  if (!orderAmount || orderAmount < REFERRAL_REWARD_AMOUNT) {
    return { triggered: false, reason: 'Order amount too low for referral reward' };
  }

  // Resolve userId from store_orders or profiles if missing
  let targetUserId = userId || '';
  if (!targetUserId && customerEmail) {
    const profLookup = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?email=eq.${encodeURIComponent(customerEmail)}&select=id&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );
    if (profLookup.ok) {
      const list = await profLookup.json();
      if (Array.isArray(list) && list.length > 0) {
        targetUserId = list[0].id;
      }
    }
  }

  if (!targetUserId) {
    return { triggered: false, reason: 'No user account associated with order' };
  }

  const binding = await getSettingJson<ReferralBinding | null>(`referral_link_${targetUserId}`, null);
  if (!binding || binding.rewarded) {
    return { triggered: false, reason: binding ? 'Referral already rewarded' : 'No referral binding for user' };
  }

  // Verify this is genuinely their first paid order (exclude current orderReference)
  const orderCheckQuery = customerEmail
    ? `${SUPABASE_URL}/rest/v1/store_orders?or=(user_id.eq.${encodeURIComponent(targetUserId)},customer_email.eq.${encodeURIComponent(customerEmail)})&payment_status=eq.paid&reference=neq.${encodeURIComponent(orderReference)}&select=reference&limit=1`
    : `${SUPABASE_URL}/rest/v1/store_orders?user_id=eq.${encodeURIComponent(targetUserId)}&payment_status=eq.paid&reference=neq.${encodeURIComponent(orderReference)}&select=reference&limit=1`;

  const priorPaidRes = await fetch(orderCheckQuery, { headers: supabaseServiceHeaders(), cache: 'no-store' });
  if (priorPaidRes.ok) {
    const priorPaid = await priorPaidRes.json();
    if (Array.isArray(priorPaid) && priorPaid.length > 0) {
      return { triggered: false, reason: 'Customer already completed an earlier paid order' };
    }
  }

  // Guard against duplicate wallet_transactions for this referral
  const bonusRef = `REF-100-${targetUserId.slice(0, 8)}-${orderReference}`;
  const existingTxRes = await fetch(
    `${SUPABASE_URL}/rest/v1/wallet_transactions?user_id=eq.${encodeURIComponent(binding.referrerId)}&type=eq.referral_bonus&reference=like.${encodeURIComponent(`REF-100-${targetUserId.slice(0, 8)}-%`)}&select=id&limit=1`,
    { headers: supabaseServiceHeaders(), cache: 'no-store' }
  );
  if (existingTxRes.ok) {
    const existingTx = await existingTxRes.json();
    if (Array.isArray(existingTx) && existingTx.length > 0) {
      return { triggered: false, reason: 'Referral bonus already logged in wallet' };
    }
  }

  // Fetch referrer's current wallet balance
  const refProfRes = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(binding.referrerId)}&select=id,wallet_balance`,
    { headers: supabaseServiceHeaders(), cache: 'no-store' }
  );
  if (!refProfRes.ok) {
    return { triggered: false, reason: 'Referrer profile lookup failed' };
  }
  const refProfs = await refProfRes.json();
  if (!Array.isArray(refProfs) || refProfs.length === 0) {
    return { triggered: false, reason: 'Referrer profile not found' };
  }

  const currentBal = Number(refProfs[0].wallet_balance || 0);
  const newBalance = currentBal + REFERRAL_REWARD_AMOUNT;
  const now = new Date().toISOString();

  // Credit ₦100 into referrer's wallet_balance
  const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(binding.referrerId)}`, {
    method: 'PATCH',
    headers: supabaseServiceHeaders(),
    body: JSON.stringify({
      wallet_balance: newBalance,
      updated_at: now,
    }),
  });

  if (!patchRes.ok) {
    return { triggered: false, reason: 'Failed to credit referrer wallet balance' };
  }

  // Record the ₦100 referral bonus transaction
  await fetch(`${SUPABASE_URL}/rest/v1/wallet_transactions`, {
    method: 'POST',
    headers: supabaseServiceHeaders(),
    body: JSON.stringify({
      user_id: binding.referrerId,
      amount: REFERRAL_REWARD_AMOUNT,
      type: 'referral_bonus',
      reference: bonusRef,
      description: `₦100 Referral Bonus from Paystack order #${orderReference}`,
      balance_after: newBalance,
    }),
  });

  // Mark binding as rewarded and update roster
  await setSettingJson(
    `referral_link_${targetUserId}`,
    {
      ...binding,
      status: 'rewarded',
      rewarded: true,
      rewardAmount: REFERRAL_REWARD_AMOUNT,
      firstOrderRef: orderReference,
      rewardedAt: now,
    } satisfies ReferralBinding,
    'referral_system'
  );

  const roster = await getSettingJson<ReferralRosterEntry[]>(`referral_roster_${binding.referrerId}`, []);
  const updatedRoster = roster.map((entry) =>
    entry.referredUserId === targetUserId
      ? {
          ...entry,
          status: 'rewarded' as const,
          rewardAmount: REFERRAL_REWARD_AMOUNT,
          firstOrderRef: orderReference,
          rewardedAt: now,
        }
      : entry
  );
  await setSettingJson(`referral_roster_${binding.referrerId}`, updatedRoster, 'referral_system');

  return { triggered: true, referrerId: binding.referrerId };
}
