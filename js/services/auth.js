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
  } else {
    localStorage.setItem('taps_reg_guest', '1');
  }
  cloudStorageSet('taps_registered', '1');
}

export function clearUserRegistration(userId, callback) {
  const uid = userId || 'guest';
  localStorage.removeItem('taps_reg_' + uid);
  localStorage.removeItem('taps_profile_' + uid);
  localStorage.removeItem('taps_launches_' + uid);
  localStorage.removeItem('taps_topups_' + uid);
  cloudStorageRemove('taps_registered', callback);
}

export function checkCloudRegistered(onRegistered) {
  cloudStorageGet('taps_registered', (err, val) => {
    if (!err && val === '1') {
      onRegistered();
    }
  });
}
