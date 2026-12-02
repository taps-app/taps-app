import { getInitData, getTelegramUser } from '../core/telegram.js';
import { escapeHtml } from '../utils/formatters.js';
import { postCabinetAction } from '../services/api.js';
import { clearUserRegistration } from '../services/auth.js';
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
