import { loadComponents } from '../core/component-loader.js';
import {
  enableAutoAnimate,
  getInitData,
  getTelegramUser,
  initTelegramWebApp,
  refreshLucideIcons,
  triggerHaptic
} from '../core/telegram.js';
import { extractAdsSuffix } from '../utils/formatters.js';
import { postCabinetAction } from '../services/api.js';
import {
  getSavedProfile,
  getSavedTelegramId,
  markUserRegistered,
  saveProfileCache
} from '../services/auth.js';
import { fetchClientByTelegramId, fetchClientCampaignsAndPayments } from '../services/supabase.js';
import { cabinetState } from '../cabinet/state.js';
import { initCabinetI18n } from '../cabinet/i18n.js';
import { initMenu } from '../cabinet/menu.js';
import { applyCabinetAccountData, initDashboard, updateSubscriptionUI } from '../cabinet/dashboard.js';
import { buildWaLink, initLaunch, updateGeoSummary } from '../cabinet/launch.js';
import { initCampaigns, renderCampaigns } from '../cabinet/campaigns.js';
import { initCreatives } from '../cabinet/creatives.js';
import { extractTransactions, renderFinanceSummary, renderTopupHistory } from '../cabinet/finance.js';
import { initBilling, renderBillingHistory, renderBillingSection, updateBillingTokenPreview } from '../cabinet/billing.js';
import { applyTelegramProfile, initProfileActions, renderLegalConsentStatus } from '../cabinet/profile.js';
import { initModals, updateTopupNoticeLanguage } from '../cabinet/modals.js';

let isRefreshing = false;
let lastRefreshAt = 0;

const ADMIN_TELEGRAM_IDS = new Set(['1463087181', '8120357675']);
const ADMIN_USERNAMES = new Set(['dattabanee', 'gymconnect_kz']);

function renderOwnerAdminControl() {
  const tgUser = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe
    ? window.Telegram.WebApp.initDataUnsafe.user
    : null;
  const normalizedUsername = tgUser && tgUser.username
    ? String(tgUser.username).trim().replace(/^@+/, '').toLowerCase()
    : '';
  const isOwner = Boolean(
    tgUser &&
      (ADMIN_TELEGRAM_IDS.has(String(tgUser.id)) ||
        (normalizedUsername && ADMIN_USERNAMES.has(normalizedUsername)))
  );

  const headerSlot = document.getElementById('owner-crm-slot');
  const drawerSlot = document.getElementById('owner-crm-drawer-slot');

  if (isOwner) {
    if (headerSlot) {
      headerSlot.className = 'inline-flex';
      headerSlot.innerHTML =
        '<a href="control-taps.html" id="owner-crm-header-btn" class="px-2.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap active:scale-[0.97] transition-all shadow-2xs">CRM Админка ↗</a>';
    }
    if (drawerSlot) {
      drawerSlot.className = 'block';
      drawerSlot.innerHTML =
        '<a href="control-taps.html" id="owner-crm-drawer-btn" class="w-full py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-xs font-semibold text-white flex items-center justify-center gap-2 active:scale-[0.97] transition-all">CRM Админка ↗</a>';
    }
  } else {
    if (headerSlot) {
      headerSlot.className = 'hidden';
      headerSlot.innerHTML = '';
    }
    if (drawerSlot) {
      drawerSlot.className = 'hidden';
      drawerSlot.innerHTML = '';
    }
  }
}

function resolveBalanceValue(source = {}) {
  if (source.balance !== undefined && source.balance !== null && Number(source.balance) > 0) {
    return Number(source.balance);
  }
  if (source.balance_tokens !== undefined && source.balance_tokens !== null) {
    return Number(source.balance_tokens || 0);
  }
  return Number(source.balance || 0);
}

