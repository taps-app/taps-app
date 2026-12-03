/**
 * Global configuration, API endpoints, and external links for TAPS.
 */
export const SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyyBDAtQtTFYHq8--wn983RN-QxLh3pleoqgMe9FoX8cDPA6NE4VIky5JHgqN-Jqwlk/exec';

export const CABINET_SCRIPT_URL = SCRIPT_URL;

export const PAYMENT_URL = 'https://pay.kaspi.kz/pay/sblxzk95';

export const SUPABASE_URL = 'https://xqtcccswcbgfvqvxwydj.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_Z7SsXxDohFs2Vf5D0uOMCg_ZKiA2oXz';

export const TELEGRAM_SUPPORT_URL = 'https://t.me/gymconnect_kz';
export const WHATSAPP_SUPPORT_PHONE = '77783908519';

// Модель токенизации: 1 токен TAPS = $1 чистого рекламного бюджета в Meta Ads
export const USD_RATE = 500; // Базовый курс USD (₸)
export const USD_BUFFER_KZT = 50; // Защитный буфер от колебаний курса USD (₸)
export const TOKEN_PRICE_KZT = 665; // Итоговая цена 1 токена в ₸ (включает шлюз Meta, налоги, эквайринг и валютный буфер)
export const MIN_TOKEN_TOPUP = 10; // Минимальное пополнение баланса (10 токенов = $10)
export const MIN_DAILY_TOKEN_BUDGET = 10; // Минимальный дневной лимит РК (10 токенов/день = $10/день)
export const BATTERY_MAX_TOKENS = 200; // 100% шкалы контроля бюджета (200 токенов = $200)
