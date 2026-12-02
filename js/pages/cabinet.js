import { loadComponents } from '../core/component-loader.js';
import { getInitData, getTelegramUser, initTelegramWebApp } from '../core/telegram.js';
import { postCabinetAction } from '../services/api.js';
import { markUserRegistered } from '../services/auth.js';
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
      }
    });

    const user = getTelegramUser();
    const uid = user ? user.id : 'guest';
    localStorage.removeItem('taps_topups_' + uid);

    window.setCabLang(cabinetState.currentLang);

    if (user) {
      applyTelegramProfile(user);
    }

    const initData = getInitData();
    if (initData) {
      try {
        const data = await postCabinetAction({ action: 'auth', initData });
        if (data && data.status === 'ok') {
          applyCabinetAccountData(data);

          cabinetState.liveCampaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
          renderCampaigns(cabinetState.liveCampaigns);

          cabinetState.liveTopups = Array.isArray(data.topups) ? data.topups : [];
          renderTopupHistory(cabinetState.liveTopups);

          if (user) {
            markUserRegistered(user.id);
          }
        }
      } catch (err) {
        console.error(err);
      }
    }
  } catch (globalErr) {
    console.error('Init error:', globalErr);
  }
}

document.addEventListener('DOMContentLoaded', bootCabinetPage);
