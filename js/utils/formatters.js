/**
 * Shared formatting helpers for HTML escaping, numbers, and phone inputs.
 */
export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[m]);
}

export function formatKzt(value) {
  return `${Number(value || 0).toLocaleString('ru-RU')} ₸`;
}

export function formatTokens(value, lang = 'ru') {
  const unit = lang === 'kz' ? 'токен' : 'токенов';
  return `${Number(value || 0).toLocaleString('ru-RU')} ${unit}`;
}

/**
 * Extracts the clean 6-digit ADS ID suffix without mask dots or leading 6-digit prefixes.
 * @param {string|number} rawValue
 * @returns {string}
 */
export function extractAdsSuffix(rawValue) {
  const raw = String(rawValue ?? '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/•+/g, '').replace(/^act_/i, '').trim();
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length > 6) {
    return digits.slice(-6);
  }
  return digits || cleaned;
}

/**
 * Formats a 10-digit Kazakhstan phone number into `777 123-45-67`.
 * @param {string} rawValue
 * @returns {{ digits: string, formatted: string }}
 */
export function formatKzPhone(rawValue) {
  let digits = String(rawValue || '').replace(/\D/g, '');
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);

  let formatted = '';
  if (digits.length > 0) formatted += digits.slice(0, 3);
  if (digits.length > 3) formatted += ' ' + digits.slice(3, 6);
  if (digits.length > 6) formatted += '-' + digits.slice(6, 8);
  if (digits.length > 8) formatted += '-' + digits.slice(8, 10);

  return { digits, formatted };
}
