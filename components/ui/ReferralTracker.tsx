'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

export const REFERRAL_STORAGE_KEY = 'ladydee_referral_code';

export default function ReferralTracker() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const ref = searchParams.get('ref');
    if (ref && ref.trim()) {
      try {
        localStorage.setItem(REFERRAL_STORAGE_KEY, ref.trim().replace(/^@/, ''));
      } catch {}
    }
  }, [searchParams]);

  return null;
}
