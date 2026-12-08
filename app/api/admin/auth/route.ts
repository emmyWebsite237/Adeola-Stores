import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  isServerSupabaseConfigured,
  supabaseServiceHeaders,
} from '@/lib/db/serverAdmin';
import {
  attachAdminSessionCookie,
  clearAdminSessionCookie,
  hashSecret,
  isAdminSessionSecretConfigured,
  verifyAdminSession,
  verifySecret,
} from '@/lib/auth/serverAuth';

export async function GET(req: Request) {
  const session = verifyAdminSession(req);
  if (!session.valid) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, username: session.username });
}

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Username and password are required.' },
        { status: 400 }
      );
    }

    if (!isServerSupabaseConfigured) {
      return NextResponse.json(
        { success: false, error: 'Server database configuration is missing.' },
        { status: 503 }
      );
    }

    if (!isAdminSessionSecretConfigured()) {
      return NextResponse.json(
        { success: false, error: 'Server session signing key is not configured.' },
        { status: 503 }
      );
    }

    const cleanUsername = String(username).trim();
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/admin_credentials?username=eq.${encodeURIComponent(cleanUsername)}&select=id,username,password_hash,role&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: 'Unable to verify admin credentials.' },
        { status: 500 }
      );
    }

    const rows = await res.json();
    const data = Array.isArray(rows) ? rows[0] : null;

    if (!data || !verifySecret(String(password), String(data.password_hash || ''))) {
      return NextResponse.json(
        { success: false, error: 'Invalid admin username or password.' },
        { status: 401 }
      );
    }

    // Transparently upgrade legacy plaintext password_hash to scrypt hash upon successful login
    if (data.password_hash && !String(data.password_hash).startsWith('scrypt$')) {
      await fetch(
        `${SUPABASE_URL}/rest/v1/admin_credentials?id=eq.${encodeURIComponent(data.id)}`,
        {
          method: 'PATCH',
          headers: supabaseServiceHeaders(),
          body: JSON.stringify({
            password_hash: hashSecret(String(password)),
            updated_at: new Date().toISOString(),
          }),
        }
      ).catch(() => {});
    }

    const response = NextResponse.json({
      success: true,
      user: {
        username: data.username,
        role: data.role || 'admin',
      },
    });
    attachAdminSessionCookie(response, data.username);
    return response;
  } catch (err: any) {
    console.error('[Admin Auth API Error]:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Authentication failed.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = verifyAdminSession(req);
    if (!session.valid || !session.username) {
      return NextResponse.json(
        { success: false, error: 'Admin authentication required.' },
        { status: 401 }
      );
    }

    if (!isServerSupabaseConfigured) {
      return NextResponse.json(
        { success: false, error: 'Server database configuration is missing.' },
        { status: 503 }
      );
    }

    const { currentPassword, newUsername, newPassword } = await req.json();

    if (!currentPassword || !newPassword || String(newPassword).length < 8) {
      return NextResponse.json(
        {
          success: false,
          error: 'Current password and a new password (at least 8 characters) are required.',
        },
        { status: 400 }
      );
    }

    const lookupRes = await fetch(
      `${SUPABASE_URL}/rest/v1/admin_credentials?username=eq.${encodeURIComponent(session.username)}&select=id,username,password_hash&limit=1`,
      { headers: supabaseServiceHeaders(), cache: 'no-store' }
    );

    if (!lookupRes.ok) {
      return NextResponse.json(
        { success: false, error: 'Failed to load admin credentials.' },
        { status: 500 }
      );
    }

    const rows = await lookupRes.json();
    const currentCreds = Array.isArray(rows) ? rows[0] : null;

    if (!currentCreds || !verifySecret(String(currentPassword), String(currentCreds.password_hash || ''))) {
      return NextResponse.json(
        { success: false, error: 'Current password verification failed.' },
        { status: 401 }
      );
    }

    const nextUsername =
      newUsername && String(newUsername).trim()
        ? String(newUsername).trim()
        : currentCreds.username;

    const updateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/admin_credentials?id=eq.${encodeURIComponent(currentCreds.id)}`,
      {
        method: 'PATCH',
        headers: supabaseServiceHeaders(),
        body: JSON.stringify({
          username: nextUsername,
          password_hash: hashSecret(String(newPassword)),
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!updateRes.ok) {
      const errText = await updateRes.text();
      return NextResponse.json(
        { success: false, error: errText || 'Failed to update credentials.' },
        { status: 500 }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: 'Admin credentials updated securely.',
      newUsername: nextUsername,
    });
    attachAdminSessionCookie(response, nextUsername);
    return response;
  } catch (err: any) {
    console.error('[Admin Auth PATCH Error]:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update credentials.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  clearAdminSessionCookie(response);
  return response;
}
