import { getTelegramUser, openExternalLink, triggerHaptic } from '../core/telegram.js';
import { TELEGRAM_SUPPORT_URL } from '../core/config.js';
import { escapeHtml } from '../utils/formatters.js';
import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';

function getCampaignBadgeClass(statusText) {
  const s = String(statusText || '').toLowerCase();
  if (s.includes('запущ') || s.includes('актив') || s.includes('белсен')) {
    return 'text-emerald-700 bg-emerald-50 border border-emerald-200/70';
  }
  if (s.includes('пауз') || s.includes('приостанов')) {
    return 'text-amber-700 bg-amber-50 border border-amber-200/70';
  }
  if (s.includes('отклон') || s.includes('қабылданба')) {
    return 'text-red-600 bg-red-50 border border-red-200/70';
  }
  return 'text-[#1877F2] bg-white border border-slate-900/[0.06]';
}

/**
 * Renders campaigns in both dashboard preview and full campaigns section.
 */
export function renderCampaigns(campaigns) {
  const dashContainer = document.getElementById('cab-campaigns-list');
  const allContainer = document.getElementById('cab-all-campaigns-list');
  const lang = cabinetState.currentLang;
  const dict = I18N_CAB[lang];

  if (!campaigns || campaigns.length === 0) {
    if (dashContainer) {
      dashContainer.innerHTML = `
        <button type="button" onclick="selectMenu('launch')"
                class="w-full text-xs text-[#64748B] bg-[#F8FAFC] border border-slate-900/[0.06] hover:bg-slate-100 p-4 rounded-2xl text-center active:scale-[0.98] transition-all duration-150">
          ${dict.empty_rk_dash}
        </button>`;
    }
    if (allContainer) {
      allContainer.innerHTML = `<div class="text-xs text-[#64748B] bg-[#F8FAFC] border border-slate-900/[0.06] p-4 rounded-2xl text-center">${dict.empty_rk_all}</div>`;
    }
    return;
  }

  const pauseLabel = lang === 'kz' ? 'Паузаға қою' : 'Поставить на паузу';
  const budgetLabel = lang === 'kz' ? 'Бюджетті өзгерту' : 'Изменить бюджет';

  const cardsHtml = campaigns
    .map((c) => {
      const rawName = String(c.name || c.adcode || 'Кампания');
      const name = escapeHtml(rawName);
      const status = escapeHtml(c.status || (lang === 'kz' ? 'Модерацияда' : 'На модерации'));
      const badgeClass = getCampaignBadgeClass(c.status);
      const budget = escapeHtml(c.budget || `${c.spend_kzt || 0} ток.`);
      const city = escapeHtml(c.city || 'Весь Казахстан');
      return `
        <div class="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-900/[0.06] space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-semibold text-xs text-[#0F172A] truncate">${name}</div>
              <div class="text-[11px] text-[#64748B] mt-0.5 truncate tabular-nums">${city} • ${budget}</div>
            </div>
            <span class="text-[10px] font-semibold px-2.5 py-0.5 rounded-md shrink-0 ${badgeClass}">${status}</span>
          </div>
          <div class="flex items-center gap-2 pt-1.5 border-t border-slate-200/60">
            <button type="button" data-campaign-name="${name}" onclick="requestCampaignAction(this.dataset.campaignName, 'pause')"
                    class="flex-1 py-2 px-2.5 rounded-xl bg-white border border-slate-900/[0.06] text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50 active:scale-[0.97] transition-all duration-150">
              ${pauseLabel}
            </button>
            <button type="button" data-campaign-name="${name}" onclick="requestCampaignAction(this.dataset.campaignName, 'budget')"
                    class="flex-1 py-2 px-2.5 rounded-xl bg-white border border-slate-900/[0.06] text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50 active:scale-[0.97] transition-all duration-150">
              ${budgetLabel}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  if (dashContainer) dashContainer.innerHTML = cardsHtml;
  if (allContainer) allContainer.innerHTML = cardsHtml;
}

export function initCampaigns() {
  window.requestCampaignAction = function (campaignName, actionType) {
    triggerHaptic('light');
    const user = getTelegramUser();
    const lang = cabinetState.currentLang;
    const actionLabel =
      lang === 'kz'
        ? actionType === 'pause'
          ? 'паузаға қоюды'
          : 'бюджетін өзгертуді'
        : actionType === 'pause'
        ? 'поставить на паузу'
        : 'изменить бюджет';

    const msg =
      lang === 'kz'
        ? encodeURIComponent(
            `Сәлеметсіз бе! «${campaignName}» кампаниясын ${actionLabel} сұраймын.\n• Telegram ID: ${user ? user.id : '—'}`
          )
        : encodeURIComponent(
            `Здравствуйте! Прошу ${actionLabel} по кампании «${campaignName}».\n• Telegram ID: ${user ? user.id : 'не указан'}`
          );

    openExternalLink(`${TELEGRAM_SUPPORT_URL}?text=${msg}`);
  };
}
