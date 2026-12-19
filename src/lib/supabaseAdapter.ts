/**
 * Adaptador opcional para Supabase.
 * Lee las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY del entorno.
 * Cuando Supabase está configurado, habilita borrado de registros, lectura y sincronización.
 */

const SUPABASE_TABLES = [
  'chat_messages',
  'medical_records',
  'reviews',
  'reminders',
  'invoices',
  'appointments',
  'pets',
  'vets',
  'owners',
  'specialties',
  'plans',
] as const;

export type SupabaseTable = (typeof SUPABASE_TABLES)[number];

function getSupabaseConfig(): { baseUrl: string; key: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key || !url.startsWith('http')) return null;
  return { baseUrl: url.replace(/\/$/, ''), key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export interface SupabaseClearResult {
  configured: boolean;
  clearedTables: string[];
  errors: string[];
}

export async function clearSupabaseRecordsIfConfigured(): Promise<SupabaseClearResult> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { configured: false, clearedTables: [], errors: [] };
  }

  const clearedTables: string[] = [];
  const errors: string[] = [];

  for (const table of SUPABASE_TABLES) {
    try {
      const response = await fetch(`${cfg.baseUrl}/rest/v1/${table}?id=not.is.null`, {
        method: 'DELETE',
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          Prefer: 'return=minimal',
        },
      });
      if (response.ok) {
        clearedTables.push(table);
      } else if (response.status !== 404) {
        errors.push(`${table}: HTTP ${response.status}`);
      }
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message : 'Error de red'}`);
    }
  }

  return {
    configured: true,
    clearedTables,
    errors,
  };
}

export async function fetchSupabaseTable<T>(table: SupabaseTable): Promise<T[] | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const response = await fetch(`${cfg.baseUrl}/rest/v1/${table}?select=*`, {
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T[];
  } catch {
    return null;
  }
}

export async function upsertSupabaseRecord<T extends { id: string }>(
  table: SupabaseTable,
  record: T
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;
  try {
    const response = await fetch(`${cfg.baseUrl}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(record),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function deleteSupabaseRecord(table: SupabaseTable, id: string): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;
  try {
    const response = await fetch(`${cfg.baseUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: 'return=minimal',
      },
    });
    return response.ok;
  } catch {
    return false;
  }
}
