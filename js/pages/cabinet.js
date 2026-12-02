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
import { renderTopupHistory } from '../cabinet/finance.js';
import { initBilling } from '../cabinet/billing.js';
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

/**
 * Fetches fresh client data: Supabase `clients` first (~100ms), falling back
 * immediately to `SCRIPT_URL` (`cache: 'no-store'`, `_t=Date.now()`) on 401/empty.
 */
async function fetchFreshCabinetData({ user, resolvedUid, initData, fallbackToCache = false }) {
  if (isRefreshing) return;
  isRefreshing = true;

  try {
    let loadedFresh = false;
    let supabaseHadPermission = false;

    // 1. Быстрый приоритетный канал: Supabase `clients`
    if (resolvedUid) {
      try {
        const clientRow = await fetchClientByTelegramId(resolvedUid);
        supabaseHadPermission = true;
        if (clientRow) {
          loadedFresh = true;
          const normalizedSb = normalizeAccountPayload(clientRow);
          applyCabinetAccountData(normalizedSb);
          saveProfileCache(resolvedUid, {
            telegram_id: resolvedUid,
            first_name: normalizedSb.first_name || normalizedSb.name || (user && user.first_name) || '',
            username: normalizedSb.username || (user && user.username) || '',
            ad_account_suffix: normalizedSb.ad_account_suffix,
            account_status: normalizedSb.account_status,
            balance: Number(normalizedSb.balance || 0),
            subscription_active: Boolean(normalizedSb.subscription_active)
          });
        }
      } catch (sbErr) {
        // 401 permission denied / RLS -> сразу переключаемся на SCRIPT_URL без задержки
      }
    }

    // 2. Fallback (или подгрузка кампаний/истории пополнений) через SCRIPT_URL без кэширования
    if (initData) {
      try {
        const data = await postCabinetAction({ action: 'auth', initData });
        if (data && data.status === 'ok') {
          cabinetState.liveCampaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
          renderCampaigns(cabinetState.liveCampaigns);

          cabinetState.liveTopups = Array.isArray(data.topups) ? data.topups : [];
          renderTopupHistory(cabinetState.liveTopups);

          if (!loadedFresh || !supabaseHadPermission) {
            loadedFresh = true;
            const normalizedApi = normalizeAccountPayload(data);
            applyCabinetAccountData(normalizedApi);

            if (resolvedUid) {
              saveProfileCache(resolvedUid, {
                telegram_id: resolvedUid,
                first_name: normalizedApi.first_name || (user && user.first_name) || '',
                username: normalizedApi.username || (user && user.username) || '',
                ad_account_suffix: normalizedApi.ad_account_suffix,
                account_status: normalizedApi.account_status,
                balance: Number(normalizedApi.balance || 0),
                subscription_active: Boolean(normalizedApi.subscription_active)
              });
            }
          }
        }
      } catch (err) {
        console.error('Cabinet auth error:', err);
      }
    }

    if (!loadedFresh && fallbackToCache) {
      const cachedProfile = getSavedProfile(resolvedUid);
      if (cachedProfile) {
        applyCabinetAccountData(
          normalizeAccountPayload({
            telegram_id: resolvedUid,
            ...cachedProfile
          })
        );
      } else {
        applyCabinetAccountData({ telegram_id: resolvedUid || '', balance: 0 });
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
        if (cabinetState.accountData) {
          applyCabinetAccountData(cabinetState.accountData);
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
