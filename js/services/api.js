import { SCRIPT_URL, CABINET_SCRIPT_URL } from '../core/config.js';

/**
 * Sends a POST request to the Google Apps Script backend.
 * @param {object} payload
 * @param {string} [endpoint=SCRIPT_URL]
 * @returns {Promise<any>}
 */
export async function postAppsScript(payload, endpoint = SCRIPT_URL) {
  const res = await fetch(endpoint, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return res.json();
}

export function postCabinetAction(payload) {
  return postAppsScript(payload, CABINET_SCRIPT_URL);
}
