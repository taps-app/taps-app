import { getInitData, getTelegramUser } from '../core/telegram.js';
import { escapeHtml } from '../utils/formatters.js';
import { postCabinetAction } from '../services/api.js';
import {
  clearUserRegistration,
  formatConsentTimestamp,
  getSavedLegalConsent,
  getSavedTelegramId,
  isUserRegisteredLocally
} from '../services/auth.js';
import { cabinetState } from './state.js';

/**
 * Populates header, drawer, and profile tab with Telegram user data.
 */
export function applyTelegramProfile(user) {
  if (!user) return;
  const firstName = user.first_name || 'Клиент';
  const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || firstName;
  const nick = user.username ? `@${user.username}` : '—';
  const letter = firstName.charAt(0).toUpperCase() || 'T';

  document.getElementById('cab-user-name').innerText = firstName;
  document.getElementById('drawer-user-name').innerText = fullName;
  document.getElementById('drawer-user-nick').innerText = nick;

  document.getElementById('prof-full-name').innerText = fullName;
  document.getElementById('prof-nick-badge').innerText = nick;
  document.getElementById('prof-first-name').innerText = firstName;
  document.getElementById('prof-username').innerText = nick;
  document.getElementById('prof-tg-id').innerText = user.id;
  if (user.language_code) {
    document.getElementById('prof-lang').innerText = user.language_code.toUpperCase();
  }

  if (user.photo_url) {
    const imgTag = `<img src="${user.photo_url}" alt="${escapeHtml(firstName)}" class="w-full h-full object-cover">`;
    document.getElementById('drawer-avatar-wrap').innerHTML = imgTag;
    document.getElementById('prof-avatar-wrap').innerHTML = imgTag;
  } else {
    document.getElementById('drawer-avatar-letter').innerText = letter;
    document.getElementById('prof-avatar-letter').innerText = letter;
  }
}

/**
 * Populates header, drawer, and profile tab with backend/Supabase client fields.
 * Only overwrites fields when concrete values are present in `data`.
 */
export function applyBackendProfile(data) {
  if (!data) return;
  const firstName = data.first_name || data.name || '';
  const company = data.company || '';
  const displayName = firstName || company;
  const rawNick = data.username ? String(data.username).replace(/^@/, '') : '';
  const nick = rawNick ? `@${rawNick}` : '';
  const tgId = data.telegram_id || data.tg_id || '';

  if (displayName) {
    const cabName = document.getElementById('cab-user-name');
    const drawerName = document.getElementById('drawer-user-name');
    const profFullName = document.getElementById('prof-full-name');
    const profFirstName = document.getElementById('prof-first-name');
    if (cabName) cabName.innerText = displayName;
    if (drawerName) drawerName.innerText = displayName;
    if (profFullName) profFullName.innerText = displayName;
    if (profFirstName) profFirstName.innerText = displayName;

    const letter = displayName.charAt(0).toUpperCase() || 'T';
    const drawerLetter = document.getElementById('drawer-avatar-letter');
    const profLetter = document.getElementById('prof-avatar-letter');
    if (drawerLetter) drawerLetter.innerText = letter;
    if (profLetter) profLetter.innerText = letter;
  }

  if (nick) {
    const drawerNick = document.getElementById('drawer-user-nick');
    const profNickBadge = document.getElementById('prof-nick-badge');
    const profUsername = document.getElementById('prof-username');
    if (drawerNick) drawerNick.innerText = nick;
    if (profNickBadge) profNickBadge.innerText = nick;
    if (profUsername) profUsername.innerText = nick;
  }

  if (tgId) {
    const profTgId = document.getElementById('prof-tg-id');
    if (profTgId) profTgId.innerText = String(tgId);
  }
}

/**
 * Updates the legal consent confirmation banner inside the Rules screen.
 */
export function renderLegalConsentStatus(data = {}, userId = null) {
  const el = document.getElementById('cab-legal-consent-text');
  if (!el) return;

  const user = getTelegramUser();
  const uid = userId || (data && (data.telegram_id || data.tg_id)) || (user && user.id) || getSavedTelegramId();
  const savedConsent = getSavedLegalConsent(uid);

  const rawDate =
    (data && (data.legal_accepted_at || data.accepted_terms_at)) ||
    (savedConsent && savedConsent.legal_accepted_at) ||
    '';

  const isAccepted =
    Boolean(rawDate) ||
    Boolean(data && (data.legal_accepted || data.accepted_terms)) ||
    Boolean(savedConsent && savedConsent.legal_accepted) ||
    isUserRegisteredLocally(uid);

  const formattedDate = rawDate ? formatConsentTimestamp(rawDate) : '';
  const isKz = cabinetState.currentLang === 'kz';

  if (formattedDate) {
    el.innerText = isKz
      ? `Сіз Оферта мен платформаның барлық ережелерінің шарттарын қабылдадыңыз: ${formattedDate}`
      : `Вы приняли условия Оферты и всех правил платформы: ${formattedDate}`;
  } else if (isAccepted) {
    el.innerText = isKz
      ? 'Сіз Оферта мен платформаның барлық ережелерінің шарттарын қабылдадыңыз: Акцепт белсенді'
      : 'Вы приняли условия Оферты и всех правил платформы: Акцепт активен';
  } else {
    el.innerText = isKz
      ? 'Оферта мен платформа ережелерімен танысу міндетті'
      : 'Ознакомьтесь с условиями Оферты и правил платформы';
  }
}

/**
 * Registers account deletion confirmation on `window`.
 */
export function initProfileActions() {
  window.confirmDeleteAccount = async function () {
    const btn = document.getElementById('confirm-delete-btn');
    btn.disabled = true;
    btn.innerText = cabinetState.currentLang === 'kz' ? 'Өшірілуде...' : 'Удаление...';

    const user = getTelegramUser();
    const uid = user ? user.id : 'guest';
    const initData = getInitData();

    try {
      if (initData) {
        await postCabinetAction({ action: 'delete_account', initData });
      }
    } catch (e) {
      // Ignore network errors during account wipe
    }

    clearUserRegistration(uid, () => {
      window.location.href = 'index.html';
    });
  };
}
