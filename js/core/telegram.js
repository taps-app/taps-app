/**
 * Telegram WebApp SDK wrapper, HapticFeedback, Lucide icons & AutoAnimate helpers.
 */
export const tg = (typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp) || null;

let cachedInitData = '';
let autoAnimateFnPromise = null;

/**
 * Triggers native Telegram haptic feedback when available.
 * @param {'light'|'medium'|'heavy'|'success'|'warning'|'error'|'selection'} [type='light']
 */
export function triggerHaptic(type = 'light') {
  try {
    const hf = window.Telegram?.WebApp?.HapticFeedback || tg?.HapticFeedback;
    if (!hf) return;
    if (type === 'success' || type === 'warning' || type === 'error') {
      hf.notificationOccurred(type);
    } else if (type === 'selection') {
      hf.selectionChanged();
    } else {
      hf.impactOccurred(type);
    }
  } catch (e) {
    // Ignore unsupported haptic calls outside Telegram WebApp
  }
}

if (typeof window !== 'undefined') {
  window.triggerHaptic = triggerHaptic;
}

/**
 * Renders Lucide SVG icons safely when the Lucide script is loaded.
 */
export function refreshLucideIcons() {
  try {
    if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch (e) {
    // Ignore icon hydration errors
  }
}

/**
 * Lazily loads `@formkit/auto-animate` ES module and applies smooth list/accordion transitions.
 * @param {Array<string|Element>} targets
 */
export async function enableAutoAnimate(targets = []) {
  if (typeof document === 'undefined' || !Array.isArray(targets) || targets.length === 0) return;
  try {
    if (!autoAnimateFnPromise) {
      autoAnimateFnPromise = import('https://cdn.jsdelivr.net/npm/@formkit/auto-animate/index.min.js')
        .then((mod) => mod.default || mod.autoAnimate || null)
        .catch(() => null);
    }
    const autoAnimate = await autoAnimateFnPromise;
    if (typeof autoAnimate !== 'function') return;

    targets.forEach((target) => {
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el && !el.dataset.autoAnimated) {
        el.dataset.autoAnimated = '1';
        autoAnimate(el, { duration: 180, easing: 'ease-out' });
      }
    });
  } catch (e) {
    // Ignore CDN unavailability without breaking UI
  }
}

/**
 * Initializes the Telegram WebApp SDK, sets theme colors, and caches initData.
 * @param {string} [headerColor='#F6F8FB']
 * @param {string} [backgroundColor='#F6F8FB']
 * @returns {string}
 */
export function initTelegramWebApp(headerColor = '#F6F8FB', backgroundColor = '#F6F8FB') {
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
