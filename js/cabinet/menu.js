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

/**
 * Registers side-drawer toggle and section switching on `window`.
 */
export function initMenu() {
  window.toggleDrawer = function (open) {
    const drawer = document.getElementById('side-drawer');
    const overlay = document.getElementById('side-drawer-overlay');
    if (!drawer || !overlay) return;
    if (open) {
      overlay.classList.remove('hidden');
      drawer.classList.remove('-translate-x-full');
    } else {
      drawer.classList.add('-translate-x-full');
      overlay.classList.add('hidden');
    }
  };

  window.selectMenu = function (view) {
    cabinetState.currentView = view;
    CABINET_VIEWS.forEach((v) => {
      const viewEl = document.getElementById('view-' + v);
      const btnEl = document.getElementById('menu-btn-' + v);
      if (v === view) {
        if (viewEl) viewEl.classList.remove('hidden');
        if (btnEl) {
          btnEl.className =
            'w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#1877F2] bg-[#1877F2]/10 text-left transition';
        }
      } else {
        if (viewEl) viewEl.classList.add('hidden');
        if (btnEl) {
          btnEl.className =
            'w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-medium text-[#0A0A0B]/80 hover:bg-[#F2F4F7] text-left transition';
        }
      }
    });

    window.toggleDrawer(false);
    window.scrollTo(0, 0);
  };
}
