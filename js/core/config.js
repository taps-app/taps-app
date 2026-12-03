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
export const META_VAT_RATE = 0.16; // Внутренний коэффициент рекламного шлюза и инфраструктуры (16%)
export const USD_BUFFER_KZT = 50; // Буфер и базовая маржа с каждого доллара (₸)
export const INFLOW_RESERVE_RATE = 0.13; // 8% Kaspi Red + 1% Kaspi Pay + 4% налог ИП

/**
 * Dynamically calculates selling price of 1 TAPS token ($1 ad spend) in KZT
 * rounded up to the nearest 5 KZT. Returns 725 KZT at USD_RATE = 500.
 * @param {number} [usdRate=USD_RATE]
 * @returns {number}
 */
export function getTokenPriceKzt(usdRate = USD_RATE) {
  return Math.ceil(((usdRate * (1 + META_VAT_RATE)) + USD_BUFFER_KZT) / (1 - INFLOW_RESERVE_RATE) / 5) * 5;
}

export const TOKEN_PRICE_KZT = getTokenPriceKzt();
export const MIN_TOKEN_TOPUP = 70; // Минимальное пополнение 70 токенов = 7 дней по $10/день (прибыль от 7 000 ₸)
export const MIN_DAILY_TOKEN_BUDGET = 10; // Минимальный дневной лимит РК (10 токенов/день = $10/день)
export const BATTERY_MAX_TOKENS = 200; // 100% шкалы контроля бюджета (200 токенов = $200)