function normalizeAccountPayload(source = {}) {
  const cleanAds = extractAdsSuffix(source.ad_account_suffix || source.ads_id || source.ad_account_id || '');
  const bal = resolveBalanceValue(source);
  return {
    ...source,
    balance: bal,
    ad_account_suffix: cleanAds,
    account_status:
      source.account_status || source.activation_status || source.client_status || (cleanAds ? 'active' : 'unverified')
  };
}

function applyFullCabinetState(merged, user, resolvedUid) {
  applyCabinetAccountData(merged);
  renderFinanceSummary(merged);
  renderBillingSection(merged);
  renderLegalConsentStatus(merged, resolvedUid);

  if (resolvedUid) {
    saveProfileCache(resolvedUid, {
      telegram_id: resolvedUid,
      first_name: merged.first_name || merged.name || (user && user.first_name) || '',
      username: merged.username || (user && user.username) || '',
      ad_account_suffix: merged.ad_account_suffix || '',
      account_status: merged.account_status || '',
      tariff: merged.tariff || '',
      balance: Number(merged.balance || 0),
      subscription_active: Boolean(merged.subscription_active),
      legal_accepted: Boolean(merged.legal_accepted || merged.accepted_terms),
      legal_accepted_at: merged.legal_accepted_at || merged.accepted_terms_at || ''
    });
  }
}

/**
 * Hybrid loader:
 * 1. Queries Supabase (`clients`, and optionally `campaigns`/`payments`) for live CRM state.
 * 2. Always fetches full backend profile from `SCRIPT_URL` (`cache: 'no-store'`, `_t=Date.now()`).
 * 3. Merges them cleanly so CRM edits in Supabase (status, ADS ID, balance, subscription,
 *    campaign statuses) are never overwritten by stale Apps Script values.
 */
async function fetchFreshCabinetData({ user, resolvedUid, initData, fallbackToCache = false }) {
  if (isRefreshing) return;
  isRefreshing = true;

  try {
    let sbData = null;
    let sbLists = null;
    let apiData = null;

    const sbClientPromise = resolvedUid
      ? fetchClientByTelegramId(resolvedUid).catch(() => null)
      : Promise.resolve(null);

    const sbListsPromise = resolvedUid
      ? fetchClientCampaignsAndPayments(resolvedUid).catch(() => null)
      : Promise.resolve(null);

    const apiPromise = initData
      ? postCabinetAction({ action: 'auth', initData }).catch((err) => {
          console.error('Cabinet auth error:', err);
          return null;
        })
      : Promise.resolve(null);

    const clientRow = await sbClientPromise;
    if (clientRow) {
      sbData = normalizeAccountPayload(clientRow);
      applyFullCabinetState(sbData, user, resolvedUid);
    }

    const [listsResult, data] = await Promise.all([sbListsPromise, apiPromise]);
    sbLists = listsResult;

    if (data && data.status === 'ok') {
      apiData = normalizeAccountPayload(data);
    }

    const campaigns =
      sbLists && Array.isArray(sbLists.campaigns)
        ? sbLists.campaigns
        : apiData && Array.isArray(apiData.campaigns)
        ? apiData.campaigns
        : cabinetState.liveCampaigns;

    cabinetState.liveCampaigns = campaigns;
    renderCampaigns(cabinetState.liveCampaigns);

    const transactions =
      sbLists && Array.isArray(sbLists.payments) && sbLists.payments.length > 0
        ? sbLists.payments
        : apiData
        ? extractTransactions(apiData)
        : cabinetState.liveTopups;

    cabinetState.liveTopups = transactions;
    renderTopupHistory(cabinetState.liveTopups);

    if (apiData) {
      cabinetState.liveBillingHistory = Array.isArray(apiData.invoices)
        ? apiData.invoices
        : Array.isArray(apiData.billing_history)
        ? apiData.billing_history
        : [];
    }
    renderBillingHistory(cabinetState.liveBillingHistory);

    if (sbData || apiData) {
      const merged = {
        ...(apiData || {}),
        ...(sbData || {}),
        ad_account_suffix: sbData ? sbData.ad_account_suffix : apiData.ad_account_suffix,
        account_status: sbData ? sbData.account_status : apiData.account_status,
        balance:
          sbData && sbData.balance !== undefined && sbData.balance !== null
            ? Number(sbData.balance)
            : Number((apiData && apiData.balance) || 0),
        subscription_active:
          sbData && typeof sbData.subscription_active === 'boolean'
            ? sbData.subscription_active
            : Boolean(apiData && apiData.subscription_active),
        tariff: (sbData && sbData.tariff) || (apiData && apiData.tariff) || ''
      };
      applyFullCabinetState(merged, user, resolvedUid);
    }

    if (!sbData && !apiData && fallbackToCache) {
      const cachedProfile = getSavedProfile(resolvedUid);
      if (cachedProfile) {
        applyFullCabinetState(
          normalizeAccountPayload({
            telegram_id: resolvedUid,
            ...cachedProfile
          }),
          user,
          resolvedUid
        );
      } else {
        applyFullCabinetState({ telegram_id: resolvedUid || '', balance: 0 }, user, resolvedUid);
      }
    }

    lastRefreshAt = Date.now();
  } finally {
    isRefreshing = false;
  }
}

