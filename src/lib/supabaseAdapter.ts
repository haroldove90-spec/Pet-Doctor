/**
 * Adaptador opcional para Supabase.
 * Lee las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY del entorno.
 * Cuando Supabase está configurado, ejecuta la eliminación real de registros en las tablas del portal.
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

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return Boolean(url && key && url.startsWith('http'));
}

export interface SupabaseClearResult {
  configured: boolean;
  clearedTables: string[];
  errors: string[];
}

export async function clearSupabaseRecordsIfConfigured(): Promise<SupabaseClearResult> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  if (!url || !key || !url.startsWith('http')) {
    return { configured: false, clearedTables: [], errors: [] };
  }

  const baseUrl = url.replace(/\/$/, '');
  const clearedTables: string[] = [];
  const errors: string[] = [];

  for (const table of SUPABASE_TABLES) {
    try {
      const response = await fetch(`${baseUrl}/rest/v1/${table}?id=not.is.null`, {
        method: 'DELETE',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Prefer: 'return=minimal',
        },
      });
      if (response.ok || response.status === 404) {
        if (response.ok) clearedTables.push(table);
      } else {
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
