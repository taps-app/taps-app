import { loadComponents } from '../core/component-loader.js';
import { escapeHtml, extractAdsSuffix } from '../utils/formatters.js';
import { showToast } from '../utils/toast.js';
import { postAppsScript } from '../services/api.js';
import {
  fetchAllCrmRecords,
  getSession,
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

function resolveClientStatusMeta(client) {
  const rawStatus = String(client.account_status || '').trim().toLowerCase();
  const hasSuffix = Boolean(extractAdsSuffix(client.ad_account_suffix || client.ads_id));

  if (rawStatus === 'rejected' || rawStatus === 'declined' || rawStatus.includes('отклон')) {
    return { key: 'rejected', label: 'Отклонён', badgeClass: 'bg-red-50 text-red-600' };
  }
  if (rawStatus === 'active' || (hasSuffix && rawStatus !== 'unverified' && rawStatus !== 'pending')) {
    return { key: 'active', label: 'Активен', badgeClass: 'bg-emerald-50 text-emerald-600' };
  }
  return { key: 'unverified', label: 'На проверке', badgeClass: 'bg-slate-100 text-slate-700' };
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
  const q = document.getElementById('client-search').value.trim().toLowerCase();
  const container = document.getElementById('clients-list');
  const filtered = allClients.filter(
    (c) =>
      !q ||
      (c.first_name || '').toLowerCase().includes(q) ||
      (c.username || '').toLowerCase().includes(q) ||
      String(c.telegram_id).includes(q)
  );

  if (filtered.length === 0) {
    container.innerHTML =
      '<div class="col-span-full bg-white rounded-3xl p-8 text-center text-xs text-[#6B7280]">Клиенты не найдены</div>';
    return;
  }

  container.innerHTML = filtered
    .map((c) => {
      const cleanSuffix = extractAdsSuffix(c.ad_account_suffix || c.ads_id || '');
      const statusMeta = resolveClientStatusMeta(c);
      const subActive = Boolean(c.subscription_active);
      const tariff = c.tariff || 'Start';
      const bal = Number(c.balance || 0);

      return `
      <div class="bg-white rounded-3xl p-4 border border-slate-200/70 space-y-3">
        <div class="flex justify-between items-start gap-2">
          <div class="min-w-0">
            <div class="font-semibold text-sm truncate">${escapeHtml(c.first_name || 'Клиент')}</div>
            <div class="text-xs text-[#1877F2] truncate">${escapeHtml(c.username || '—')} (ID: ${c.telegram_id})</div>
          </div>
          <div class="flex flex-col items-end gap-1 shrink-0">
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              subActive ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-700'
            }">
              ${subActive ? 'Подписка активна' : 'Без подписки'}
            </span>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusMeta.badgeClass}">
              ${statusMeta.label}
            </span>
          </div>
        </div>

        <!-- Баланс и быстрое управление токенами -->
        <div class="p-2.5 rounded-xl bg-[#F2F4F7] text-xs space-y-2">
          <div class="flex justify-between items-center">
            <span>Баланс: <strong>${bal.toLocaleString('ru-RU')} ток.</strong></span>
            <span class="font-mono text-[#1877F2]">${cleanSuffix ? 'ADS ID: ' + escapeHtml(cleanSuffix) : 'ADS ID: —'}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <input type="number" id="bal-delta-${c.telegram_id}" min="1000" step="1000" placeholder="Сумма ток."
                   class="w-full px-2.5 py-1.5 rounded-lg bg-white text-xs text-[#0A0A0B] outline-none border border-slate-200/70 focus:border-[#1877F2]">
            <button type="button" onclick="adjustClientBalance('${c.telegram_id}', 'add')"
                    class="px-2.5 py-1.5 rounded-lg bg-[#1877F2] hover:opacity-95 text-white font-medium shrink-0">+</button>
            <button type="button" onclick="adjustClientBalance('${c.telegram_id}', 'sub')"
                    class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0A0A0B] font-medium shrink-0">−</button>
          </div>
        </div>

        <!-- Управление подпиской и тарифом -->
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label class="block text-[10px] font-medium text-[#6B7280] mb-1">Подписка</label>
            <select id="sub-select-${c.telegram_id}" onchange="saveClientCard('${c.telegram_id}')"
                    class="w-full px-2.5 py-1.5 rounded-xl bg-[#F2F4F7] text-xs font-medium text-[#0A0A0B] outline-none">
              <option value="1" ${subActive ? 'selected' : ''}>Активна</option>
              <option value="0" ${!subActive ? 'selected' : ''}>Не активна</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-medium text-[#6B7280] mb-1">Тариф</label>
            <select id="tariff-select-${c.telegram_id}" onchange="saveClientCard('${c.telegram_id}')"
                    class="w-full px-2.5 py-1.5 rounded-xl bg-[#F2F4F7] text-xs font-medium text-[#0A0A0B] outline-none">
              <option value="Start" ${tariff === 'Start' ? 'selected' : ''}>Start</option>
              <option value="Optimal" ${tariff === 'Optimal' ? 'selected' : ''}>Optimal</option>
              <option value="Scale" ${tariff === 'Scale' ? 'selected' : ''}>Scale</option>
            </select>
          </div>
        </div>

        <!-- Единое управление ADS ID и статусом аккаунта -->
        <div class="space-y-2 pt-1 border-t border-slate-100 text-xs">
          <label class="block font-medium text-[#6B7280]">Рекламный узел (6 цифр ADS ID) и статус:</label>
          <div class="flex gap-2">
            <input type="text" id="suffix-${c.telegram_id}" maxlength="6" value="${escapeHtml(cleanSuffix)}" placeholder="275765"
                   class="w-full px-3 py-1.5 rounded-xl bg-[#F2F4F7] border border-transparent font-mono outline-none focus:bg-white focus:border-[#1877F2]">
          </div>
          <div class="flex items-center gap-2 pt-0.5">
            <select id="status-select-${c.telegram_id}" onchange="saveClientCard('${c.telegram_id}')"
                    class="flex-1 px-2.5 py-1.5 rounded-xl bg-[#F2F4F7] text-xs font-medium text-[#0A0A0B] outline-none">
              <option value="unverified" ${statusMeta.key === 'unverified' ? 'selected' : ''}>На проверке</option>
              <option value="active" ${statusMeta.key === 'active' ? 'selected' : ''}>Активен</option>
              <option value="rejected" ${statusMeta.key === 'rejected' ? 'selected' : ''}>Отклонён</option>
            </select>
            <button type="button" id="save-btn-${c.telegram_id}" onclick="saveClientCard('${c.telegram_id}')"
                    class="px-3.5 py-1.5 rounded-xl bg-[#1877F2] hover:opacity-95 disabled:opacity-60 text-white font-medium shrink-0 transition">
              Сохранить
            </button>
          </div>
        </div>
      </div>
    `;
    })
    .join('');
}

function renderPayments() {
  const container = document.getElementById('payments-list');
  if (!container) return;

  if (allPayments.length === 0) {
    container.innerHTML = '<div class="bg-white rounded-3xl p-8 text-center text-xs text-[#6B7280]">Заявок нет</div>';
    return;
  }

  container.innerHTML = allPayments
    .map((p) => {
      const client = allClients.find((c) => String(c.telegram_id) === String(p.telegram_id));
      const clientName = client ? escapeHtml(client.first_name || 'Клиент') : 'Клиент';
      const status = String(p.status || 'Ожидает');
      const statusLower = status.toLowerCase();
      const isConfirmed = statusLower.includes('подтвержд');
      const isRejected = statusLower.includes('отклон');
      const badgeClass = isConfirmed
        ? 'bg-emerald-50 text-emerald-600'
        : isRejected
        ? 'bg-red-50 text-red-600'
        : 'bg-amber-50 text-amber-700';

      const subAmt = Number(p.subscription_amount || 0);
      const balAmt = Number(p.balance_amount || 0);
      const breakdown =
        subAmt > 0 || balAmt > 0
          ? `Подписка: ${subAmt.toLocaleString('ru-RU')} ₸ • Баланс: ${balAmt.toLocaleString('ru-RU')} ток.`
          : 'Пополнение баланса';

      return `
      <div class="bg-white rounded-3xl p-4 border border-slate-200/70 space-y-2.5 text-xs">
        <div class="flex justify-between items-start gap-2">
          <div>
            <div class="font-semibold text-sm">${clientName} <span class="text-xs font-normal text-[#6B7280]">(ID: ${p.telegram_id})</span></div>
            <div class="text-[#1877F2] font-semibold mt-0.5">${Number(p.amount || 0).toLocaleString('ru-RU')} ₸</div>
            <div class="text-[11px] text-[#6B7280] mt-0.5">${breakdown}</div>
          </div>
          <span class="text-[10px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${badgeClass}">${escapeHtml(status)}</span>
        </div>

        ${
          !isConfirmed && !isRejected && p.id !== undefined
            ? `<div class="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button type="button" onclick="confirmPayment('${p.id}')"
                        class="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium transition">
                  Подтвердить и начислить ✓
                </button>
                <button type="button" onclick="rejectPayment('${p.id}')"
                        class="py-2 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-medium transition">
                  Отклонить
                </button>
              </div>`
            : ''
        }
      </div>
    `;
    })
    .join('');
}

function renderCampaigns() {
  const container = document.getElementById('campaigns-list');
  if (!container) return;

  if (allCampaigns.length === 0) {
    container.innerHTML = '<div class="col-span-full bg-white rounded-3xl p-8 text-center text-xs text-[#6B7280]">РК нет</div>';
    return;
  }

  container.innerHTML = allCampaigns
    .map(
      (c) => `
      <div class="bg-white rounded-3xl p-4 border border-slate-200/70 space-y-3 text-xs">
        <div class="flex justify-between items-start gap-2">
          <div>
            <div class="font-semibold text-sm">${escapeHtml(c.first_name || 'Клиент')} <span class="text-[#1877F2] font-normal">${escapeHtml(c.username || '')}</span> (ID: ${c.telegram_id})</div>
            <div class="text-[#6B7280]">Партнерский код: <code class="font-mono text-[#0A0A0B]">${escapeHtml(c.adcode || '—')}</code></div>
          </div>
          <span class="text-[10px] font-semibold px-2.5 py-1 rounded-full ${
            (c.status || '').includes('Запущен') || (c.status || '').includes('Активна')
              ? 'bg-emerald-50 text-emerald-600'
              : (c.status || '').includes('Приостановлен')
              ? 'bg-amber-50 text-amber-700'
              : (c.status || '').includes('Отклон')
              ? 'bg-red-50 text-red-600'
              : 'bg-slate-100 text-slate-700'
          }">
            ${escapeHtml(c.status || 'На модерации')}
          </span>
        </div>

        <div class="p-2.5 rounded-xl bg-[#F2F4F7] space-y-1">
          <div>Ссылка: <a href="${escapeHtml(c.link || '#')}" target="_blank" rel="noopener noreferrer" class="text-[#1877F2] underline truncate inline-block max-w-full">${escapeHtml(c.link || '—')}</a></div>
          <div>ГЕО: ${escapeHtml(c.city || '—')} | Аудитория: Пол: ${escapeHtml(c.gender || 'Все')}, Возраст: ${escapeHtml(c.age || '—')}</div>
          <div>Бюджет / Лимит: <strong>${escapeHtml(String(c.budget || '—'))}</strong></div>
        </div>

        <!-- Управление статусом конкретной кампании по id -->
        <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <button type="button" onclick="updateCampaignStatus('${escapeHtml(c.id ?? '')}', '${c.telegram_id}', 'Запущено')"
                  class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] transition">
            ▶ Запущено
          </button>
          <button type="button" onclick="updateCampaignStatus('${escapeHtml(c.id ?? '')}', '${c.telegram_id}', 'Приостановлено')"
                  class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-medium text-[11px] transition">
            ⏸ Пауза
          </button>
          <button type="button" onclick="updateCampaignStatus('${escapeHtml(c.id ?? '')}', '${c.telegram_id}', 'На модерации')"
                  class="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-[11px] transition">
            ⏳ На модерации
          </button>
          <button type="button" onclick="updateCampaignStatus('${escapeHtml(c.id ?? '')}', '${c.telegram_id}', 'Отклонена')"
                  class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-medium text-[11px] transition">
            ❌ Отклонить
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

async function syncClientToScript(payload) {
  try {
    await postAppsScript(payload);
  } catch (err) {
    console.warn('Apps Script sync warning:', err);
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
      document.getElementById('tab-btn-' + t).className =
        t === tab
          ? 'py-2.5 px-3 rounded-xl text-xs font-semibold bg-[#1877F2] text-white'
          : 'py-2.5 px-3 rounded-xl text-xs font-medium text-[#6B7280]';
    });
  };

  window.saveClientCard = async function (tid) {
    const inputEl = document.getElementById(`suffix-${tid}`);
    const selectEl = document.getElementById(`status-select-${tid}`);
    const subEl = document.getElementById(`sub-select-${tid}`);
    const tariffEl = document.getElementById(`tariff-select-${tid}`);
    const saveBtn = document.getElementById(`save-btn-${tid}`);

    const cleanSuffix = extractAdsSuffix(inputEl ? inputEl.value : '');
    if (inputEl) inputEl.value = cleanSuffix;
    const accountStatus = selectEl ? selectEl.value : cleanSuffix ? 'active' : 'unverified';
    const extraFields = {};
    if (subEl) extraFields.subscription_active = subEl.value === '1';
    if (tariffEl) extraFields.tariff = tariffEl.value;

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerText = 'Сохранение...';
    }
    if (selectEl) selectEl.disabled = true;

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

      if (saveBtn) saveBtn.innerText = 'Сохранено ✓';
      showToast('Сохранено ✓');
      await new Promise((resolve) => setTimeout(resolve, 450));
      await refreshAllData();
    } finally {
      if (saveBtn) saveBtn.disabled = false;
      if (selectEl) selectEl.disabled = false;
    }
  };

  window.adjustClientBalance = async function (tid, mode) {
    const inputEl = document.getElementById(`bal-delta-${tid}`);
    const delta = Number(inputEl ? inputEl.value : 0);
    if (!delta || delta <= 0) {
      showToast('Введите сумму больше 0');
      return;
    }
    const client = allClients.find((c) => String(c.telegram_id) === String(tid));
    if (!client) return;

    const currentBal = Number(client.balance || 0);
    const nextBal = mode === 'add' ? currentBal + delta : Math.max(0, currentBal - delta);

    const { error } = await updateClientFields(tid, { balance: nextBal });
    if (error) {
      showToast('Ошибка: ' + error.message);
      return;
    }

    await syncClientToScript({
      action: 'update_client_balance',
      telegram_id: tid,
      balance: nextBal
    });

    showToast(`Баланс обновлён: ${nextBal.toLocaleString('ru-RU')} ток. ✓`);
    await refreshAllData();
  };

  window.confirmPayment = async function (paymentId) {
    const payment = allPayments.find((p) => String(p.id) === String(paymentId));
    if (!payment) return;

    const tid = payment.telegram_id;
    const subAmt = Number(payment.subscription_amount || 0);
    const tokensToAdd =
      Number(payment.balance_amount) > 0
        ? Number(payment.balance_amount)
        : subAmt === 0
        ? Number(payment.amount || 0)
        : 0;

    const { error: payErr } = await updatePaymentStatus(paymentId, 'Подтверждён');
    if (payErr) {
      showToast('Ошибка: ' + payErr.message);
      return;
    }

    const client = allClients.find((c) => String(c.telegram_id) === String(tid));
    if (client) {
      const nextBal = Number(client.balance || 0) + tokensToAdd;
      const updates = { balance: nextBal };
      if (subAmt > 0) {
        updates.subscription_active = true;
        if (subAmt >= 69000) updates.tariff = 'Scale';
        else if (subAmt >= 39000) updates.tariff = 'Optimal';
        else if (subAmt >= 15000) updates.tariff = 'Start';
      }
      await updateClientFields(tid, updates);
      await syncClientToScript({
        action: 'confirm_payment',
        telegram_id: tid,
        payment_id: paymentId,
        ...updates
      });
    }

    showToast('Оплата подтверждена и баланс начислен ✓');
    await refreshAllData();
  };

  window.rejectPayment = async function (paymentId) {
    const { error } = await updatePaymentStatus(paymentId, 'Отклонён');
    if (error) {
      showToast('Ошибка: ' + error.message);
      return;
    }
    showToast('Заявка на оплату отклонена');
    await refreshAllData();
  };

  window.updateCampaignStatus = async function (campaignId, telegramId, newStatus) {
    try {
      const { error } = await updateCampaignById(campaignId, telegramId, newStatus);
      if (error) {
        showToast('Ошибка обновления: ' + error.message);
        return;
      }

      await syncClientToScript({
        action: 'update_campaign_status',
        campaign_id: campaignId,
        telegram_id: telegramId,
        status: newStatus
      });

      showToast(`Статус изменен на: "${newStatus}" ✓`);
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
