import { SCRIPT_URL, CABINET_SCRIPT_URL } from '../core/config.js';

function withCacheBuster(url) {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}_t=${Date.now()}`;
}

/**
 * Sends a POST request to the Google Apps Script backend bypassing HTTP caches.
 * @param {object} payload
 * @param {string} [endpoint=SCRIPT_URL]
 * @returns {Promise<any>}
 */
export async function postAppsScript(payload, endpoint = SCRIPT_URL) {
  const res = await fetch(withCacheBuster(endpoint), {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify(payload)
  });
  return res.json();
}

export function postCabinetAction(payload) {
  return postAppsScript(payload, CABINET_SCRIPT_URL);
}
