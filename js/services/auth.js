import { cloudStorageGet, cloudStorageRemove, cloudStorageSet } from '../core/telegram.js';

/**
 * Local and Telegram CloudStorage registration state helpers.
 */
export function isUserRegisteredLocally(userId) {
  if (userId && localStorage.getItem('taps_reg_' + userId) === '1') return true;
  if (localStorage.getItem('taps_reg_guest') === '1') return true;
  return false;
}

export function markUserRegistered(userId) {
  if (userId) {
    localStorage.setItem('taps_reg_' + userId, '1');
    localStorage.setItem('taps_last_uid', String(userId));
  } else {
    localStorage.setItem('taps_reg_guest', '1');
  }
  cloudStorageSet('taps_registered', '1');
}

export function getSavedTelegramId() {
  return localStorage.getItem('taps_last_uid') || null;
}

export function getSavedProfile(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem('taps_profile_' + userId);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function saveProfileCache(userId, profile) {
  if (!userId || !profile) return;
  try {
    localStorage.setItem('taps_profile_' + userId, JSON.stringify(profile));
  } catch (e) {
    // Ignore storage quota errors
  }
}

export function formatConsentTimestamp(rawValue) {
  if (!rawValue) return '';
  const date = new Date(rawValue);
  if (Number.isNaN(date.getTime())) return String(rawValue);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

export function saveLegalConsent(userId, acceptedAtIso) {
  const payload = {
    legal_accepted: true,
    legal_accepted_at: acceptedAtIso || new Date().toISOString()
  };
  try {
    const serialized = JSON.stringify(payload);
    localStorage.setItem('taps_legal_consent', serialized);
    if (userId) {
      localStorage.setItem('taps_legal_consent_' + userId, serialized);
    } else {
      localStorage.setItem('taps_legal_consent_guest', serialized);
    }
  } catch (e) {
    // Ignore storage quota errors
  }
  return payload;
}

export function getSavedLegalConsent(userId) {
  const keys = [];
  if (userId) keys.push('taps_legal_consent_' + userId);
  keys.push('taps_legal_consent_guest', 'taps_legal_consent');

  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.legal_accepted) return parsed;
      }
    } catch (e) {
      // Ignore malformed storage entries
    }
  }
  return null;
}

export function clearUserRegistration(userId, callback) {
  const uid = userId || 'guest';
  localStorage.removeItem('taps_reg_' + uid);
  localStorage.removeItem('taps_profile_' + uid);
  localStorage.removeItem('taps_launches_' + uid);
  localStorage.removeItem('taps_topups_' + uid);
  localStorage.removeItem('taps_legal_consent_' + uid);
  cloudStorageRemove('taps_registered', callback);
}

export function checkCloudRegistered(onRegistered) {
  cloudStorageGet('taps_registered', (err, val) => {
    if (!err && val === '1') {
      onRegistered();
    }
  });
}
