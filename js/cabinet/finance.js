import { getTokenPriceKzt, MIN_TOKEN_TOPUP } from '../core/config.js';
import { escapeHtml } from '../utils/formatters.js';
import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';

/**
 * Updates subscription conditions & KPI balance inside the finance section from live backend data.
 */
export function renderFinanceSummary(data = {}) {
  const lang = cabinetState.currentLang;
  const rawBal =
    data.balance !== undefined && data.balance !== null && Number(data.balance) > 0
      ? data.balance
      : data.balance_tokens !== undefined && data.balance_tokens !== null
      ? data.balance_tokens
      : data.balance;
  const balNum = Number(rawBal || 0);

  const finBalEl = document.getElementById('fin-kpi-bal');
  if (finBalEl) {
    finBalEl.innerText = `${balNum.toLocaleString('ru-RU')} ток. ($${balNum.toLocaleString('ru-RU')})`;
  }

  const tariffEl = document.getElementById('fin-tariff-val');
  if (tariffEl) {
    const tariff = String(data.tariff || data.plan || '').trim();
    const explicitSub =
      typeof data.subscription_active === 'boolean'
        ? data.subscription_active
        : typeof data.sub_active === 'boolean'
        ? data.sub_active
        : null;
    const isSub = explicitSub !== null ? explicitSub : balNum > 0;
    if (tariff) {
      tariffEl.innerText = tariff;
    } else if (isSub) {
      tariffEl.innerText = 'Start';
    } else {
      tariffEl.innerText = lang === 'kz' ? 'Таңдалмаған' : 'Не выбран';
    }
  }

  const minEl = document.getElementById('fin-min-val');
  if (minEl) {
    const minTopup = Number(data.min_topup || MIN_TOKEN_TOPUP);
    minEl.innerText =
      lang === 'kz'
        ? `${minTopup.toLocaleString('ru-RU')} токеннен ($${minTopup})`
        : `от ${minTopup.toLocaleString('ru-RU')} токенов ($${minTopup})`;
  }

  const rateEl = document.getElementById('fin-rate-val');
  if (rateEl) {
    rateEl.innerText = data.token_rate || `1 токен TAPS = $1 (${getTokenPriceKzt()} ₸)`;
  }
}

/**
 * Extracts normalized transaction rows from `data` across possible backend field names.
 */
export function extractTransactions(data = {}) {
  const candidates = [
    data.transactions,
    data.operations,
    data.history,
    data.topups,
    data.payments
  ];
  for (const list of candidates) {
    if (Array.isArray(list) && list.length > 0) {
      return list;
    }
  }
  return Array.isArray(data.topups) ? data.topups : [];
}

/**
 * Renders topup & deduction history rows inside the finance section.
 */
export function renderTopupHistory(list) {
  const section = document.getElementById('fin-history-section');
  const container = document.getElementById('hist-list-topup');
  if (!section || !container) return;

  section.classList.remove('hidden');
  const dict = I18N_CAB[cabinetState.currentLang];

  if (!Array.isArray(list) || list.length === 0) {
    container.innerHTML = `<div class="py-4 text-center text-xs text-[#64748B]">${dict.hist_empty}</div>`;
    return;
  }

  container.innerHTML = list
    .map((item) => {
      const rawAmount = Number(item.amount ?? item.sum ?? 0);
      const typeStr = String(item.type || item.kind || '').toLowerCase();
      const isDebit =
        rawAmount < 0 ||
        typeStr === 'debit' ||
        typeStr === 'spend' ||
        typeStr === 'charge' ||
        typeStr.includes('спис');
      const absAmount = Math.abs(rawAmount);
      const sign = isDebit ? '−' : '+';
      const amountClass = isDebit ? 'text-red-600' : 'text-[#1877F2]';
      const isKz = cabinetState.currentLang === 'kz';
      const title =
        item.breakdown ||
        item.description ||
        item.title ||
        (isDebit ? (isKz ? 'Жарнама шығыны' : 'Списание за рекламу') : 'Kaspi Pay');
      const dateStr = item.date || item.created_at || '';
      const statusStr = item.status || '';

      return `
      <div class="py-3 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-semibold text-[#0F172A] truncate">${escapeHtml(title)}</div>
          <div class="text-[11px] text-[#64748B] break-words">${escapeHtml(dateStr)}${statusStr ? (dateStr ? ' • ' : '') + escapeHtml(statusStr) : ''}</div>
        </div>
        <span class="font-bold tabular-nums ${amountClass} shrink-0">${sign}${absAmount.toLocaleString('ru-RU')} ₸</span>
      </div>
    `;
    })
    .join('');
}
