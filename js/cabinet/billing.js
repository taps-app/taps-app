import { getTelegramUser, openExternalLink, triggerHaptic } from '../core/telegram.js';
import { getTokenPriceKzt, WHATSAPP_SUPPORT_PHONE } from '../core/config.js';
import { escapeHtml } from '../utils/formatters.js';
import { validateBillingAmount } from '../utils/validators.js';
import { getSavedTelegramId } from '../services/auth.js';
import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';

/**
 * Renders B2B billing/invoice requests or clean empty state, and pre-fills saved requisites.
 */
export function renderBillingSection(data = {}) {
  if (data.company) {
    const compEl = document.getElementById('b-company');
    if (compEl && !compEl.value) compEl.value = data.company;
  }
  if (data.bin) {
    const binEl = document.getElementById('b-bin');
    if (binEl && !binEl.value) binEl.value = data.bin;
  }
  if (data.legal_address) {
    const addrEl = document.getElementById('b-address');
    if (addrEl && !addrEl.value) addrEl.value = data.legal_address;
  }
  if (data.phone) {
    const phoneEl = document.getElementById('b-phone');
    if (phoneEl && !phoneEl.value) phoneEl.value = data.phone;
  }

  const list = Array.isArray(data.invoices)
    ? data.invoices
    : Array.isArray(data.billing_history)
    ? data.billing_history
    : cabinetState.liveBillingHistory;

  renderBillingHistory(list);
}

export function renderBillingHistory(list) {
  const container = document.getElementById('billing-history-list');
  if (!container) return;

  const dict = I18N_CAB[cabinetState.currentLang];
  if (!Array.isArray(list) || list.length === 0) {
    container.innerHTML = `<div class="py-4 text-center text-xs text-[#64748B]">${dict.bill_hist_empty}</div>`;
    return;
  }

  container.innerHTML = list
    .map(
      (inv) => `
      <div class="py-3 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-semibold text-[#0F172A] truncate">${escapeHtml(inv.company || 'Счёт ИП / ТОО')}</div>
          <div class="text-[11px] text-[#64748B]">${escapeHtml(inv.date || inv.created_at || '')}${inv.status ? ' • ' + escapeHtml(inv.status) : ''}</div>
        </div>
        <span class="font-bold tabular-nums text-[#1877F2] shrink-0">${Number(inv.amount || 0).toLocaleString('ru-RU')} ₸</span>
      </div>
    `
    )
    .join('');
}

/**
 * Updates live TAPS token ($1) preview for B2B billing input.
 */
export function updateBillingTokenPreview() {
  const amtEl = document.getElementById('b-amount');
  const previewEl = document.getElementById('b-tokens-preview');
  if (!previewEl) return;
  const amount = Math.max(0, Number(amtEl && amtEl.value ? amtEl.value : 200000));
  const tokenPriceKzt = getTokenPriceKzt();
  const estTokens = Math.floor(amount / tokenPriceKzt);
  const isKz = cabinetState.currentLang === 'kz';
  previewEl.innerText = isKz
    ? `≈ ${estTokens.toLocaleString('ru-RU')} TAPS токен ($${estTokens.toLocaleString('ru-RU')} бюджет • ${tokenPriceKzt} ₸/токен)`
    : `≈ ${estTokens.toLocaleString('ru-RU')} токенов TAPS ($${estTokens.toLocaleString('ru-RU')} бюджета • ${tokenPriceKzt} ₸/токен)`;
}

/**
 * Initializes the B2B invoice & closing documents (АВР/ЭСФ) form.
 */
export function initBilling() {
  const billingForm = document.getElementById('billing-form');
  if (!billingForm) return;

  const amountEl = document.getElementById('b-amount');
  if (amountEl) {
    amountEl.addEventListener('input', updateBillingTokenPreview);
  }
  updateBillingTokenPreview();

  billingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const lang = cabinetState.currentLang;
    const amount = Number(document.getElementById('b-amount').value);
    if (!validateBillingAmount(amount, lang)) return;
    triggerHaptic('medium');

    const estTokens = Math.floor(amount / getTokenPriceKzt());
    const user = getTelegramUser();
    const company = document.getElementById('b-company').value.trim();
    const bin = document.getElementById('b-bin').value.trim();
    const address = document.getElementById('b-address').value.trim();
    const phone = document.getElementById('b-phone').value.trim();
    const tgId = (user && user.id) || getSavedTelegramId() || '—';

    const msg =
      lang === 'kz'
        ? encodeURIComponent(
            `Сәлеметсіз бе! ЖК/ЖШС үшін төлем шотын шығарып, жабу құжаттарын (АВР, ЭСФ) дайындауды сұраймын:\n` +
              `• Компания: ${company}\n` +
              `• БСН/ЖСН: ${bin}\n` +
              `• Заңды мекенжай: ${address}\n` +
              `• Телефон: ${phone}\n` +
              `• Баланс толықтыру: ${amount.toLocaleString('ru-RU')} ₸ (≈ ${estTokens} TAPS токен / $${estTokens} бюджет)\n` +
              `• Telegram ID: ${tgId}`
          )
        : encodeURIComponent(
            `Здравствуйте! Прошу выставить счёт на оплату для ИП/ТОО и подготовить закрывающие документы (АВР, ЭСФ):\n` +
              `• Компания: ${company}\n` +
              `• БИН/ИИН: ${bin}\n` +
              `• Юр. адрес: ${address}\n` +
              `• Телефон: ${phone}\n` +
              `• Пополнение баланса: ${amount.toLocaleString('ru-RU')} ₸ (≈ ${estTokens} токенов TAPS / $${estTokens} бюджета)\n` +
              `• Telegram ID: ${tgId}`
          );

    openExternalLink(`https://wa.me/${WHATSAPP_SUPPORT_PHONE}?text=${msg}`);
  });
}
