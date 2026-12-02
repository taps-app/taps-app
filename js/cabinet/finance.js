import { escapeHtml } from '../utils/formatters.js';

/**
 * Renders topup payment history rows inside the finance section.
 */
export function renderTopupHistory(list) {
  const section = document.getElementById('fin-history-section');
  const container = document.getElementById('hist-list-topup');
  if (!section || !container) return;

  if (!Array.isArray(list) || list.length === 0) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');
  container.innerHTML = list
    .map(
      (item) => `
      <div class="py-3 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-medium text-[#0A0A0B] truncate">${escapeHtml(item.breakdown || 'Kaspi Pay')}</div>
          <div class="text-[11px] text-[#6B7280]">${escapeHtml(item.date || '')}${item.status ? ' • ' + escapeHtml(item.status) : ''}</div>
        </div>
        <span class="font-semibold text-[#1877F2] shrink-0">${Number(item.amount || 0).toLocaleString('ru-RU')} ₸</span>
      </div>
    `
    )
    .join('');
}
