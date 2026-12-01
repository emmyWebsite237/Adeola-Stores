export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ofpheisrsxochsldqcbt.supabase.co';

export const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9mcGhlaXNyc3hvY2hzbGRxY2J0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MzUzNzQ5MSwiZXhwIjoyMTA5MTEzNDkxfQ.XOCSoKjIufSC1-7ODcIIUJ_vlDc_tGjGtv6Y2AGbD7U';

export function supabaseServiceHeaders(extra?: Record<string, string>) {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export async function getSettingJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/site_settings?key=eq.${encodeURIComponent(key)}&select=value`,
      {
        headers: supabaseServiceHeaders(),
        cache: 'no-store',
      }
    );
    if (!res.ok) return fallback;
    const rows = await res.json();
    if (!rows || rows.length === 0 || !rows[0].value) return fallback;
    return JSON.parse(rows[0].value) as T;
  } catch {
    return fallback;
  }
}

export async function getSettingsByPrefix<T>(prefix: string): Promise<Array<{ key: string; value: T }>> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/site_settings?key=like.${encodeURIComponent(prefix + '%')}&select=key,value`,
      {
        headers: supabaseServiceHeaders(),
        cache: 'no-store',
      }
    );
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    const out: Array<{ key: string; value: T }> = [];
    for (const r of rows) {
      if (r.key && r.value) {
        try {
          out.push({ key: r.key, value: JSON.parse(r.value) as T });
        } catch {}
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function setSettingJson(key: string, value: unknown, updatedBy = 'system'): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?on_conflict=key`, {
      method: 'POST',
      headers: supabaseServiceHeaders({
        Prefer: 'resolution=merge-duplicates',
      }),
      body: JSON.stringify([
        {
          key,
          value: JSON.stringify(value),
          updated_at: new Date().toISOString(),
          updated_by: updatedBy,
        },
      ]),
    });
    return res.ok;
  } catch {
    return false;
  }
}
