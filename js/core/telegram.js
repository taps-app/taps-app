/**
 * Telegram WebApp SDK wrapper and helpers.
 */
export const tg = (typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp) || null;

let cachedInitData = '';

/**
 * Initializes the Telegram WebApp SDK, sets theme colors, and caches initData.
 * @param {string} [headerColor='#F2F4F7']
 * @param {string} [backgroundColor='#F2F4F7']
 * @returns {string}
 */
export function initTelegramWebApp(headerColor = '#F2F4F7', backgroundColor = '#F2F4F7') {
  if (!tg) return '';
  try {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor) tg.setHeaderColor(headerColor);
    if (tg.setBackgroundColor) tg.setBackgroundColor(backgroundColor);
  } catch (e) {
    // Ignore unsupported methods outside Telegram Mini App
  }
  cachedInitData = tg.initData || '';
  return cachedInitData;
}

export function getInitData() {
  if (cachedInitData) return cachedInitData;
  return (tg && tg.initData) || '';
}

export function getTelegramUser() {
  return (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;
}

export function openExternalLink(url) {
  try {
    if (tg && tg.openLink) {
      tg.openLink(url);
      return;
    }
  } catch (e) {
    // Fallback to window.open
  }
  window.open(url, '_blank');
}

export function cloudStorageGet(key, callback) {
  if (tg && tg.CloudStorage) {
    try {
      tg.CloudStorage.getItem(key, callback);
    } catch (e) {
      // CloudStorage unsupported outside Telegram (version < 6.9)
    }
  }
}

export function cloudStorageSet(key, value) {
  if (tg && tg.CloudStorage) {
    try {
      tg.CloudStorage.setItem(key, value);
    } catch (e) {
      // CloudStorage unsupported outside Telegram
    }
  }
}

export function cloudStorageRemove(key, callback) {
  if (tg && tg.CloudStorage) {
    try {
      tg.CloudStorage.removeItem(key, callback);
      return;
    } catch (e) {
      // Fallback to callback below
    }
  }
  if (typeof callback === 'function') {
    callback();
  }
}
