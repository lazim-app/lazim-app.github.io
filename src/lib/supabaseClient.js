import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export function getSupabasePublicConfig() {
  return {
    supabaseUrl: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
  };
}

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function checkSchemaHealth() {
  const checks = [
    { table: 'user_profiles', col: 'user_id' },
    { table: 'projects', col: 'id' },
    { table: 'proposals', col: 'id' },
    { table: 'messages', col: 'id' },
    { table: 'reviews', col: 'id' },
  ];
  if (!supabase) return { connected: false, tablesReady: false, missing: checks.map(c => c.table) };
  const missing = [];
  for (const c of checks) {
    const { error } = await supabase.from(c.table).select(c.col, { head: true, count: 'exact' });
    if (error && (error.code === '42P01' || error.code === 'PGRST205' || /relation|does not exist|schema cache/i.test(error.message))) {
      missing.push(c.table);
    }
  }
  return { connected: true, tablesReady: missing.length === 0, missing };
}
