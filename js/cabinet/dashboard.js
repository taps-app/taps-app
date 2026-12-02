import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';

let sliderIntervalId = null;

/**
 * Updates subscription status badge across dashboard and finance views.
 */
export function updateSubscriptionUI(isActive) {
  cabinetState.isSubActiveState = Boolean(isActive);
  const dict = I18N_CAB[cabinetState.currentLang];
  const dot = document.getElementById('sub-status-dot');
  const txt = document.getElementById('sub-status-text');
  const payBtn = document.getElementById('sub-pay-btn');
  const finTxt = document.getElementById('fin-sub-status');

  if (isActive) {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-[#10B981] shrink-0';
    if (txt) {
      txt.innerText = dict.sub_active;
      txt.className = 'text-[#10B981]';
    }
    if (payBtn) payBtn.innerText = dict.sub_renew;
    if (finTxt) {
      finTxt.innerText = dict.sub_active;
      finTxt.className = 'font-medium text-[#10B981]';
    }
  } else {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-slate-400 shrink-0';
    if (txt) {
      txt.innerText = dict.sub_inactive;
      txt.className = 'text-slate-600';
    }
    if (payBtn) payBtn.innerText = dict.sub_pay;
    if (finTxt) {
      finTxt.innerText = dict.sub_inactive;
      finTxt.className = 'font-medium text-slate-600';
    }
  }
}

/**
 * Updates activation status, ADS ID, balance, and battery level from backend data.
 */
export function applyCabinetAccountData(data) {
  const balNum = Number(data.balance || 0);
  const pct = Math.min(100, Math.max(3, (balNum / 100000) * 100));
  const fillEl = document.getElementById('battery-fill');
  const pctEl = document.getElementById('battery-percent');
  if (fillEl) fillEl.style.width = pct + '%';
  if (pctEl) pctEl.innerText = Math.round(pct) + '%';

  const badgeEl = document.getElementById('cabinet-status-badge');
  const headerSub = document.getElementById('cab-header-subtitle');
  const profAdsId = document.getElementById('prof-ads-id');
  const drawerStatus = document.getElementById('drawer-account-status');

  if (data.ad_account_suffix) {
    const adsIdStr = '••••••' + data.ad_account_suffix;
    if (headerSub) headerSub.innerText = `ADS ID: ${adsIdStr}`;
    if (profAdsId) profAdsId.innerText = adsIdStr;
    if (badgeEl) {
      badgeEl.innerText = 'Активен';
      badgeEl.className = 'text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700';
    }
    if (drawerStatus) drawerStatus.innerText = 'Статус: Активен';
  } else {
    if (headerSub) headerSub.innerText = 'ADS ID: не привязан';
    if (profAdsId) profAdsId.innerText = 'Ожидает привязки';
    if (badgeEl) {
      badgeEl.innerText = 'На проверке';
      badgeEl.className = 'text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700';
    }
    if (drawerStatus) drawerStatus.innerText = 'Статус: На проверке';
  }

  const balEl = document.getElementById('cab-balance');
  const finBalEl = document.getElementById('fin-kpi-bal');
  if (balEl) {
    balEl.innerText = `${balNum.toLocaleString('ru-RU')} ${cabinetState.currentLang === 'kz' ? 'токен' : 'токенов'}`;
  }
  if (finBalEl) {
    finBalEl.innerText = `${balNum.toLocaleString('ru-RU')} ток.`;
  }

  updateSubscriptionUI(balNum > 0 || Boolean(data.subscription_active));
}

/**
 * Initializes the dashboard promo slider and binds `window.setSlide`.
 */
export function initDashboard() {
  window.setSlide = function (index) {
    cabinetState.currentSlide = index;
    const track = document.getElementById('slider-track');
    if (track) track.style.transform = `translateX(calc(-${index * 100}% - ${index * 12}px))`;
    const d0 = document.getElementById('slide-dot-0');
    const d1 = document.getElementById('slide-dot-1');
    if (d0) {
      d0.className =
        index === 0 ? 'w-4 h-1.5 rounded-full bg-[#1877F2] transition-all' : 'w-1.5 h-1.5 rounded-full bg-slate-300 transition-all';
    }
    if (d1) {
      d1.className =
        index === 1 ? 'w-4 h-1.5 rounded-full bg-[#1877F2] transition-all' : 'w-1.5 h-1.5 rounded-full bg-slate-300 transition-all';
    }
  };

  if (sliderIntervalId) clearInterval(sliderIntervalId);
  sliderIntervalId = setInterval(() => {
    cabinetState.currentSlide = (cabinetState.currentSlide + 1) % 2;
    window.setSlide(cabinetState.currentSlide);
  }, 5500);
}
