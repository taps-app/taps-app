import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../core/config.js';

let clientInstance = null;

/**
 * Lazily initializes and returns the Supabase client.
 */
export function getSupabaseClient() {
  if (!clientInstance) {
    if (typeof window === 'undefined' || !window.supabase) {
      return null;
    }
    clientInstance = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' })
      }
    });
  }
  return clientInstance;
}

// Экспортируем готовые инстансы (если CDN Supabase уже загружен), сохраняя совместимость имён
export const supabase = typeof window !== 'undefined' && window.supabase ? getSupabaseClient() : null;
export const supabaseClient = supabase;

export async function getSession() {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

/**
- Fetches a single client row from Supabase `clients` table by telegram_id.
- Requires an active Supabase session or `SELECT` grant on `clients`.
- @param {string|number} telegramId
 */
export async function fetchClientByTelegramId(telegramId) {
  if (!window.supabase || !telegramId) return null;
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('clients')
    .select('*')
    .eq('telegram_id', telegramId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data || null;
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

/**
 * Saves `account_status`, `ad_account_suffix`, and optional subscription fields
 * without clearing `ad_account_suffix` on status transitions.
 */
export async function updateClientAccountStatus(telegramId, accountStatus, suffix, extraFields = {}) {
  const sb = getSupabaseClient();
  const payload = { account_status: accountStatus, ...extraFields };
  if (typeof suffix === 'string') {
    payload.ad_account_suffix = suffix;
  }
  return sb
    .from('clients')
    .update(payload)
    .eq('telegram_id', telegramId);
}

export async function updateClientFields(telegramId, fields) {
  const sb = getSupabaseClient();
  if (!sb) return { data: null, error: null };
  return sb
    .from('clients')
    .update(fields)
    .eq('telegram_id', telegramId);
}

/**
 * Inserts a manual balance credit/debit transaction row into Supabase `payments`.
 */
export async function insertPaymentTransaction(record) {
  const sb = getSupabaseClient();
  if (!sb || !record) return { data: null, error: null };
  try {
    return await sb.from('payments').insert(record);
  } catch (err) {
    return { data: null, error: err };
  }
}

/**
 * Best-effort persistence of legal consent timestamp in Supabase `clients`
 * without breaking callers when RLS or optional columns differ.
 */
export async function persistLegalConsentToSupabase(telegramId, acceptedAtIso) {
  const sb = getSupabaseClient();
  if (!sb || !telegramId || !acceptedAtIso) return null;
  try {
    const firstTry = await sb
      .from('clients')
      .update({
        accepted_terms: true,
        accepted_terms_at: acceptedAtIso,
        legal_accepted: true,
        legal_accepted_at: acceptedAtIso
      })
      .eq('telegram_id', telegramId);

    if (!firstTry.error) return firstTry;

    // Fallback if `legal_accepted*` columns do not exist yet and only `accepted_terms*` are present
    const secondTry = await sb
      .from('clients')
      .update({
        accepted_terms: true,
        accepted_terms_at: acceptedAtIso
      })
      .eq('telegram_id', telegramId);
    return secondTry;
  } catch (err) {
    return null;
  }
}

export async function updatePaymentStatus(paymentId, status) {
  const sb = getSupabaseClient();
  return sb
    .from('payments')
    .update({ status })
    .eq('id', paymentId);
}

export async function updateCampaignById(campaignId, telegramId, status) {
  const sb = getSupabaseClient();
  if (campaignId !== undefined && campaignId !== null && campaignId !== '') {
    return sb
      .from('campaigns')
      .update({ status })
      .eq('id', campaignId);
  }
  return sb
    .from('campaigns')
    .update({ status })
    .eq('telegram_id', telegramId);
}

export async function fetchClientCampaignsAndPayments(telegramId) {
  if (!window.supabase || !telegramId) return null;
  const sb = getSupabaseClient();
  const [cpRes, pRes] = await Promise.all([
    sb.from('campaigns').select('*').eq('telegram_id', telegramId).order('created_at', { ascending: false }),
    sb.from('payments').select('*').eq('telegram_id', telegramId).order('created_at', { ascending: false })
  ]);
  if (cpRes.error && pRes.error) {
    throw cpRes.error;
  }
  return {
    campaigns: cpRes.error ? null : cpRes.data || [],
    payments: pRes.error ? null : pRes.data || []
  };
}
