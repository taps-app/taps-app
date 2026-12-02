/**
 * Validation helpers for payments, daily budgets, and B2B billing.
 */
export function validateTopupAmounts(balAmount, total, lang = 'ru') {
  if (balAmount > 0 && balAmount < 35000) {
    alert(
      lang === 'kz'
        ? 'Жарнама балансын ең аз толықтыру сомасы — 35 000 ₸.'
        : 'Минимальная сумма пополнения рекламного баланса составляет 35 000 ₸.'
    );
    return false;
  }
  if (total <= 0) {
    alert(
      lang === 'kz'
        ? 'Жазылым тарифін таңдаңыз немесе 35 000 ₸ бастап баланс сомасын көрсетіңіз.'
        : 'Выберите тариф подписки или укажите сумму пополнения баланса от 35 000 ₸.'
    );
    return false;
  }
  return true;
}

export function validateDailyBudget(budgetVal, lang = 'ru') {
  if (!budgetVal || budgetVal < 5000) {
    alert(
      lang === 'kz'
        ? 'Ең аз күндік лимит — күніне 5 000 токен.'
        : 'Минимальный дневной лимит составляет 5 000 токенов/день.'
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
