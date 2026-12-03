import { loadComponents } from '../core/component-loader.js';
import { getTokenPriceKzt } from '../core/config.js';
import { refreshLucideIcons } from '../core/telegram.js';
import { escapeHtml, extractAdsSuffix } from '../utils/formatters.js';
import { showToast } from '../utils/toast.js';
import { postAppsScript } from '../services/api.js';
import {
  fetchAllCrmRecords,
  fetchClientByTelegramId,
  getSession,
  insertPaymentTransaction,
  signInWithEmail,
  signOutAdmin,
  updateCampaignById,
  updateClientAccountStatus,
  updateClientFields,
  updatePaymentStatus
} from '../services/supabase.js';

let allClients = [];
let allPayments = [];
let allCampaigns = [];
let activeDrawerTelegramId = null;
const pendingPaymentIds = new Set();

function getClientBalance(client) {
  if (!client) return 0;
  const raw = client.balance !== undefined && client.balance !== null ? client.balance : client.balance_tokens;
  return Number(raw || 0);
}

function normalizeUsername(rawUsername) {
  return String(rawUsername || '').trim().replace(/^@+/, '');
}

function getTelegramProfileUrl(client) {
  const cleanUser = normalizeUsername(client && client.username);
  if (cleanUser) return `https://t.me/${encodeURIComponent(cleanUser)}`;
  if (client && client.telegram_id) return `tg://user?id=${encodeURIComponent(String(client.telegram_id))}`;
  return '#';
}

function detectTariffFromAmount(subAmt, fallbackTariff = '') {
  if (fallbackTariff) return String(fallbackTariff).trim();
  if (subAmt >= 69000) return 'Scale';
  if (subAmt >= 39000) return 'Optimal';
  if (subAmt >= 15000) return 'Start';
  return '';
}

/**
 * Resolves subscription fee (KZT), purchased TAPS token count (1 token = $1),
 * and tariff from structured payment columns, textual breakdown, or paid KZT sum.
 */
function parsePaymentParts(payment) {
  const totalAmt = Math.max(0, Number(payment.amount || 0));
  let subAmt = Math.max(0, Number(payment.subscription_amount || 0));
  let explicitTokens = Math.max(0, Number(payment.tokens ?? payment.tokens_count ?? payment.balance_amount ?? 0));
  let tariff = String(payment.tariff || '').trim();
  const text = `${payment.breakdown || ''} ${payment.description || ''} ${tariff}`.toLowerCase();

  if (subAmt === 0) {
    if (text.includes('scale') || text.includes('69 000') || text.includes('69000')) {
      subAmt = 69000;
      tariff = tariff || 'Scale';
    } else if (text.includes('optimal') || text.includes('39 000') || text.includes('39000')) {
      subAmt = 39000;
      tariff = tariff || 'Optimal';
    } else if (text.includes('start') || text.includes('15 000') || text.includes('15000')) {
      subAmt = 15000;
      tariff = tariff || 'Start';
    }
  }

  if (explicitTokens > 0) {
    return {
      subAmt,
      tokensToAdd: explicitTokens,
      tariff: detectTariffFromAmount(subAmt, tariff)
    };
  }

  const tokenMatch = text.match(/(\d[\d\s]*)\s*(?:токенов|токен|ток\.)/);
  if (tokenMatch) {
    const parsed = Number(tokenMatch[1].replace(/\s+/g, ''));
    if (parsed > 0) {
      return {
        subAmt,
        tokensToAdd: parsed,
        tariff: detectTariffFromAmount(subAmt, tariff)
      };
    }
  }

  const kztForTokens = Math.max(0, totalAmt - subAmt);
  const tokenPriceKzt = getTokenPriceKzt();
  const convertedTokens = kztForTokens > 0 ? Math.floor(kztForTokens / tokenPriceKzt) : 0;

  return {
    subAmt,
    tokensToAdd: convertedTokens,
    tariff: detectTariffFromAmount(subAmt, tariff)
  };
}

