import { getTelegramUser, openExternalLink } from '../core/telegram.js';
import { WHATSAPP_SUPPORT_PHONE } from '../core/config.js';
import { validateBillingAmount } from '../utils/validators.js';
import { cabinetState } from './state.js';

/**
 * Initializes the B2B invoice & closing documents (АВР/ЭСФ) form.
 */
export function initBilling() {
  const billingForm = document.getElementById('billing-form');
  if (!billingForm) return;

  billingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const lang = cabinetState.currentLang;
    const amount = Number(document.getElementById('b-amount').value);
    if (!validateBillingAmount(amount, lang)) return;

    const user = getTelegramUser();
    const company = document.getElementById('b-company').value.trim();
    const bin = document.getElementById('b-bin').value.trim();
    const address = document.getElementById('b-address').value.trim();
    const phone = document.getElementById('b-phone').value.trim();
    const tgId = user ? user.id : '—';

    const msg =
      lang === 'kz'
        ? encodeURIComponent(
            `Сәлеметсіз бе! ЖК/ЖШС үшін төлем шотын шығарып, жабу құжаттарын (АВР, ЭСФ) дайындауды сұраймын:\n` +
              `• Компания: ${company}\n` +
              `• БСН/ЖСН: ${bin}\n` +
              `• Заңды мекенжай: ${address}\n` +
              `• Телефон: ${phone}\n` +
              `• Баланс толықтыру: ${amount.toLocaleString('ru-RU')} ₸ (+ жазылым)\n` +
              `• Telegram ID: ${tgId}`
          )
        : encodeURIComponent(
            `Здравствуйте! Прошу выставить счёт на оплату для ИП/ТОО и подготовить закрывающие документы (АВР, ЭСФ):\n` +
              `• Компания: ${company}\n` +
              `• БИН/ИИН: ${bin}\n` +
              `• Юр. адрес: ${address}\n` +
              `• Телефон: ${phone}\n` +
              `• Пополнение баланса: ${amount.toLocaleString('ru-RU')} ₸ (+ подписка)\n` +
              `• Telegram ID: ${tgId}`
          );

    openExternalLink(`https://wa.me/${WHATSAPP_SUPPORT_PHONE}?text=${msg}`);
  });
}