async function bootCabinetPage() {
  initTelegramWebApp('#F6F8FB', '#F6F8FB');

  try {
    // Строго ждём полной вставки всех HTML-компонентов перед работой с DOM и запросами
    await loadComponents();

    initMenu();
    initDashboard();
    initCampaigns();
    initCreatives();
    initBilling();
    initProfileActions();
    initModals();
    initLaunch();

    initCabinetI18n({
      onAfterLangChange(lang) {
        triggerHaptic('light');
        updateTopupNoticeLanguage(lang);
        if (typeof window.updateTopupCalc === 'function') window.updateTopupCalc();
        updateBillingTokenPreview();
        updateSubscriptionUI(cabinetState.isSubActiveState);
        buildWaLink();
        updateGeoSummary();
        renderCampaigns(cabinetState.liveCampaigns);
        renderTopupHistory(cabinetState.liveTopups);
        renderBillingHistory(cabinetState.liveBillingHistory);
        if (cabinetState.accountData) {
          applyCabinetAccountData(cabinetState.accountData);
          renderFinanceSummary(cabinetState.accountData);
          renderLegalConsentStatus(cabinetState.accountData);
        } else {
          renderLegalConsentStatus({});
        }
        refreshLucideIcons();
      }
    });

    const user = getTelegramUser();
    const resolvedUid = (user && user.id) || getSavedTelegramId();
    const uidKey = resolvedUid || 'guest';
    localStorage.removeItem('taps_topups_' + uidKey);

    window.setCabLang(cabinetState.currentLang);
    renderOwnerAdminControl();
    refreshLucideIcons();
    enableAutoAnimate([
      '#cab-campaigns-list',
      '#cab-all-campaigns-list',
      '#hist-list-topup',
      '#billing-history-list',
      '#geo-options-scroll'
    ]);
    if (window.location.hash === '#rules' && typeof window.selectMenu === 'function') {
      window.selectMenu('rules');
    }

    if (user) {
      applyTelegramProfile(user);
      markUserRegistered(user.id);
    }

    const initData = getInitData();

    await fetchFreshCabinetData({
      user,
      resolvedUid,
      initData,
      fallbackToCache: true
    });

    const refreshOnReturn = () => {
      if (Date.now() - lastRefreshAt < 1500) return;
      fetchFreshCabinetData({
        user,
        resolvedUid,
        initData,
        fallbackToCache: false
      });
    };

    window.addEventListener('focus', refreshOnReturn);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        refreshOnReturn();
      }
    });
  } catch (globalErr) {
    console.error('Init error:', globalErr);
  }
}

document.addEventListener('DOMContentLoaded', bootCabinetPage);
