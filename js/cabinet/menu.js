import { triggerHaptic } from '../core/telegram.js';
import { cabinetState } from './state.js';

const CABINET_VIEWS = [
  'dashboard',
  'profile',
  'launch',
  'campaigns',
  'calculator',
  'creatives',
  'finance',
  'billing',
  'rules',
  'faq'
];

const VIEW_ALIASES = {
  tariffs: 'calculator'
};

/**
 * Registers side-drawer toggle and section switching on `window`.
 */
export function initMenu() {
  window.toggleDrawer = function (open) {
    const drawer = document.getElementById('side-drawer');
    const overlay = document.getElementById('side-drawer-overlay');
    if (!drawer || !overlay) return;
    triggerHaptic('light');
    if (open) {
      overlay.classList.remove('hidden');
      drawer.classList.remove('-translate-x-full');
    } else {
      drawer.classList.add('-translate-x-full');
      overlay.classList.add('hidden');
    }
  };

  window.selectMenu = function (view) {
    const targetView = VIEW_ALIASES[view] || view;
    cabinetState.currentView = targetView;
    triggerHaptic('light');
    CABINET_VIEWS.forEach((v) => {
      const viewEl = document.getElementById('view-' + v);
      const btnEl = document.getElementById('menu-btn-' + v);
      if (v === targetView) {
        if (viewEl) viewEl.classList.remove('hidden');
        if (btnEl) {
          btnEl.className =
            'w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#1877F2] bg-[#1877F2]/10 text-left active:scale-[0.97] transition-all duration-150 ease-out';
        }
      } else {
        if (viewEl) viewEl.classList.add('hidden');
        if (btnEl) {
          btnEl.className =
            'w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-medium text-[#0F172A]/80 hover:bg-[#F8FAFC] text-left active:scale-[0.97] transition-all duration-150 ease-out';
        }
      }
    });

    if (window.history && window.history.replaceState) {
      try {
        window.history.replaceState(null, '', '#' + targetView);
      } catch (e) {}
    }

    window.toggleDrawer(false);
    window.scrollTo(0, 0);
  };
}
