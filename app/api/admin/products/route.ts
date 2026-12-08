import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { verifyAdminSession } from '@/lib/auth/serverAuth';
import { getServerCatalog } from '@/lib/catalog/serverCatalog';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const session = verifyAdminSession(req);
  if (!session.valid) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }
  const products = await getServerCatalog();
  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  const session = verifyAdminSession(req);
  if (!session.valid) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }
  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-');
    const name = String(body.name || '').trim();
    const price = Number(body.price);
    const stock = Number(body.stock ?? 0);

    if (!id || !name || !Number.isFinite(price) || price <= 0 || !Number.isFinite(stock) || stock < 0) {
      return NextResponse.json(
        { error: 'Valid product id, name, positive price, and non-negative stock are required.' },
        { status: 400 }
      );
    }

    const payload = {
      id,
      name,
      category: String(body.category || 'pantry-grains').trim(),
      price: Math.round(price),
      size: String(body.size || 'Standard').trim(),
      image: String(body.image || '/images/product-placeholder.svg').trim(),
      short: String(body.short || name).trim(),
      description: String(body.description || '').trim(),
      stock: Math.floor(stock),
      updated_at: new Date().toISOString(),
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/store_products?on_conflict=id`, {
      method: 'POST',
      headers: supabaseServiceHeaders({
        Prefer: 'resolution=merge-duplicates,return=representation',
      }),
      body: JSON.stringify([payload]),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText || 'Failed to save product.' }, { status: 500 });
    }

    const saved = await res.json();
    return NextResponse.json({ success: true, product: saved?.[0] || payload });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
