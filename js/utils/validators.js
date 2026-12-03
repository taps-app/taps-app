import { MIN_DAILY_TOKEN_BUDGET, MIN_TOKEN_TOPUP } from '../core/config.js';

/**
 * Validation helpers for payments, daily budgets, and B2B billing.
 */
export function validateTopupAmounts(tokenCount, totalKzt, lang = 'ru') {
  if (tokenCount > 0 && tokenCount < MIN_TOKEN_TOPUP) {
    alert(
      lang === 'kz'
        ? `Жарнама балансын ең аз толықтыру — ${MIN_TOKEN_TOPUP} токеннен ($${MIN_TOKEN_TOPUP}) басталады.`
        : `Минимальное пополнение рекламного баланса — от ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP}).`
    );
    return false;
  }
  if (totalKzt <= 0) {
    alert(
      lang === 'kz'
        ? `Жазылым тарифін таңдаңыз немесе ${MIN_TOKEN_TOPUP} токеннен бастап баланс санын көрсетіңіз.`
        : `Выберите тариф подписки или укажите пополнение от ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP}).`
    );
    return false;
  }
  return true;
}

export function validateDailyBudget(budgetVal, lang = 'ru') {
  if (!budgetVal || budgetVal < MIN_DAILY_TOKEN_BUDGET) {
    alert(
      lang === 'kz'
        ? `Ең аз күндік лимит — күніне ${MIN_DAILY_TOKEN_BUDGET} токен ($${MIN_DAILY_TOKEN_BUDGET}).`
        : `Минимальный дневной лимит составляет от ${MIN_DAILY_TOKEN_BUDGET} токенов/день ($${MIN_DAILY_TOKEN_BUDGET}).`
    );
    return false;
  }
  return true;
}

export function validateBillingAmount(amount, lang = 'ru') {
  if (!amount || amount < 200000) {
    alert(
      lang === 'kz'
        ? 'ЖК және ЖШС үшін шот пен жабу құжаттарын (АВР, ЭСФ) рәсімдеу тек жарнама балансын 200 000 ₸ бастап толықтырғанда қолжетімді.'
        : 'Выставление счёта и закрывающих документов (АВР, ЭСФ) для ИП и ТОО доступно только при пополнении рекламного баланса от 200 000 ₸.'
    );
    return false;
  }
  return true;
}
