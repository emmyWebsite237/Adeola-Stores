export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.LADYDEE_SUPABASE_URL ||
  '';

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.LADYDEE_SUPABASE_ANON_KEY ||
  '';

export const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.LADYDEE_SUPABASE_SERVICE_ROLE_KEY ||
  '';

export const isServerSupabaseConfigured = Boolean(
  SUPABASE_URL &&
  SERVICE_KEY &&
  !SUPABASE_URL.includes('your-project-id') &&
  !SERVICE_KEY.includes('placeholder')
);

export function requireSupabaseServerConfig(): { url: string; serviceKey: string } {
  if (!isServerSupabaseConfigured) {
    throw new Error('Server Supabase configuration is missing (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).');
  }
  return { url: SUPABASE_URL, serviceKey: SERVICE_KEY };
}

export function supabaseServiceHeaders(extra?: Record<string, string>) {
  const { serviceKey } = requireSupabaseServerConfig();
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export async function getSettingJson<T>(key: string, fallback: T): Promise<T> {
  if (!isServerSupabaseConfigured) return fallback;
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
  if (!isServerSupabaseConfigured) return [];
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
  if (!isServerSupabaseConfigured) return false;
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
