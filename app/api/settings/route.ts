import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import { verifyAdminSession } from '@/lib/auth/serverAuth';

export const dynamic = 'force-dynamic';

const ALLOWED_SETTING_KEYS = new Set([
  'phone',
  'email',
  'whatsapp',
  'instagram',
  'facebook',
  'twitter',
  'tiktok',
  'address',
  'delivery_zones',
  'announcement',
]);

const DEFAULT_SETTINGS: Record<string, string> = {
  phone: '+234 800 000 0000',
  email: 'support@ladydeestores.com',
  whatsapp: '+234 800 000 0000',
  instagram: '',
  facebook: '',
  twitter: '',
  tiktok: '',
  address: 'Ladydee Minimart Store, Lagos, Nigeria',
  delivery_zones: 'Ikeja, Lekki, Victoria Island, Surulere, Yaba, Maryland, Agege',
  announcement: 'Free delivery on orders over ₦50,000 across Lagos',
};

export async function GET() {
  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ settings: DEFAULT_SETTINGS, source: 'default' });
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?select=key,value`, {
      headers: supabaseServiceHeaders(),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ settings: DEFAULT_SETTINGS, source: 'fallback' });
    }

    const data = await res.json();
    const settingsMap: Record<string, string> = { ...DEFAULT_SETTINGS };
    if (Array.isArray(data)) {
      data.forEach((row: any) => {
        if (row?.key && ALLOWED_SETTING_KEYS.has(row.key)) {
          settingsMap[row.key] = row.value || '';
        }
      });
    }

    return NextResponse.json({ settings: settingsMap, source: 'live' });
  } catch (err: any) {
    console.error('[API /api/settings GET Exception]:', err);
    return NextResponse.json({ settings: DEFAULT_SETTINGS, source: 'error' });
  }
}

export async function POST(request: Request) {
  const session = verifyAdminSession(request);
  if (!session.valid) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  if (!isServerSupabaseConfigured) {
    return NextResponse.json({ error: 'Server database configuration is missing.' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const { settings } = body;

    if (!settings || typeof settings !== 'object') {
      return NextResponse.json({ error: 'Settings object is required' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updates = Object.entries(settings)
      .filter(([key]) => ALLOWED_SETTING_KEYS.has(key))
      .map(([key, value]) => ({
        key,
        value: String(value ?? '').trim(),
        updated_at: now,
        updated_by: session.username || 'admin',
      }));

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No valid setting keys provided.' }, { status: 400 });
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?on_conflict=key`, {
      method: 'POST',
      headers: supabaseServiceHeaders({
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: errText || 'Failed to save settings.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Store and social settings successfully updated',
      settings,
    });
  } catch (err: any) {
    console.error('[API /api/settings POST Exception]:', err);
    return NextResponse.json({ error: err.message || 'Failed to save settings' }, { status: 500 });
  }
}
