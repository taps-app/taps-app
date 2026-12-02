import { loadComponents } from '../core/component-loader.js';
import { getInitData, getTelegramUser, initTelegramWebApp } from '../core/telegram.js';
import { postCabinetAction } from '../services/api.js';
import {
  getSavedProfile,
  getSavedTelegramId,
  markUserRegistered,
  saveProfileCache
} from '../services/auth.js';
import { fetchClientByTelegramId, getSession } from '../services/supabase.js';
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

    const cachedProfile = getSavedProfile(resolvedUid);
    if (cachedProfile) {
      applyCabinetAccountData({
        telegram_id: resolvedUid,
        ...cachedProfile
      });
    }

    let loadedFromBackend = false;
    const initData = getInitData();

    if (initData) {
      try {
        const data = await postCabinetAction({ action: 'auth', initData });
        if (data && data.status === 'ok') {
          loadedFromBackend = true;
          applyCabinetAccountData(data);

          cabinetState.liveCampaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
          renderCampaigns(cabinetState.liveCampaigns);

          cabinetState.liveTopups = Array.isArray(data.topups) ? data.topups : [];
          renderTopupHistory(cabinetState.liveTopups);

          if (resolvedUid) {
            saveProfileCache(resolvedUid, {
              ...(cachedProfile || {}),
              first_name: data.first_name || (user && user.first_name) || (cachedProfile && cachedProfile.name) || '',
              username: data.username || (user && user.username) || '',
              ad_account_suffix: data.ad_account_suffix || data.ads_id || '',
              account_status: data.account_status || '',
              balance: Number(data.balance || 0),
              subscription_active: Boolean(data.subscription_active)
            });
          }
        }
      } catch (err) {
        console.error('Cabinet auth error:', err);
      }
    }

    // Если есть активная Supabase-сессия, дополняем профиль напрямую из таблицы clients
    if (resolvedUid) {
      try {
        const sbSession = await getSession();
        if (sbSession && sbSession.user) {
          const clientRow = await fetchClientByTelegramId(resolvedUid);
          if (clientRow) {
            loadedFromBackend = true;
            const merged = { ...(cabinetState.accountData || {}), ...clientRow };
            applyCabinetAccountData(merged);
            saveProfileCache(resolvedUid, merged);
          }
        }
      } catch (sbErr) {
        console.error('Supabase client fetch error:', sbErr);
      }
    }

    if (!loadedFromBackend && !cachedProfile) {
      applyCabinetAccountData({ telegram_id: resolvedUid || '', balance: 0 });
    }
  } catch (globalErr) {
    console.error('Init error:', globalErr);
  }
}

document.addEventListener('DOMContentLoaded', bootCabinetPage);
