import { getTokenPriceKzt, PAYMENT_URL, TELEGRAM_SUPPORT_URL, WHATSAPP_SUPPORT_PHONE } from '../core/config.js';
import { getInitData, getTelegramUser, openExternalLink, triggerHaptic } from '../core/telegram.js';
import { validateTopupAmounts } from '../utils/validators.js';
import { postCabinetAction } from '../services/api.js';
import { getSavedTelegramId } from '../services/auth.js';
import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';

export function getTopupTotals() {
  const subSelect = document.getElementById('topup-sub-select');
  const subCost = Math.max(0, Number(subSelect.value) || 0);
  const tariff = subCost >= 69000 ? 'Scale' : subCost >= 39000 ? 'Optimal' : subCost >= 15000 ? 'Start' : '';
  const isKz = cabinetState.currentLang === 'kz';
  const defaultLabel =
    subCost >= 69000
      ? isKz
        ? 'Scale пакеті (69 000 ₸/ай)'
        : 'Пакет Scale (69 000 ₸/мес)'
      : subCost >= 39000
      ? isKz
        ? 'Optimal пакеті (39 000 ₸/ай)'
        : 'Пакет Optimal (39 000 ₸/мес)'
      : subCost >= 15000
      ? isKz
        ? 'Базалық // START (15 000 ₸/ай)'
        : 'Базовый // START (15 000 ₸/мес)'
      : isKz
      ? 'Жазылымсыз'
      : 'Без подписки';
  const selectedOpt = subSelect.options[subSelect.selectedIndex];
  const subLabel =
    (isKz ? selectedOpt.getAttribute('data-label-kz') : selectedOpt.getAttribute('data-label')) || defaultLabel;
  const tokenCount = Math.max(0, Math.floor(Number(document.getElementById('topup-amount-input').value) || 0));
  const tokenPriceKzt = getTokenPriceKzt();
  const tokensKzt = tokenCount * tokenPriceKzt;
  const totalKzt = subCost + tokensKzt;
  return { subCost, subLabel, tariff, tokenCount, tokenPriceKzt, tokensKzt, totalKzt, total: totalKzt };
}

export function updateTopupNoticeLanguage(lang) {
  const manualNotice = document.getElementById('topup-manual-notice');
  if (!manualNotice) return;
  const { total } = getTopupTotals();
  manualNotice.innerHTML =
    lang === 'kz'
      ? `Kaspi Pay сілтемесіне өтіп, қорытынды соманы (<span id="calc-manual-hint" class="font-semibold">${total.toLocaleString('ru-RU')} ₸</span>) қолмен енгізіңіз. Төлегеннен кейін чекті міндетті түрде WhatsApp немесе Telegram-ға жіберіңіз.`
      : `Перейдите по ссылке Kaspi Pay и введите итоговую сумму <span id="calc-manual-hint" class="font-semibold">${total.toLocaleString('ru-RU')} ₸</span> вручную. После оплаты обязательно отправьте чек нам на WhatsApp либо в Telegram.`;
}

/**
 * Registers all cabinet modal open/close and calculation actions on `window`.
 */
