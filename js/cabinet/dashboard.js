import { BATTERY_MAX_TOKENS } from '../core/config.js';
import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';
import { applyBackendProfile } from './profile.js';
import { extractAdsSuffix } from '../utils/formatters.js';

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

function resolveAccountState(data, cleanAdsId) {
  const rawStatus = String(
    data.account_status || data.activation_status || data.client_status || data.status_account || ''
  )
    .trim()
    .toLowerCase();

  if (
    rawStatus === 'rejected' ||
    rawStatus === 'declined' ||
    rawStatus === 'denied' ||
    rawStatus === 'blocked' ||
    rawStatus.includes('отклон') ||
    rawStatus.includes('қабылданба') ||
    rawStatus.includes('reject')
  ) {
    return 'rejected';
  }

  if (
    rawStatus === 'active' ||
    rawStatus === 'approved' ||
    rawStatus === 'активен' ||
    rawStatus === 'белсенді' ||
    (Boolean(cleanAdsId) && rawStatus !== 'unverified' && rawStatus !== 'pending')
  ) {
    return 'active';
  }

  return 'pending';
}

/**
 * Updates activation status, ADS ID, balance, and battery level from backend/Supabase data.
 */
export function applyCabinetAccountData(data = {}) {
  cabinetState.accountData = data;
  applyBackendProfile(data);

  const rawBal =
    data.balance !== undefined && data.balance !== null && Number(data.balance) > 0
      ? data.balance
      : data.balance_tokens !== undefined && data.balance_tokens !== null
      ? data.balance_tokens
      : data.balance;
  const balNum = Number(rawBal || 0);
  const explicitPct =
    data.budget_level !== undefined && data.budget_level !== null
      ? Number(data.budget_level)
      : data.budget_percent !== undefined && data.budget_percent !== null
      ? Number(data.budget_percent)
      : null;

  const pct =
    explicitPct !== null && Number.isFinite(explicitPct)
      ? Math.min(100, Math.max(0, explicitPct))
      : balNum > 0
      ? Math.min(100, Math.max(5, (balNum / BATTERY_MAX_TOKENS) * 100))
      : 0;

  const fillEl = document.getElementById('battery-fill');
  const pctEl = document.getElementById('battery-percent');
  if (fillEl) fillEl.style.width = pct + '%';
  if (pctEl) pctEl.innerText = Math.round(pct) + '%';

  const badgeEl = document.getElementById('cabinet-status-badge');
  const headerSub = document.getElementById('cab-header-subtitle');
  const profAdsId = document.getElementById('prof-ads-id');
  const drawerStatus = document.getElementById('drawer-account-status');
  const drawerAdsId = document.getElementById('drawer-ads-id');

  const adsIdStr = extractAdsSuffix(data.ad_account_suffix || data.ads_id || data.ad_account_id || '');
  const accountState = resolveAccountState(data, adsIdStr);
  const isKz = cabinetState.currentLang === 'kz';

  if (adsIdStr) {
    if (headerSub) headerSub.innerText = `ADS ID: ${adsIdStr}`;
    if (drawerAdsId) drawerAdsId.innerText = `ADS ID: ${adsIdStr}`;
    if (profAdsId) {
      profAdsId.innerText = adsIdStr;
      profAdsId.className =
        accountState === 'rejected'
          ? 'font-mono font-medium text-red-600'
          : 'font-mono font-medium text-[#1877F2]';
    }
  } else if (accountState === 'rejected') {
    const rejectedLbl = isKz ? 'Қабылданбады' : 'Отклонён';
    const unlinkedLbl = isKz ? 'байланыстырылмаған' : 'не привязан';
    if (headerSub) headerSub.innerText = `ADS ID: ${unlinkedLbl}`;
    if (drawerAdsId) drawerAdsId.innerText = `ADS ID: ${unlinkedLbl}`;
    if (profAdsId) {
      profAdsId.innerText = rejectedLbl;
      profAdsId.className = 'font-mono font-medium text-red-600';
    }
  } else {
    const unlinkedLbl = isKz ? 'байланыстырылмаған' : 'не привязан';
    const waitingLbl = isKz ? 'Байланыстыруды күтуде' : 'Ожидает привязки';
    if (headerSub) headerSub.innerText = `ADS ID: ${unlinkedLbl}`;
    if (drawerAdsId) drawerAdsId.innerText = `ADS ID: ${unlinkedLbl}`;
    if (profAdsId) {
      profAdsId.innerText = waitingLbl;
      profAdsId.className = 'font-mono font-medium text-[#1877F2]';
    }
  }

  if (accountState === 'active') {
    const activeLbl = isKz ? 'Белсенді' : 'Активен';
    if (badgeEl) {
      badgeEl.innerText = activeLbl;
      badgeEl.className = 'text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700';
    }
    if (drawerStatus) {
      drawerStatus.innerText = `${isKz ? 'Мәртебе' : 'Статус'}: ${activeLbl}`;
      drawerStatus.className = 'text-[10px] font-medium text-emerald-600 mt-0.5';
    }
  } else if (accountState === 'rejected') {
    const rejectedLbl = isKz ? 'Қабылданбады' : 'Отклонён';
    if (badgeEl) {
      badgeEl.innerText = rejectedLbl;
      badgeEl.className = 'text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-red-600';
    }
    if (drawerStatus) {
      drawerStatus.innerText = `${isKz ? 'Мәртебе' : 'Статус'}: ${rejectedLbl}`;
      drawerStatus.className = 'text-[10px] font-medium text-red-600 mt-0.5';
    }
  } else {
    const pendingLbl = isKz ? 'Тексерілуде' : 'На проверке';
    if (badgeEl) {
      badgeEl.innerText = pendingLbl;
      badgeEl.className = 'text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700';
    }
    if (drawerStatus) {
      drawerStatus.innerText = `${isKz ? 'Мәртебе' : 'Статус'}: ${pendingLbl}`;
      drawerStatus.className = 'text-[10px] font-medium text-slate-600 mt-0.5';
    }
  }

  const balEl = document.getElementById('cab-balance');
  const finBalEl = document.getElementById('fin-kpi-bal');
  if (balEl) {
    balEl.innerText = `${balNum.toLocaleString('ru-RU')} ${cabinetState.currentLang === 'kz' ? 'токен' : 'токенов'} ($${balNum.toLocaleString('ru-RU')})`;
  }
  if (finBalEl) {
    finBalEl.innerText = `${balNum.toLocaleString('ru-RU')} ток. ($${balNum.toLocaleString('ru-RU')})`;
  }

  const explicitSub =
    typeof data.subscription_active === 'boolean'
      ? data.subscription_active
      : typeof data.sub_active === 'boolean'
      ? data.sub_active
      : null;

  updateSubscriptionUI(explicitSub !== null ? explicitSub : balNum > 0);
}

/**
 * Initializes the dashboard promo slider and binds `window.setSlide`.
 */
export function initDashboard() {
  const totalSlides = 3;

  window.setSlide = function (index) {
    cabinetState.currentSlide = index;
    const track = document.getElementById('slider-track');
    if (track) track.style.transform = `translateX(calc(-${index * 100}% - ${index * 12}px))`;

    for (let i = 0; i < totalSlides; i++) {
      const dot = document.getElementById(`slide-dot-${i}`);
      if (dot) {
        dot.className =
          index === i
            ? 'w-4 h-1.5 rounded-full bg-[#1877F2] transition-all'
            : 'w-1.5 h-1.5 rounded-full bg-slate-300 transition-all';
      }
    }
  };

  if (sliderIntervalId) clearInterval(sliderIntervalId);
  sliderIntervalId = setInterval(() => {
    cabinetState.currentSlide = (cabinetState.currentSlide + 1) % totalSlides;
    window.setSlide(cabinetState.currentSlide);
  }, 5500);
}
