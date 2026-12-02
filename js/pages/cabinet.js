import { loadComponents } from '../core/component-loader.js';
import { getInitData, getTelegramUser, initTelegramWebApp } from '../core/telegram.js';
import { extractAdsSuffix } from '../utils/formatters.js';
import { postCabinetAction } from '../services/api.js';
import {
  getSavedProfile,
  getSavedTelegramId,
  markUserRegistered,
  saveProfileCache
} from '../services/auth.js';
import { fetchClientByTelegramId } from '../services/supabase.js';
import { cabinetState } from '../cabinet/state.js';
import { initCabinetI18n } from '../cabinet/i18n.js';
import { initMenu } from '../cabinet/menu.js';
import { applyCabinetAccountData, initDashboard, updateSubscriptionUI } from '../cabinet/dashboard.js';
import { buildWaLink, initLaunch } from '../cabinet/launch.js';
import { initCampaigns, renderCampaigns } from '../cabinet/campaigns.js';
import { initCreatives } from '../cabinet/creatives.js';
import { extractTransactions, renderFinanceSummary, renderTopupHistory } from '../cabinet/finance.js';
import { initBilling, renderBillingHistory, renderBillingSection } from '../cabinet/billing.js';
import { applyTelegramProfile, initProfileActions } from '../cabinet/profile.js';
import { initModals, updateTopupNoticeLanguage } from '../cabinet/modals.js';

let isRefreshing = false;
let lastRefreshAt = 0;

function normalizeAccountPayload(source = {}) {
  const cleanAds = extractAdsSuffix(source.ad_account_suffix || source.ads_id || source.ad_account_id || '');
  return {
    ...source,
    ad_account_suffix: cleanAds,
    account_status:
      source.account_status || source.activation_status || source.client_status || (cleanAds ? 'active' : 'unverified')
  };
}

function applyFullCabinetState(merged, user, resolvedUid) {
  applyCabinetAccountData(merged);
  renderFinanceSummary(merged);
  renderBillingSection(merged);

  if (resolvedUid) {
    saveProfileCache(resolvedUid, {
      telegram_id: resolvedUid,
      first_name: merged.first_name || merged.name || (user && user.first_name) || '',
      username: merged.username || (user && user.username) || '',
      ad_account_suffix: merged.ad_account_suffix || '',
      account_status: merged.account_status || '',
      tariff: merged.tariff || '',
      balance: Number(merged.balance || 0),
      subscription_active: Boolean(merged.subscription_active)
    });
  }
}

/**
 * Hybrid loader:
 * 1. Reads Supabase `clients` first for instant `account_status` & `ad_account_suffix` (~100ms).
 * 2. Always fetches full financial profile (balance, budget level, tariff, campaigns,
 *    transactions/topups) from `SCRIPT_URL` with `cache: 'no-store'` and `_t=Date.now()`,
 *    merging without losing Supabase status/ADS ID.
 */
async function fetchFreshCabinetData({ user, resolvedUid, initData, fallbackToCache = false }) {
  if (isRefreshing) return;
  isRefreshing = true;

  try {
    let sbData = null;
    let apiData = null;

    const sbPromise = resolvedUid
      ? fetchClientByTelegramId(resolvedUid).catch(() => null)
      : Promise.resolve(null);

    const apiPromise = initData
      ? postCabinetAction({ action: 'auth', initData }).catch((err) => {
          console.error('Cabinet auth error:', err);
          return null;
        })
      : Promise.resolve(null);

    // 1. Быстрый приоритетный отклик из Supabase (статус и ADS ID)
    const clientRow = await sbPromise;
    if (clientRow) {
      sbData = normalizeAccountPayload(clientRow);
      applyFullCabinetState(sbData, user, resolvedUid);
    }

    // 2. Полный профиль с бэкенда SCRIPT_URL (баланс, уровень бюджета, подписка, история)
    const data = await apiPromise;
    if (data && data.status === 'ok') {
      apiData = normalizeAccountPayload(data);

      cabinetState.liveCampaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
      renderCampaigns(cabinetState.liveCampaigns);

      cabinetState.liveTopups = extractTransactions(data);
      renderTopupHistory(cabinetState.liveTopups);

      cabinetState.liveBillingHistory = Array.isArray(data.invoices)
        ? data.invoices
        : Array.isArray(data.billing_history)
        ? data.billing_history
        : [];

      const merged = {
        ...(sbData || {}),
        ...apiData,
        // Сохраняем актуальные status/ADS ID из Supabase, если SCRIPT_URL их не вернул
        ad_account_suffix: (sbData && sbData.ad_account_suffix) || apiData.ad_account_suffix,
        account_status:
          (sbData && sbData.account_status) || apiData.account_status
      };

      applyFullCabinetState(merged, user, resolvedUid);
    } else {
      renderCampaigns(cabinetState.liveCampaigns);
      renderTopupHistory(cabinetState.liveTopups);
      renderBillingHistory(cabinetState.liveBillingHistory);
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
  initTelegramWebApp('#FFFFFF', '#F2F4F7');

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
        updateTopupNoticeLanguage(lang);
        updateSubscriptionUI(cabinetState.isSubActiveState);
        buildWaLink();
        renderCampaigns(cabinetState.liveCampaigns);
        renderTopupHistory(cabinetState.liveTopups);
        renderBillingHistory(cabinetState.liveBillingHistory);
        if (cabinetState.accountData) {
          applyCabinetAccountData(cabinetState.accountData);
          renderFinanceSummary(cabinetState.accountData);
        }
      }
    });

    const user = getTelegramUser();
    const resolvedUid = (user && user.id) || getSavedTelegramId();
    const uidKey = resolvedUid || 'guest';
    localStorage.removeItem('taps_topups_' + uidKey);

    window.setCabLang(cabinetState.currentLang);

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
