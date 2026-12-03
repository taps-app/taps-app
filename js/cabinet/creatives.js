import { getTelegramUser, openExternalLink, triggerHaptic } from '../core/telegram.js';
import { TELEGRAM_SUPPORT_URL } from '../core/config.js';
import { cabinetState } from './state.js';

/**
 * Registers creative order handler on `window`.
 */
export function initCreatives() {
  window.sendCreativeOrder = function () {
    triggerHaptic('medium');
    const noteEl = document.getElementById('creo-order-note');
    const note = noteEl ? noteEl.value.trim() : '';
    const user = getTelegramUser();
    const lang = cabinetState.currentLang;

    const msg =
      lang === 'kz'
        ? encodeURIComponent(
            `Сәлеметсіз бе! TAPS by The Ali Agency-де креатив жасатуға тапсырыс бергім келеді.\n` +
              `• Тапсырма: ${note || 'Видео/статика бойынша кеңес қажет'}\n` +
              `• Telegram ID: ${user ? user.id : 'көрсетілмеген'}`
          )
        : encodeURIComponent(
            `Здравствуйте! Хочу заказать разработку креатива в TAPS by The Ali Agency.\n` +
              `• Задача: ${note || 'Нужна консультация по видео/статике'}\n` +
              `• Telegram ID: ${user ? user.id : 'не указан'}`
          );

    openExternalLink(`${TELEGRAM_SUPPORT_URL}?text=${msg}`);
  };
}
