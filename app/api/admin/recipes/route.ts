import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { verifyAdminSession } from '@/lib/auth/serverAuth';

export const dynamic = 'force-dynamic';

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
    const id = String(body.id || '').trim();
    const name = String(body.name || '').trim();
    if (!id || !name) {
      return NextResponse.json({ error: 'Recipe id and name are required.' }, { status: 400 });
    }

    const payload = {
      id,
      slug: String(body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).trim(),
      name,
      headline: String(body.headline || '').trim(),
      image: String(body.image || '/images/shop-interior.jpg').trim(),
      prep_time: String(body.prep_time || '').trim(),
      cook_time: String(body.cook_time || '').trim(),
      servings: Number(body.servings || 4),
      difficulty: String(body.difficulty || 'Medium').trim(),
      category: String(body.category || 'Nigerian Classics').trim(),
      description: String(body.description || '').trim(),
      instructions: Array.isArray(body.instructions) ? body.instructions : [],
      ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
      updated_at: new Date().toISOString(),
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/store_recipes?on_conflict=id`, {
      method: 'POST',
      headers: supabaseServiceHeaders({
        Prefer: 'resolution=merge-duplicates,return=representation',
      }),
      body: JSON.stringify([payload]),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText || 'Failed to save recipe.' }, { status: 500 });
    }

    const saved = await res.json();
    return NextResponse.json({ success: true, recipe: saved?.[0] || payload });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = verifyAdminSession(req);
  if (!session.valid) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }
  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Recipe id is required.' }, { status: 400 });
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/store_recipes?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: supabaseServiceHeaders(),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText || 'Failed to delete recipe.' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
