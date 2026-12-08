import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { getAuthenticatedCustomer, verifyAdminSession } from '@/lib/auth/serverAuth';

export const dynamic = 'force-dynamic';

const ALLOWED_FULFILLMENT = new Set([
  'pending',
  'confirmed',
  'processing',
  'packing',
  'out_for_delivery',
  'delivered',
  'cancelled',
]);

const ALLOWED_PAYMENT = new Set(['pending', 'paid', 'failed', 'refunded']);

export async function GET(request: Request) {
  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ orders: [], error: 'Database not configured.' }, { status: 503 });
  }

  const adminSession = verifyAdminSession(request);
  const customer = adminSession.valid ? null : await getAuthenticatedCustomer(request);

  if (!adminSession.valid && !customer) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const reference = searchParams.get('reference');

    let url = `${SUPABASE_URL}/rest/v1/store_orders?select=*&order=created_at.desc&limit=100`;

    if (adminSession.valid) {
      if (reference) {
        url = `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(reference)}&select=*&limit=1`;
      }
    } else if (customer) {
      // Customers can only read orders matching their user_id or verified email
      const ownershipFilter = customer.email
        ? `or=(user_id.eq.${encodeURIComponent(customer.id)},customer_email.eq.${encodeURIComponent(customer.email)})`
        : `user_id.eq.${encodeURIComponent(customer.id)}`;

      url = reference
        ? `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(reference)}&${ownershipFilter}&select=*&limit=1`
        : `${SUPABASE_URL}/rest/v1/store_orders?${ownershipFilter}&select=*&order=created_at.desc&limit=50`;
    }

    const res = await fetch(url, {
      headers: supabaseServiceHeaders(),
      cache: 'no-store',
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText || 'Failed to fetch orders.' }, { status: 500 });
    }

    const data = await res.json();
    return NextResponse.json({ orders: Array.isArray(data) ? data : [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const adminSession = verifyAdminSession(request);
  if (!adminSession.valid) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const { reference, fulfillment_status, payment_status } = body;

    if (!reference) {
      return NextResponse.json({ error: 'Order reference is required.' }, { status: 400 });
    }

    const updates: Record<string, string> = {};
    if (fulfillment_status) {
      if (!ALLOWED_FULFILLMENT.has(String(fulfillment_status))) {
        return NextResponse.json({ error: 'Invalid fulfillment_status.' }, { status: 400 });
      }
      updates.fulfillment_status = String(fulfillment_status);
    }
    if (payment_status) {
      if (!ALLOWED_PAYMENT.has(String(payment_status))) {
        return NextResponse.json({ error: 'Invalid payment_status.' }, { status: 400 });
      }
      updates.payment_status = String(payment_status);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No status fields provided to update.' }, { status: 400 });
    }

    updates.updated_at = new Date().toISOString();

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/store_orders?reference=eq.${encodeURIComponent(String(reference))}`,
      {
        method: 'PATCH',
        headers: supabaseServiceHeaders(),
        body: JSON.stringify(updates),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText || 'Update failed.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, updated: updates });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