export function initModals() {
  window.openCabDoc = function (key) {
    const doc = I18N_CAB[cabinetState.currentLang].docs[key];
    if (!doc) return;
    triggerHaptic('light');
    document.getElementById('cab-doc-title').innerText = doc.title;
    document.getElementById('cab-doc-body').innerHTML = doc.body;
    document.getElementById('cab-doc-modal').classList.remove('hidden');
  };

  window.closeCabDoc = function () {
    document.getElementById('cab-doc-modal').classList.add('hidden');
  };

  window.toggleAdcodeGuide = function (open) {
    if (open) triggerHaptic('light');
    document.getElementById('adcode-modal').classList.toggle('hidden', !open);
  };

  window.openDeleteAccountModal = function () {
    triggerHaptic('light');
    document.getElementById('delete-account-modal').classList.remove('hidden');
  };

  window.closeDeleteAccountModal = function () {
    document.getElementById('delete-account-modal').classList.add('hidden');
  };

  window.openTopupModal = function (subPreset, balPreset) {
    triggerHaptic('light');
    if (typeof subPreset === 'number') document.getElementById('topup-sub-select').value = String(subPreset);
    if (typeof balPreset === 'number') document.getElementById('topup-amount-input').value = balPreset;
    window.updateTopupCalc();
    document.getElementById('topup-feedback').classList.add('hidden');
    document.getElementById('topup-modal').classList.remove('hidden');
  };

  window.closeTopupModal = function () {
    document.getElementById('topup-modal').classList.add('hidden');
  };

  window.setTopupPreset = function (val) {
    triggerHaptic('light');
    document.getElementById('topup-amount-input').value = val;
    window.updateTopupCalc();
  };

  window.updateTopupCalc = function () {
    const { subCost, tokenCount, tokenPriceKzt, tokensKzt, totalKzt } = getTopupTotals();
    const lang = cabinetState.currentLang;
    document.getElementById('calc-sub-display').innerText = `${subCost.toLocaleString('ru-RU')} ₸`;
    document.getElementById('calc-bal-display').innerText =
      lang === 'kz'
        ? `${tokenCount.toLocaleString('ru-RU')} TAPS токен (= $${tokenCount.toLocaleString('ru-RU')} жарнама бюджеті)`
        : `${tokenCount.toLocaleString('ru-RU')} токенов TAPS (= $${tokenCount.toLocaleString('ru-RU')} рекламного бюджета)`;
    const balKztEl = document.getElementById('calc-bal-kzt-display');
    if (balKztEl) balKztEl.innerText = `${tokensKzt.toLocaleString('ru-RU')} ₸ (${tokenCount} × ${tokenPriceKzt} ₸)`;
    document.getElementById('calc-total-display').innerText = `${totalKzt.toLocaleString('ru-RU')} ₸`;
    const hintEl = document.getElementById('calc-manual-hint');
    if (hintEl) hintEl.innerText = `${totalKzt.toLocaleString('ru-RU')} ₸`;
  };

  window.copyTopupTotal = function () {
    const { totalKzt } = getTopupTotals();
    triggerHaptic('light');
    const btn = document.getElementById('copy-total-btn');
    if (navigator.clipboard) navigator.clipboard.writeText(String(totalKzt)).catch(() => {});
    btn.innerText = cabinetState.currentLang === 'kz' ? 'Дайын ✓' : 'Готово ✓';
    setTimeout(() => {
      btn.innerText = I18N_CAB[cabinetState.currentLang].btn_copy;
    }, 1500);
  };

  window.openKaspiPay = function (e) {
    const { tokenCount, totalKzt } = getTopupTotals();
    if (!validateTopupAmounts(tokenCount, totalKzt, cabinetState.currentLang)) {
      e.preventDefault();
      return;
    }
    triggerHaptic('medium');
    e.preventDefault();
    openExternalLink(PAYMENT_URL);
  };

  window.sendReceipt = function (channel) {
    const lang = cabinetState.currentLang;
    const { subCost, subLabel, tariff, tokenCount, tokenPriceKzt, tokensKzt, totalKzt } = getTopupTotals();
    if (!validateTopupAmounts(tokenCount, totalKzt, lang)) return;
    triggerHaptic('medium');

    const breakdown =
      subCost > 0
        ? `${subLabel} (${subCost.toLocaleString('ru-RU')} ₸) + ${tokenCount} токенов TAPS ($${tokenCount} бюджета • ${tokensKzt.toLocaleString('ru-RU')} ₸)`
        : `Пополнение: ${tokenCount} токенов TAPS ($${tokenCount} бюджета • ${tokensKzt.toLocaleString('ru-RU')} ₸)`;

    const user = getTelegramUser();
    const uid = (user && user.id) || getSavedTelegramId() || 'не указан';
    const userName = user ? user.first_name || 'Клиент' : 'Клиент';
    const initData = getInitData();

    if (initData) {
      postCabinetAction({
        action: 'topup_request',
        initData,
        telegram_id: uid,
        amount: totalKzt,
        subscription_amount: subCost,
        balance_amount: tokenCount,
        tokens: tokenCount,
        token_price_kzt: tokenPriceKzt,
        tariff,
        breakdown
      }).catch(() => {});
    }

    const textMsg =
      lang === 'kz'
        ? encodeURIComponent(
            `Сәлеметсіз бе! Kaspi Pay арқылы төлем жасадым (TAPS by The Ali Agency), растау үшін чекті жіберемін:\n` +
              `• Клиент: ${userName} (ID: ${uid})\n` +
              `• Құрамы: ${breakdown}\n` +
              `• Балансқа токендер: ${tokenCount} ток. ($${tokenCount} бюджет)\n` +
              `• Барлығы төленді: ${totalKzt.toLocaleString('ru-RU')} ₸`
          )
        : encodeURIComponent(
            `Здравствуйте! Оплатил(а) через Kaspi Pay (TAPS by The Ali Agency), прикрепляю чек для подтверждения:\n` +
              `• Клиент: ${userName} (ID: ${uid})\n` +
              `• Состав: ${breakdown}\n` +
              `• На баланс: ${tokenCount} токенов TAPS ($${tokenCount} бюджета)\n` +
              `• Итого оплачено: ${totalKzt.toLocaleString('ru-RU')} ₸`
          );

    const targetUrl =
      channel === 'wa'
        ? `https://wa.me/${WHATSAPP_SUPPORT_PHONE}?text=${textMsg}`
        : `${TELEGRAM_SUPPORT_URL}?text=${textMsg}`;

    const fb = document.getElementById('topup-feedback');
    fb.classList.remove('hidden');
    fb.innerText =
      lang === 'kz'
        ? 'Өтінім тіркелді! Ашылған чатқа Kaspi чегінің файлын немесе скриншотын тіркеңіз.'
        : 'Заявка зафиксирована! Прикрепите файл или скриншот чека Kaspi в открывшемся чате.';

    openExternalLink(targetUrl);
  };
}
