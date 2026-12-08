import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  SERVICE_KEY,
  isServerSupabaseConfigured,
} from '@/lib/db/serverAdmin';

export const ADMIN_COOKIE_NAME = 'ladydee_admin_session';
export const ADMIN_SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour

function getSessionSecret(): string | null {
  const raw =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.PAYSTACK_SECRET_KEY ||
    '';
  if (!raw || raw.includes('placeholder') || raw.includes('sample_key')) {
    return null;
  }
  return crypto.createHash('sha256').update(`ladydee-admin-hmac:${raw}`).digest('hex');
}

export function isAdminSessionSecretConfigured(): boolean {
  return getSessionSecret() !== null;
}

export function createAdminSessionToken(username: string): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('Server session secret is not configured.');
  }
  const exp = Date.now() + ADMIN_SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function verifyAdminSession(req: Request): { valid: boolean; username?: string } {
  const secret = getSessionSecret();
  if (!secret) return { valid: false };
  const token = parseCookieHeader(req.headers.get('cookie'), ADMIN_COOKIE_NAME);
  if (!token) return { valid: false };

  const dotIdx = token.indexOf('.');
  if (dotIdx === -1) return { valid: false };
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.u || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, username: String(parsed.u) };
  } catch {
    return { valid: false };
  }
}

export function attachAdminSessionCookie(res: NextResponse, username: string): void {
  const token = createAdminSessionToken(username);
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
  });
}

export function clearAdminSessionCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

// ─── Password & PIN Hashing (scrypt) ──────────────────────────────────────────

export function hashSecret(secretValue: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secretValue, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifySecret(input: string, stored: string): boolean {
  if (!stored) return false;
  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    const derived = crypto.scryptSync(input, salt, 64);
    const storedBuf = Buffer.from(hashHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  }
  // Legacy plaintext compatibility for existing DB records prior to rotation
  const a = Buffer.from(input);
  const b = Buffer.from(stored);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ─── Supabase Customer JWT Verification ───────────────────────────────────────

export interface VerifiedCustomer {
  id: string;
  email: string;
}

export async function getAuthenticatedCustomer(req: Request): Promise<VerifiedCustomer | null> {
  if (!isServerSupabaseConfigured && (!SUPABASE_URL || !SUPABASE_ANON_KEY)) {
    return null;
  }
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return null;
  }
  const jwt = authHeader.slice(7).trim();
  if (!jwt) return null;

  const apiKey = SUPABASE_ANON_KEY || SERVICE_KEY;
  if (!SUPABASE_URL || !apiKey) return null;

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${jwt}`,
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (!user?.id) return null;
    return {
      id: String(user.id),
      email: String(user.email || ''),
    };
  } catch {
    return null;
  }
}

// ─── HTML Escaping for Transactional Emails ───────────────────────────────────

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
