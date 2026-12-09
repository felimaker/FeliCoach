// ============================================================================
// FeliCoach Academy · Cliente Singleton de Supabase v2 (Paquete NPM Local)
// Incluye control inteligente de tablas pendientes de migración (PGRST205)
// para evitar cascadas de 404 repetidos antes de ejecutar el SQL en Supabase.
// ============================================================================
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_CONFIG } from './config.js';

const missingRestTables = new Set();

async function schemaAwareFetch(input, init) {
  const url = typeof input === 'string' ? input : input?.url || '';
  const match = url.match(/\/rest\/v1\/([a-zA-Z0-9_]+)(?:\?|$)/);
  const tableName = match?.[1] || null;

  // Si la tabla ya devolvió 404 PGRST205 en esta carga de página, evitamos disparar más 404 repetidos
  if (tableName && missingRestTables.has(tableName)) {
    return new Response(
      JSON.stringify({
        code: 'PGRST205',
        details: null,
        hint: 'Ejecuta supabase/migrations/002_felicoach_lms_admin_master.sql en Supabase SQL Editor.',
        message: `Could not find the table 'public.${tableName}' in the schema cache`
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  const response = await fetch(input, init);
  if (tableName && response.status === 404) {
    try {
      const cloned = response.clone();
      const body = await cloned.json();
      if (body?.code === 'PGRST205') {
        missingRestTables.add(tableName);
      }
    } catch {
      // ignore
    }
  }
  return response;
}

export const supabase = createClient(
  SUPABASE_CONFIG.url,
  SUPABASE_CONFIG.publishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'felicoach_supabase_auth'
    },
    global: {
      fetch: schemaAwareFetch
    }
  }
);
