import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../core/config.js';

let clientInstance = null;

/**
 * Lazily initializes and returns the Supabase client.
 */
export function getSupabaseClient() {
  if (!clientInstance) {
    clientInstance = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return clientInstance;
}

export async function getSession() {
  const sb = getSupabaseClient();
  const { data } = await sb.auth.getSession();
  return data.session;
}

export async function signInWithEmail(email, password) {
  const sb = getSupabaseClient();
  return sb.auth.signInWithPassword({ email, password });
}

export async function signOutAdmin() {
  const sb = getSupabaseClient();
  return sb.auth.signOut();
}

export async function fetchAllCrmRecords() {
  const sb = getSupabaseClient();
  const [cRes, pRes, cpRes] = await Promise.all([
    sb.from('clients').select('*').order('created_at', { ascending: false }),
    sb.from('payments').select('*').order('created_at', { ascending: false }),
    sb.from('campaigns').select('*').order('created_at', { ascending: false })
  ]);
  return {
    clients: cRes.data || [],
    payments: pRes.data || [],
    campaigns: cpRes.data || []
  };
}

export async function updateClientAdSuffix(telegramId, suffix) {
  const sb = getSupabaseClient();
  return sb
    .from('clients')
    .update({ ad_account_suffix: suffix, account_status: suffix ? 'active' : 'unverified' })
    .eq('telegram_id', telegramId);
}