function formatPaymentDate(rawDate) {
  if (!rawDate) return '';
  if (typeof rawDate === 'string' && /^\d{2}\.\d{2}\.\d{4}$/.test(rawDate.trim())) {
    return rawDate.trim();
  }
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function resolveClientStatusMeta(client) {
  const rawStatus = String(client.account_status || '').trim().toLowerCase();
  const hasSuffix = Boolean(extractAdsSuffix(client.ad_account_suffix || client.ads_id));

  if (rawStatus === 'rejected' || rawStatus === 'declined' || rawStatus.includes('отклон')) {
    return {
      key: 'rejected',
      label: 'Отклонён',
      badgeClass: 'bg-red-50 text-red-700 border border-red-200'
    };
  }
  if (rawStatus === 'active' || (hasSuffix && rawStatus !== 'unverified' && rawStatus !== 'pending')) {
    return {
      key: 'active',
      label: 'Активен',
      badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    };
  }
  return {
    key: 'unverified',
    label: 'На проверке',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200'
  };
}

function updateKpis() {
  document.getElementById('kpi-clients').innerText = allClients.length;
  document.getElementById('kpi-subs').innerText = allClients.filter((c) => c.subscription_active).length;
  document.getElementById('kpi-pending-pay').innerText = allPayments.filter((p) =>
    String(p.status || 'Ожидает').toLowerCase().includes('ожидает')
  ).length;
  document.getElementById('kpi-pending-rk').innerText = allCampaigns.filter((c) => {
    const s = String(c.status || 'На модерации').toLowerCase();
    return s.includes('модерац');
  }).length;
  document.getElementById('badge-clients').innerText = allClients.length;
  document.getElementById('badge-payments').innerText = allPayments.length;
  document.getElementById('badge-campaigns').innerText = allCampaigns.length;
}

function renderClients() {
  const searchEl = document.getElementById('client-search');
  const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
  const container = document.getElementById('clients-list');
  if (!container) return;

  const filtered = allClients.filter(
    (c) =>
      !q ||
      (c.first_name || '').toLowerCase().includes(q) ||
      (c.username || '').toLowerCase().includes(q) ||
      String(c.telegram_id).includes(q) ||
      String(c.ad_account_suffix || c.ads_id || '').includes(q)
  );

  if (filtered.length === 0) {
    container.innerHTML =
      '<div class="crm-surface rounded-2xl p-10 text-center text-sm font-medium text-[#475569]">Клиенты не найдены</div>';
    return;
  }

  const tokenPriceKzt = getTokenPriceKzt();

  const rowsHtml = filtered
    .map((c) => {
      const tid = escapeHtml(String(c.telegram_id));
      const cleanSuffix = extractAdsSuffix(c.ad_account_suffix || c.ads_id || '');
      const statusMeta = resolveClientStatusMeta(c);
      const subActive = Boolean(c.subscription_active);
      const tariff = escapeHtml(c.tariff || 'Start');
      const bal = getClientBalance(c);
      const balKztApprox = bal * tokenPriceKzt;
      const cleanUser = normalizeUsername(c.username);
      const usernameHtml = cleanUser
        ? `<a href="https://t.me/${encodeURIComponent(cleanUser)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()"
              class="text-xs font-semibold text-[#1877F2] hover:underline truncate inline-flex items-center gap-1">
             @${escapeHtml(cleanUser)}
           </a>`
        : `<span class="text-xs font-medium text-[#64748B]">без @username</span>`;

      const legalAt = c.legal_accepted_at || c.accepted_terms_at || '';
      const legalAccepted = Boolean(c.legal_accepted || c.accepted_terms || legalAt);
      const legalPill = legalAccepted
        ? `<span class="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">Оферта ✓</span>`
        : `<span class="inline-block text-[10px] font-semibold text-[#64748B] bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">Без акцепта</span>`;

      return `
        <tr onclick="openClientDrawer('${tid}')"
            class="hover:bg-slate-50/90 cursor-pointer transition-colors group">
          <td class="px-4 py-3.5 align-middle">
            <div class="font-bold text-sm text-[#0F172A] leading-snug">${escapeHtml(c.first_name || 'Клиент')}</div>
            <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
              ${usernameHtml}
              <span class="text-slate-300 select-none">•</span>
              <span class="text-[11px] font-mono tabular-nums font-medium text-[#475569]">ID: ${tid}</span>
              ${legalPill}
            </div>
          </td>
          <td class="px-4 py-3.5 align-middle whitespace-nowrap">
            <div class="text-sm font-bold tabular-nums text-[#0F172A]">${bal.toLocaleString('ru-RU')} ток.</div>
            <div class="text-[11px] font-medium tabular-nums text-[#475569]">$${bal.toLocaleString('ru-RU')} • ${balKztApprox.toLocaleString('ru-RU')} ₸</div>
          </td>
          <td class="px-4 py-3.5 align-middle whitespace-nowrap">
            <div class="flex flex-col items-start gap-1">
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                subActive
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-100 text-[#475569] border border-slate-200'
              }">
                ${subActive ? 'Активна' : 'Не активна'}
              </span>
              <span class="text-xs font-semibold text-[#0F172A] pl-0.5">Тариф: ${tariff}</span>
            </div>
          </td>
          <td class="px-4 py-3.5 align-middle whitespace-nowrap">
            <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${statusMeta.badgeClass}">
              ${statusMeta.label}
            </span>
          </td>
          <td class="px-4 py-3.5 align-middle whitespace-nowrap">
            ${
              cleanSuffix
                ? `<span class="inline-block font-mono font-bold tabular-nums text-xs text-[#1877F2] bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">${escapeHtml(cleanSuffix)}</span>`
                : `<span class="text-xs font-medium text-[#64748B]">—</span>`
            }
          </td>
          <td class="px-4 py-3.5 align-middle text-right whitespace-nowrap">
            <button type="button" onclick="event.stopPropagation(); openClientDrawer('${tid}')"
                    class="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0F172A] group-hover:bg-[#1877F2] text-white text-xs font-semibold active:scale-[0.97] transition-all">
              Управлять →
            </button>
          </td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="crm-surface rounded-2xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="crm-table min-w-[880px] w-full text-left border-collapse">
          <thead>
            <tr>
              <th class="px-4 py-3">Клиент</th>
              <th class="px-4 py-3">Баланс</th>
              <th class="px-4 py-3">Подписка и Тариф</th>
              <th class="px-4 py-3">Статус кабинета</th>
              <th class="px-4 py-3">Рекламный узел</th>
              <th class="px-4 py-3 text-right">Действие</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPayments() {
  const container = document.getElementById('payments-list');
  if (!container) return;

  if (allPayments.length === 0) {
    container.innerHTML = '<div class="crm-surface rounded-2xl p-10 text-center text-sm font-medium text-[#475569]">Заявок на пополнение нет</div>';
    return;
  }

  const rowsHtml = allPayments
    .map((p) => {
      const client = allClients.find((c) => String(c.telegram_id) === String(p.telegram_id));
      const clientName = client ? escapeHtml(client.first_name || 'Клиент') : 'Клиент';
      const cleanUser = client ? normalizeUsername(client.username) : '';
      const status = String(p.status || 'Ожидает');
      const statusLower = status.toLowerCase();
      const isConfirmed = statusLower.includes('подтвержд');
      const isRejected = statusLower.includes('отклон');
      const badgeClass = isConfirmed
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : isRejected
        ? 'bg-red-50 text-red-700 border border-red-200'
        : 'bg-amber-50 text-amber-800 border border-amber-200';

      const { subAmt, tokensToAdd } = parsePaymentParts(p);
      const breakdown =
        subAmt > 0
          ? `Подписка: ${subAmt.toLocaleString('ru-RU')} ₸ • Начисление: ${tokensToAdd.toLocaleString('ru-RU')} ток. ($${tokensToAdd.toLocaleString('ru-RU')})`
          : p.breakdown
          ? escapeHtml(p.breakdown)
          : `Начисление: ${tokensToAdd.toLocaleString('ru-RU')} ток. ($${tokensToAdd.toLocaleString('ru-RU')})`;
      const dateStr = formatPaymentDate(p.created_at || p.date);

      const actionsHtml =
        !isConfirmed && !isRejected && p.id !== undefined
          ? `<div class="flex items-center justify-end gap-1.5">
               <button type="button" id="pay-confirm-btn-${p.id}" onclick="confirmPayment('${p.id}')"
                       class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap active:scale-[0.97] transition">
                 ✅ Подтвердить и начислить
               </button>
               <button type="button" id="pay-reject-btn-${p.id}" onclick="rejectPayment('${p.id}')"
                       class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-60 text-red-700 text-xs font-semibold whitespace-nowrap active:scale-[0.97] transition">
                 ❌ Отклонить
               </button>
             </div>`
          : `<span class="text-xs font-medium text-[#64748B]">Обработано</span>`;

      return `
        <tr class="hover:bg-slate-50/70 transition-colors">
          <td class="px-4 py-3.5 align-middle">
            <div class="font-bold text-sm text-[#0F172A]">${clientName}</div>
            <div class="text-xs font-medium text-[#475569] mt-0.5 tabular-nums">
              ${cleanUser ? `<a href="https://t.me/${encodeURIComponent(cleanUser)}" target="_blank" rel="noopener noreferrer" class="text-[#1877F2] hover:underline font-semibold">@${escapeHtml(cleanUser)}</a> • ` : ''}ID: ${escapeHtml(String(p.telegram_id || '—'))}
            </div>
          </td>
          <td class="px-4 py-3.5 align-middle">
            <div class="text-sm font-bold tabular-nums text-[#0F172A]">${Number(p.amount || 0).toLocaleString('ru-RU')} ₸</div>
            <div class="text-xs font-medium text-[#475569] mt-0.5 max-w-xs">${breakdown}</div>
          </td>
          <td class="px-4 py-3.5 align-middle whitespace-nowrap text-xs font-medium tabular-nums text-[#334155]">
            ${escapeHtml(dateStr || '—')}
          </td>
          <td class="px-4 py-3.5 align-middle whitespace-nowrap">
            <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${badgeClass}">${escapeHtml(status)}</span>
          </td>
          <td class="px-4 py-3.5 align-middle text-right whitespace-nowrap">
            ${actionsHtml}
          </td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="crm-surface rounded-2xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="crm-table min-w-[880px] w-full text-left border-collapse">
          <thead>
            <tr>
              <th class="px-4 py-3">Клиент</th>
              <th class="px-4 py-3">Сумма и состав</th>
              <th class="px-4 py-3">Дата</th>
              <th class="px-4 py-3">Статус</th>
              <th class="px-4 py-3 text-right">Действия</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderCampaigns() {
  const container = document.getElementById('campaigns-list');
  if (!container) return;

  if (allCampaigns.length === 0) {
    container.innerHTML = '<div class="crm-surface rounded-2xl p-10 text-center text-sm font-medium text-[#475569]">Заявок РК нет</div>';
    return;
  }

  const rowsHtml = allCampaigns
    .map((c) => {
      const statusText = String(c.status || 'На модерации');
      const badgeClass =
        statusText.includes('Запущен') || statusText.includes('Активна')
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : statusText.includes('Приостановлен')
          ? 'bg-amber-50 text-amber-800 border border-amber-200'
          : statusText.includes('Отклон')
          ? 'bg-red-50 text-red-700 border border-red-200'
          : 'bg-slate-100 text-[#334155] border border-slate-200';
      const cid = escapeHtml(String(c.id ?? ''));
      const tid = escapeHtml(String(c.telegram_id ?? ''));

      return `
        <tr class="hover:bg-slate-50/70 transition-colors">
          <td class="px-4 py-3.5 align-top">
            <div class="font-bold text-sm text-[#0F172A]">${escapeHtml(c.first_name || 'Клиент')}</div>
            <div class="text-xs font-medium text-[#475569] mt-0.5 tabular-nums">
              ${c.username ? `<span class="text-[#1877F2] font-semibold">${escapeHtml(c.username)}</span> • ` : ''}ID: ${tid}
            </div>
            <div class="mt-1.5 inline-block text-[11px] font-mono font-bold text-[#0F172A] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
              AdCode: ${escapeHtml(c.adcode || '—')}
            </div>
          </td>
          <td class="px-4 py-3.5 align-top text-xs text-[#334155] space-y-1 max-w-xs">
            <div class="truncate">
              <span class="font-semibold text-[#0F172A]">Ссылка:</span>
              <a href="${escapeHtml(c.link || '#')}" target="_blank" rel="noopener noreferrer" class="text-[#1877F2] font-medium hover:underline">
                ${escapeHtml(c.link || '—')}
              </a>
            </div>
            <div><span class="font-semibold text-[#0F172A]">ГЕО:</span> ${escapeHtml(c.city || '—')}</div>
            <div><span class="font-semibold text-[#0F172A]">Аудитория:</span> ${escapeHtml(c.gender || 'Все')}, ${escapeHtml(c.age || '—')}</div>
          </td>
          <td class="px-4 py-3.5 align-top whitespace-nowrap">
            <div class="text-xs font-bold tabular-nums text-[#0F172A]">${escapeHtml(String(c.budget || '—'))}</div>
          </td>
          <td class="px-4 py-3.5 align-top whitespace-nowrap">
            <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${badgeClass}">
              ${escapeHtml(statusText)}
            </span>
          </td>
          <td class="px-4 py-3.5 align-top text-right">
            <div class="flex flex-wrap justify-end gap-1.5 min-w-[230px]">
              <button type="button" onclick="updateCampaignStatus('${cid}', '${tid}', 'Запущено')"
                      class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] active:scale-[0.97] transition">
                ▶ Запущено
              </button>
              <button type="button" onclick="updateCampaignStatus('${cid}', '${tid}', 'Приостановлено')"
                      class="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold text-[11px] active:scale-[0.97] transition">
                ⏸ Пауза
              </button>
              <button type="button" onclick="updateCampaignStatus('${cid}', '${tid}', 'На модерации')"
                      class="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-[#0F172A] font-semibold text-[11px] active:scale-[0.97] transition">
                ⏳ На модерации
              </button>
              <button type="button" onclick="updateCampaignStatus('${cid}', '${tid}', 'Отклонена')"
                      class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold text-[11px] active:scale-[0.97] transition">
                ❌ Отклонить
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="crm-surface rounded-2xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="crm-table min-w-[960px] w-full text-left border-collapse">
          <thead>
            <tr>
              <th class="px-4 py-3">Клиент и AdCode</th>
              <th class="px-4 py-3">Параметры РК</th>
              <th class="px-4 py-3">Бюджет</th>
              <th class="px-4 py-3">Статус</th>
              <th class="px-4 py-3 text-right">Управление</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function populateClientDrawer(client) {
  if (!client) return;
  const tid = String(client.telegram_id);
  const cleanSuffix = extractAdsSuffix(client.ad_account_suffix || client.ads_id || '');
  const statusMeta = resolveClientStatusMeta(client);
  const subActive = Boolean(client.subscription_active);
  const tariff = client.tariff || 'Start';
  const bal = getClientBalance(client);
  const tokenPriceKzt = getTokenPriceKzt();
  const cleanUser = normalizeUsername(client.username);

  document.getElementById('drawer-client-name').innerText = client.first_name || 'Клиент';

  const statusPill = document.getElementById('drawer-client-status-pill');
  statusPill.innerText = statusMeta.label;
  statusPill.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${statusMeta.badgeClass}`;

  document.getElementById('drawer-client-username').innerText = cleanUser ? `@${cleanUser}` : 'без @username';
  document.getElementById('drawer-client-tid').innerText = `ID: ${tid}`;

  const legalAt = client.legal_accepted_at || client.accepted_terms_at || '';
  const legalAccepted = Boolean(client.legal_accepted || client.accepted_terms || legalAt);
  const legalEl = document.getElementById('drawer-client-legal');
  if (legalEl) {
    legalEl.innerText = legalAccepted
      ? legalAt
        ? `Принята (${formatPaymentDate(legalAt)})`
        : 'Подтверждена'
      : 'Не зафиксирована';
    legalEl.className = legalAccepted
      ? 'font-semibold tabular-nums text-emerald-700 text-right'
      : 'font-semibold text-[#64748B] text-right';
  }

  const tgWriteBtn = document.getElementById('drawer-tg-write-btn');
  if (tgWriteBtn) {
    tgWriteBtn.href = getTelegramProfileUrl(client);
  }

  document.getElementById('drawer-current-balance').innerText =
    `${bal.toLocaleString('ru-RU')} ток. ($${bal.toLocaleString('ru-RU')} • ≈ ${(bal * tokenPriceKzt).toLocaleString('ru-RU')} ₸)`;

  const balInput = document.getElementById('drawer-bal-amount');
  if (balInput) balInput.value = '';

  const subSelect = document.getElementById('drawer-sub-select');
  if (subSelect) subSelect.value = subActive ? '1' : '0';

  const tariffSelect = document.getElementById('drawer-tariff-select');
  if (tariffSelect) {
    const hasOpt = Array.from(tariffSelect.options).some((opt) => opt.value === tariff);
    tariffSelect.value = hasOpt ? tariff : 'Start';
  }

  const suffixInput = document.getElementById('drawer-suffix-input');
  if (suffixInput) suffixInput.value = cleanSuffix;

  const statusSelect = document.getElementById('drawer-status-select');
  if (statusSelect) statusSelect.value = statusMeta.key;
}

async function syncClientToScript(payload) {
  try {
    const res = await postAppsScript(payload);
    if (!res || res.status !== 'ok') {
      const msg = (res && res.message) || 'Backend error';
      console.warn('Apps Script sync notice:', payload.action, msg);
      return {
        ok: false,
        unknownAction: String(msg).toLowerCase().includes('unknown action'),
        message: msg
      };
    }
    return { ok: true, data: res };
  } catch (err) {
    console.warn('Apps Script sync warning:', err);
    return { ok: false, unknownAction: false, message: err.message || 'Network error' };
  }
}

async function refreshAllData() {
  const refreshBtn = document.getElementById('refresh-btn');
  if (refreshBtn) {
    refreshBtn.disabled = true;
    refreshBtn.classList.add('opacity-60');
  }
  try {
    const data = await fetchAllCrmRecords();
    allClients = data.clients;
    allPayments = data.payments;
    allCampaigns = data.campaigns;
    updateKpis();
    renderClients();
    renderPayments();
    renderCampaigns();
    if (activeDrawerTelegramId) {
      const activeClient = allClients.find((c) => String(c.telegram_id) === String(activeDrawerTelegramId));
      if (activeClient) populateClientDrawer(activeClient);
    }
    refreshLucideIcons();
  } finally {
    if (refreshBtn) {
      refreshBtn.disabled = false;
      refreshBtn.classList.remove('opacity-60');
    }
  }
}

async function checkAuthAndBoot() {
  const session = await getSession();
  if (session && session.user) {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('crm-app').classList.remove('hidden');
    document.getElementById('admin-email-badge').innerText = session.user.email;
    await refreshAllData();
  } else {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('crm-app').classList.add('hidden');
  }
  refreshLucideIcons();
}

function registerControlGlobals() {
  window.refreshAllData = refreshAllData;
  window.renderClients = renderClients;

  window.handleLogout = async function () {
    await signOutAdmin();
    await checkAuthAndBoot();
  };

  window.switchTab = function (tab) {
    ['clients', 'payments', 'campaigns'].forEach((t) => {
      document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
      const btn = document.getElementById('tab-btn-' + t);
      const badge = document.getElementById('badge-' + t);
      if (t === tab) {
        btn.className =
          'py-2.5 px-3 rounded-xl text-xs font-bold bg-[#0F172A] text-white shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all';
        if (badge) {
          badge.className = 'px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-white/20 text-white';
        }
      } else {
        btn.className =
          'py-2.5 px-3 rounded-xl text-xs font-semibold text-[#334155] hover:bg-slate-100 flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all';
        if (badge) {
          badge.className = 'px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-slate-200 text-[#0F172A]';
        }
      }
    });
  };

  window.openClientDrawer = function (tid) {
    const client = allClients.find((c) => String(c.telegram_id) === String(tid));
    if (!client) return;
    activeDrawerTelegramId = String(client.telegram_id);
    populateClientDrawer(client);
    const backdrop = document.getElementById('client-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('hidden');
    refreshLucideIcons();
  };

  window.closeClientDrawer = function () {
    activeDrawerTelegramId = null;
    const backdrop = document.getElementById('client-drawer-backdrop');
    if (backdrop) backdrop.classList.add('hidden');
  };

  window.setDrawerBalancePreset = function (val) {
    const input = document.getElementById('drawer-bal-amount');
    if (input) input.value = String(val);
  };

  window.applyDrawerBalanceAdjustment = async function () {
    if (!activeDrawerTelegramId) return;
    const tid = activeDrawerTelegramId;
    const inputEl = document.getElementById('drawer-bal-amount');
    const applyBtn = document.getElementById('drawer-bal-apply-btn');
    const delta = Number(inputEl ? inputEl.value : 0);

    if (!Number.isFinite(delta) || delta === 0) {
      showToast('Введите сумму начисления или списания (не 0)');
      return;
    }

    const client = allClients.find((c) => String(c.telegram_id) === tid);
    if (!client) return;

    const currentBal = getClientBalance(client);
    const nextBal = Math.max(0, currentBal + delta);
    const actualDelta = nextBal - currentBal;

    if (applyBtn) {
      applyBtn.disabled = true;
      applyBtn.innerText = 'Применение...';
    }

    try {
      const { error } = await updateClientFields(tid, { balance: nextBal, balance_tokens: nextBal });
      if (error) {
        showToast('Ошибка: ' + error.message);
        return;
      }

      const txLabel =
        actualDelta >= 0
          ? `Ручное начисление CRM (+${Math.abs(actualDelta).toLocaleString('ru-RU')} ток.)`
          : `Ручное списание CRM (−${Math.abs(actualDelta).toLocaleString('ru-RU')} ток.)`;

      const { error: txErr } = await insertPaymentTransaction({
        telegram_id: tid,
        amount: actualDelta,
        type: actualDelta >= 0 ? 'credit' : 'debit',
        breakdown: txLabel,
        status: 'Подтверждён'
      });
      if (txErr) {
        console.warn('Payments log warning:', txErr.message || txErr);
      }

      const syncRes = await syncClientToScript({
        action: 'update_client_balance',
        telegram_id: tid,
        balance: nextBal,
        balance_tokens: nextBal,
        delta: actualDelta
      });

      showToast(
        syncRes.unknownAction
          ? `Баланс обновлён в Supabase: ${nextBal.toLocaleString('ru-RU')} ток. ✓`
          : `Баланс обновлён и зафиксирован: ${nextBal.toLocaleString('ru-RU')} ток. ✓`
      );
      await refreshAllData();
    } finally {
      if (applyBtn) {
        applyBtn.disabled = false;
        applyBtn.innerText = 'Начислить / Списать баланс';
      }
    }
  };

  window.saveDrawerClientSettings = async function () {
    if (!activeDrawerTelegramId) return;
    const tid = activeDrawerTelegramId;
    const suffixEl = document.getElementById('drawer-suffix-input');
    const statusEl = document.getElementById('drawer-status-select');
    const subEl = document.getElementById('drawer-sub-select');
    const tariffEl = document.getElementById('drawer-tariff-select');
    const saveBtn = document.getElementById('drawer-save-btn');

    const cleanSuffix = extractAdsSuffix(suffixEl ? suffixEl.value : '');
    if (suffixEl) suffixEl.value = cleanSuffix;
    const accountStatus = statusEl ? statusEl.value : cleanSuffix ? 'active' : 'unverified';
    const extraFields = {
      subscription_active: subEl ? subEl.value === '1' : false,
      tariff: tariffEl ? tariffEl.value : 'Start'
    };

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML =
        '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Сохранение...</span>';
      refreshLucideIcons();
    }

    try {
      const { error } = await updateClientAccountStatus(tid, accountStatus, cleanSuffix, extraFields);
      if (error) {
        showToast('Ошибка: ' + error.message);
        return;
      }

      await syncClientToScript({
        action: 'update_client_status',
        telegram_id: tid,
        account_status: accountStatus,
        status: accountStatus,
        ad_account_suffix: cleanSuffix,
        ...extraFields
      });

      showToast('Настройки клиента сохранены ✓');
      await refreshAllData();
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<span>Сохранить настройки клиента</span>';
      }
    }
  };

  window.confirmPayment = async function (paymentId) {
    const key = String(paymentId);
    if (pendingPaymentIds.has(key)) return;

    const payment = allPayments.find((p) => String(p.id) === key);
    if (!payment) return;
    if (String(payment.status || '').toLowerCase().includes('подтвержд')) return;

    const confirmBtn = document.getElementById(`pay-confirm-btn-${paymentId}`);
    const rejectBtn = document.getElementById(`pay-reject-btn-${paymentId}`);
    pendingPaymentIds.add(key);
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.innerText = 'Начисление...';
    }
    if (rejectBtn) rejectBtn.disabled = true;

    try {
      const tid = payment.telegram_id;
      const { subAmt, tokensToAdd, tariff } = parsePaymentParts(payment);

      let client = allClients.find((c) => String(c.telegram_id) === String(tid));
      if (!client && tid) {
        client = await fetchClientByTelegramId(tid).catch(() => null);
      }
      if (!client) {
        showToast('Клиент не найден в Supabase (clients)');
        return;
      }

      const nextBal = getClientBalance(client) + tokensToAdd;
      const updates = { balance: nextBal, balance_tokens: nextBal };
      if (subAmt > 0 || payment.tariff) {
        updates.subscription_active = true;
        if (tariff) updates.tariff = tariff;
      }

      const { error: clientErr } = await updateClientFields(tid, updates);
      if (clientErr) {
        showToast('Ошибка обновления клиента: ' + clientErr.message);
        return;
      }

      const { error: payErr } = await updatePaymentStatus(paymentId, 'Подтверждён');
      if (payErr) {
        showToast('Баланс обновлён, но ошибка статуса платежа: ' + payErr.message);
        await refreshAllData();
        return;
      }

      const syncRes = await syncClientToScript({
        action: 'confirm_payment',
        telegram_id: tid,
        payment_id: paymentId,
        amount: Number(payment.amount || 0),
        subscription_amount: subAmt,
        tokens_added: tokensToAdd,
        ...updates
      });

      showToast(
        syncRes.unknownAction
          ? 'Оплата подтверждена и баланс начислен в Supabase ✓'
          : 'Оплата подтверждена, баланс начислен и уведомление отправлено ✓'
      );
      await refreshAllData();
    } catch (err) {
      console.error('Confirm payment error:', err);
      showToast('Ошибка при подтверждении оплаты');
    } finally {
      pendingPaymentIds.delete(key);
      if (confirmBtn) confirmBtn.disabled = false;
      if (rejectBtn) rejectBtn.disabled = false;
    }
  };

  window.rejectPayment = async function (paymentId) {
    const key = String(paymentId);
    if (pendingPaymentIds.has(key)) return;
    const payment = allPayments.find((p) => String(p.id) === key);

    const confirmBtn = document.getElementById(`pay-confirm-btn-${paymentId}`);
    const rejectBtn = document.getElementById(`pay-reject-btn-${paymentId}`);
    pendingPaymentIds.add(key);
    if (confirmBtn) confirmBtn.disabled = true;
    if (rejectBtn) rejectBtn.disabled = true;

    try {
      const { error } = await updatePaymentStatus(paymentId, 'Отклонён');
      if (error) {
        showToast('Ошибка: ' + error.message);
        return;
      }

      if (payment) {
        await syncClientToScript({
          action: 'reject_payment',
          telegram_id: payment.telegram_id,
          payment_id: paymentId,
          amount: Number(payment.amount || 0)
        });
      }

      showToast('Заявка на оплату отклонена');
      await refreshAllData();
    } finally {
      pendingPaymentIds.delete(key);
      if (confirmBtn) confirmBtn.disabled = false;
      if (rejectBtn) rejectBtn.disabled = false;
    }
  };

  window.updateCampaignStatus = async function (campaignId, telegramId, newStatus) {
    try {
      const { error } = await updateCampaignById(campaignId, telegramId, newStatus);
      if (error) {
        showToast('Ошибка обновления: ' + error.message);
        return;
      }

      const campaign = allCampaigns.find((c) => String(c.id) === String(campaignId));
      const syncRes = await syncClientToScript({
        action: 'update_campaign_status',
        campaign_id: campaignId,
        telegram_id: telegramId,
        status: newStatus,
        adcode: (campaign && campaign.adcode) || '',
        link: (campaign && campaign.link) || ''
      });

      showToast(
        syncRes.unknownAction
          ? `Статус в Supabase: "${newStatus}" ✓ (уведомление в TG требует экшен в Code.gs)`
          : `Статус "${newStatus}" сохранён, уведомление отправлено ✓`
      );
      await refreshAllData();
    } catch (err) {
      console.error('Status update error:', err);
      showToast('Ошибка при обновлении статуса');
    }
  };
}

async function bootControlPage() {
  try {
    await loadComponents();
    registerControlGlobals();
    refreshLucideIcons();

    const loginForm = document.getElementById('admin-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        const { error } = await signInWithEmail(email, password);
        if (error) {
          document.getElementById('login-error').innerText = error.message;
          document.getElementById('login-error').classList.remove('hidden');
          return;
        }
        await checkAuthAndBoot();
      });
    }

    await checkAuthAndBoot();
  } catch (err) {
    console.error('Control init error:', err);
  }
}

document.addEventListener('DOMContentLoaded', bootControlPage);
