/**
 * Shared reactive state container for the personal cabinet.
 */
export const cabinetState = {
  currentLang: localStorage.getItem('taps_lang') || 'ru',
  currentView: 'dashboard',
  destMode: 'wa',
  generatedWaUrl: '',
  selectedGeo: new Set(['Весь Казахстан']),
  currentSlide: 0,
  isSubActiveState: false,
  accountData: null,
  liveCampaigns: [],
  liveTopups: [],
  liveBillingHistory: []
};
