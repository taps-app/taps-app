import { loadComponents } from '../core/component-loader.js';
import { escapeHtml, extractAdsSuffix } from '../utils/formatters.js';
import { showToast } from '../utils/toast.js';
import { postAppsScript } from '../services/api.js';
import {
  fetchAllCrmRecords,
  getSession,
  signInWithEmail,
  signOutAdmin,
  updateClientAccountStatus,
  updateClientAdSuffix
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
  document.getElementById('kpi-pending-pay').innerText = allPayments.filter((p) => (p.status || '').includes('ожидает')).length;
  document.getElementById('kpi-pending-rk').innerText = allCampaigns.filter((c) => (c.status || '').includes('модерац')).length;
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
      return `
      <div class="bg-white rounded-3xl p-4 border border-slate-200/70 space-y-3">
        <div class="flex justify-between items-start gap-2">
          <div class="min-w-0">
            <div class="font-semibold text-sm truncate">${escapeHtml(c.first_name || 'Клиент')}</div>
            <div class="text-xs text-[#1877F2] truncate">${escapeHtml(c.username || '—')} (ID: ${c.telegram_id})</div>
          </div>
          <div class="flex flex-col items-end gap-1 shrink-0">
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              c.subscription_active ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-700'
            }">
              ${c.subscription_active ? 'Подписка активна' : 'Без подписки'}
            </span>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusMeta.badgeClass}">
              ${statusMeta.label}
            </span>
          </div>
        </div>

        <div class="p-2.5 rounded-xl bg-[#F2F4F7] text-xs flex justify-between items-center">
          <span>Баланс: <strong>${Number(c.balance || 0).toLocaleString('ru-RU')} ток.</strong></span>
          <span class="font-mono text-[#1877F2]">${cleanSuffix ? 'ADS ID: ' + escapeHtml(cleanSuffix) : 'ADS ID: —'}</span>
        </div>

        <!-- Назначение безопасного суффикса рекламного аккаунта (последние 6 цифр) -->
        <div class="space-y-2 pt-1 border-t border-slate-100 text-xs">
          <label class="block font-medium text-[#6B7280]">Рекламный узел (6 цифр ADS ID):</label>
          <div class="flex gap-2">
            <input type="text" id="suffix-${c.telegram_id}" maxlength="6" value="${escapeHtml(cleanSuffix)}" placeholder="275765"
                   class="w-full px-3 py-1.5 rounded-xl bg-[#F2F4F7] border border-transparent font-mono outline-none focus:bg-white focus:border-[#1877F2]">
            <button type="button" onclick="saveAdSuffix('${c.telegram_id}')" class="px-3 py-1.5 rounded-xl bg-[#1877F2] text-white font-medium shrink-0">Сохранить</button>
          </div>
          <div class="flex items-center justify-between gap-2 pt-1">
            <select id="status-select-${c.telegram_id}" onchange="updateClientStatus('${c.telegram_id}', this.value)"
                    class="flex-1 px-2.5 py-1.5 rounded-xl bg-[#F2F4F7] text-xs font-medium text-[#0A0A0B] outline-none">
              <option value="unverified" ${statusMeta.key === 'unverified' ? 'selected' : ''}>На проверке</option>
              <option value="active" ${statusMeta.key === 'active' ? 'selected' : ''}>Активен</option>
              <option value="rejected" ${statusMeta.key === 'rejected' ? 'selected' : ''}>Отклонён</option>
            </select>
            <button type="button" onclick="rejectClientAccount('${c.telegram_id}')"
                    class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-medium shrink-0 transition">
              Отклонить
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
  if (allPayments.length === 0) {
    container.innerHTML = '<div class="bg-white rounded-3xl p-8 text-center text-xs text-[#6B7280]">Заявок нет</div>';
    return;
  }
  container.innerHTML = allPayments
    .map(
      (p) => `
      <div class="bg-white rounded-3xl p-4 border border-slate-200/70 flex justify-between items-center text-xs">
        <div>
          <div class="font-semibold">ID: ${p.telegram_id} — ${Number(p.amount || 0).toLocaleString('ru-RU')} ₸</div>
          <div class="text-[#6B7280]">${p.status || 'Ожидает'}</div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderCampaigns() {
  const container = document.getElementById('campaigns-list');
  if (allCampaigns.length === 0) {
    container.innerHTML = '<div class="bg-white rounded-3xl p-8 text-center text-xs text-[#6B7280]">РК нет</div>';
  }
}

async function syncClientStatusToScript(telegramId, accountStatus, adSuffix) {
  try {
    await postAppsScript({
      action: 'update_client_status',
      telegram_id: telegramId,
      account_status: accountStatus,
      status: accountStatus,
      ad_account_suffix: adSuffix
    });
  } catch (err) {
    console.warn('Apps Script status sync warning:', err);
  }
}

async function refreshAllData() {
  const data = await fetchAllCrmRecords();
  allClients = data.clients;
  allPayments = data.payments;
  allCampaigns = data.campaigns;
  updateKpis();
  renderClients();
  renderPayments();
  renderCampaigns();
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

  window.saveAdSuffix = async function (tid) {
    const inputEl = document.getElementById(`suffix-${tid}`);
    const val = extractAdsSuffix(inputEl ? inputEl.value : '');
    if (inputEl) inputEl.value = val;

    const status = val ? 'active' : 'unverified';
    const { error } = await updateClientAdSuffix(tid, val);
    if (error) {
      showToast('Ошибка: ' + error.message);
      return;
    }

    await syncClientStatusToScript(tid, status, val);
    showToast(val ? 'Рекламный узел привязан ✓' : 'Рекламный узел отвязан');
    await refreshAllData();
  };

  window.updateClientStatus = async function (tid, newStatus) {
    const inputEl = document.getElementById(`suffix-${tid}`);
    const currentSuffix = extractAdsSuffix(inputEl ? inputEl.value : '');
    const nextSuffix = newStatus === 'rejected' ? '' : currentSuffix;

    const { error } = await updateClientAccountStatus(tid, newStatus, nextSuffix);
    if (error) {
      showToast('Ошибка: ' + error.message);
      return;
    }

    await syncClientStatusToScript(tid, newStatus, nextSuffix);
    const toastMsg =
      newStatus === 'rejected'
        ? 'Кабинет отклонён'
        : newStatus === 'active'
        ? 'Кабинет активирован ✓'
        : 'Статус: На проверке';
    showToast(toastMsg);
    await refreshAllData();
  };

  window.rejectClientAccount = function (tid) {
    return window.updateClientStatus(tid, 'rejected');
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
