/**
 * Displays a brief floating toast notification.
 * @param {string} msg
 * @param {number} [duration=2400]
 */
export function showToast(msg, duration = 2400) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.innerText = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), duration);
}
