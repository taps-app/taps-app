import { getInitData, getTelegramUser, openExternalLink, triggerHaptic } from '../core/telegram.js';
import { formatKzPhone } from '../utils/formatters.js';
import { validateDailyBudget } from '../utils/validators.js';
import { postCabinetAction } from '../services/api.js';
import { getSavedTelegramId } from '../services/auth.js';
import { cabinetState } from './state.js';
import { I18N_CAB } from './i18n.js';
import { renderCampaigns } from './campaigns.js';

const GEO_GROUPS = [
  { title: 'Вся страна / Бүкіл ел', items: ['Весь Казахстан'] },
  {
    title: 'Города / Қалалар',
    items: [
      'г. Алматы', 'г. Астана', 'г. Шымкент', 'г. Караганда', 'г. Актобе',
      'г. Тараз', 'г. Павлодар', 'г. Усть-Каменогорск', 'г. Семей', 'г. Атырау',
      'г. Костанай', 'г. Кызылорда', 'г. Уральск', 'г. Петропавловск', 'г. Актау',
      'г. Темиртау', 'г. Туркестан', 'г. Кокшетау', 'г. Талдыкорган'
    ]
  },
  {
    title: 'Области / Облыстар',
    items: [
      'Алматинская область', 'Акмолинская область', 'Актюбинская область',
      'Атырауская область', 'Абайская область', 'Восточно-Казахстанская область',
      'Жамбылская область', 'Жетысуская область', 'Западно-Казахстанская область',
      'Карагандинская область', 'Костанайская область', 'Кызылординская область',
      'Мангистауская область', 'Павлодарская область', 'Северо-Казахстанская область',
      'Туркестанская область', 'Улытауская область'
    ]
  }
];

export function buildWaLink(digitsOverride) {
  const phoneInput = document.getElementById('wa-phone-input');
  const textInput = document.getElementById('wa-text-input');
  const previewEl = document.getElementById('wa-preview-url');
  const testBtn = document.getElementById('wa-test-btn');
  if (!phoneInput || !previewEl || !testBtn) return;

  const raw =
    typeof digitsOverride === 'string'
      ? digitsOverride
      : phoneInput.value.replace(/\D/g, '');
  const text = textInput ? textInput.value.trim() : '';

  if (!raw || raw.length < 10) {
    cabinetState.generatedWaUrl = '';
    previewEl.innerText = I18N_CAB[cabinetState.currentLang].wa_wait_digits;
    testBtn.href = '#';
    return;
  }

  const fullPhone = '7' + raw;
  cabinetState.generatedWaUrl = text
    ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${fullPhone}`;

  previewEl.innerText = cabinetState.generatedWaUrl;
  testBtn.href = cabinetState.generatedWaUrl;
}

function renderGeoOptions(filterText = '') {
  const container = document.getElementById('geo-options-scroll');
  if (!container) return;
  const q = filterText.trim().toLowerCase();

  container.innerHTML =
    GEO_GROUPS.map((group) => {
      const filtered = group.items.filter((item) => item.toLowerCase().includes(q));
      if (filtered.length === 0) return '';
      return `
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">${group.title}</div>
          <div class="space-y-1">
            ${filtered
              .map(
                (item) => `
              <label class="flex items-center gap-2.5 py-1.5 px-2 rounded-xl hover:bg-[#F8FAFC] cursor-pointer text-xs transition-colors">
                <input type="checkbox" value="${item}" ${cabinetState.selectedGeo.has(item) ? 'checked' : ''}
                       onchange="toggleGeoItem('${item}', this.checked)"
                       class="w-4 h-4 rounded border-slate-300 text-[#1877F2] focus:ring-[#1877F2] shrink-0">
                <span class="text-[#0F172A] font-medium">${item}</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }).join('') || '<div class="text-xs text-[#64748B] text-center py-3">—</div>';
}

function updateGeoSummary() {
  const arr = Array.from(cabinetState.selectedGeo);
  const isKz = cabinetState.currentLang === 'kz';
  const summaryEl = document.getElementById('geo-selected-summary');
  const countEl = document.getElementById('geo-count-label');
  if (summaryEl) {
    if (arr.length === 1 && arr[0] === 'Весь Казахстан' && isKz) {
      summaryEl.innerText = 'Бүкіл Қазақстан';
    } else {
      summaryEl.innerText = arr.length > 0 ? arr.join(', ') : '...';
    }
  }
  if (countEl) {
    countEl.innerText = `${isKz ? 'Таңдалды' : 'Выбрано'}: ${arr.length}`;
  }
}

function initAgeSelectors() {
  const fromEl = document.getElementById('f-age-from');
  const toEl = document.getElementById('f-age-to');
  if (!fromEl || !toEl) return;
  let fromHtml = '';
  let toHtml = '';

  for (let age = 18; age <= 65; age++) {
    fromHtml += `<option value="${age}" ${age === 18 ? 'selected' : ''}>${age}</option>`;
    toHtml += `<option value="${age === 65 ? '65+' : age}" ${age === 65 ? 'selected' : ''}>${age === 65 ? '65+' : age}</option>`;
  }
  fromEl.innerHTML = fromHtml;
  toEl.innerHTML = toHtml;
}

export { updateGeoSummary };

/**
- Initializes campaign launch form controls, geo picker, WA builder, and submission.
 */
export function initLaunch() {
  window.handleWaPhoneMask = function (input) {
    const { digits, formatted } = formatKzPhone(input.value);
    input.value = formatted;
    buildWaLink(digits);
  };

  window.buildWaLink = buildWaLink;

  window.testWaLink = function (e) {
    if (!cabinetState.generatedWaUrl) {
      e.preventDefault();
      alert(
        cabinetState.currentLang === 'kz'
          ? '+7-ден кейін 10 таңбалы дұрыс WhatsApp нөмірін енгізіңіз.'
          : 'Введите корректный 10-значный номер WhatsApp после +7.'
      );
      return;
    }
    e.preventDefault();
    openExternalLink(cabinetState.generatedWaUrl);
  };

  window.setDestMode = function (mode) {
    triggerHaptic('light');
    cabinetState.destMode = mode;
    const btnWa = document.getElementById('dest-btn-wa');
    const btnSite = document.getElementById('dest-btn-site');
    const boxWa = document.getElementById('dest-box-wa');
    const boxSite = document.getElementById('dest-box-site');

    if (mode === 'wa') {
      btnWa.className = 'py-2.5 px-2 rounded-lg text-xs font-semibold bg-white text-[#1877F2] shadow-sm active:scale-[0.97] transition-all duration-150';
      btnSite.className = 'py-2.5 px-2 rounded-lg text-xs font-medium text-[#64748B] hover:text-[#0F172A] active:scale-[0.97] transition-all duration-150';
      boxWa.classList.remove('hidden');
      boxSite.classList.add('hidden');
    } else {
      btnSite.className = 'py-2.5 px-2 rounded-lg text-xs font-semibold bg-white text-[#1877F2] shadow-sm active:scale-[0.97] transition-all duration-150';
      btnWa.className = 'py-2.5 px-2 rounded-lg text-xs font-medium text-[#64748B] hover:text-[#0F172A] active:scale-[0.97] transition-all duration-150';
      boxSite.classList.remove('hidden');
      boxWa.classList.add('hidden');
    }
  };

  window.toggleGeoDropdown = function (forceState) {
    triggerHaptic('light');
    const panel = document.getElementById('geo-dropdown-panel');
    const chevron = document.getElementById('geo-chevron');
    const willOpen = typeof forceState === 'boolean' ? forceState : panel.classList.contains('hidden');

    if (willOpen) {
      panel.classList.remove('hidden');
      chevron.classList.add('rotate-180');
    } else {
      panel.classList.add('hidden');
      chevron.classList.remove('rotate-180');
    }
  };

  window.filterGeoList = function () {
    renderGeoOptions(document.getElementById('geo-search-input').value);
  };

  window.toggleGeoItem = function (item, checked) {
    triggerHaptic('light');
    if (checked) {
      if (item === 'Весь Казахстан') cabinetState.selectedGeo.clear();
      else cabinetState.selectedGeo.delete('Весь Казахстан');
      cabinetState.selectedGeo.add(item);
    } else {
      cabinetState.selectedGeo.delete(item);
    }
    renderGeoOptions(document.getElementById('geo-search-input').value);
    updateGeoSummary();
  };

  window.syncAgeRange = function () {
    const fromVal = parseInt(document.getElementById('f-age-from').value, 10);
    const toEl = document.getElementById('f-age-to');
    const toVal = toEl.value === '65+' ? 65 : parseInt(toEl.value, 10);
    if (toVal < fromVal) toEl.value = fromVal === 65 ? '65+' : String(fromVal);
  };

  renderGeoOptions();
  updateGeoSummary();
  initAgeSelectors();

  const launchForm = document.getElementById('cab-launch-form');
  if (!launchForm) return;

  let isSubmitting = false; // Защита от дублей при двойном клике

  launchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return; // Предотвращаем повторную отправку

    const lang = cabinetState.currentLang;
    const finalLink =
      cabinetState.destMode === 'wa'
        ? cabinetState.generatedWaUrl
        : document.getElementById('site-url-input').value.trim();

    if (!finalLink) {
      alert(
        cabinetState.destMode === 'wa'
          ? lang === 'kz'
            ? '+7-ден кейін 10 таңбалы WhatsApp нөмірін енгізіңіз.'
            : 'Введите 10 цифр номера WhatsApp после +7.'
          : lang === 'kz'
          ? 'Сайтқа немесе Kaspi-ге сілтемені қойыңыз.'
          : 'Вставьте ссылку на сайт или Kaspi.'
      );
      return;
    }

    const citiesArr = Array.from(cabinetState.selectedGeo);
    if (citiesArr.length === 0) {
      alert(
        lang === 'kz'
          ? 'Қазақстанның кемінде бір қаласын немесе облысын таңдаңыз.'
          : 'Выберите хотя бы один город или область Казахстана.'
      );
      return;
    }

    const budgetVal = Number(document.getElementById('f-budget').value);
    if (!validateDailyBudget(budgetVal, lang)) return;

    const adcodeVal = document.getElementById('f-adcode').value.trim();
    const ageFrom = document.getElementById('f-age-from').value;
    const ageTo = document.getElementById('f-age-to').value;
    const budgetText = `${budgetVal.toLocaleString('ru-RU')} ${lang === 'kz' ? 'токен/күн' : 'токенов/день'} ($${budgetVal})`;
    const cityText = citiesArr.join(', ');

    const btn = document.getElementById('cab-submit-btn');
    const statusEl = document.getElementById('cab-launch-status');
    const showStatus = (message, isError = false) => {
      if (!statusEl) return;
      statusEl.classList.remove('hidden');
      statusEl.className = isError
        ? 'p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-normal leading-relaxed'
        : 'p-3.5 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-emerald-900 font-normal leading-relaxed';
      statusEl.innerText = message;
    };

    const initData = getInitData();
    const user = getTelegramUser();
    const telegramId = (user && user.id) || getSavedTelegramId() || null;

    if (!initData) {
      showStatus(
        lang === 'kz'
          ? 'Қате: өтінім жіберу үшін Telegram Mini App арқылы кіру қажет.'
          : 'Ошибка: для отправки заявки откройте кабинет через Telegram Mini App.',
        true
      );
      return;
    }

    isSubmitting = true;
    btn.disabled = true;
    btn.innerText = lang === 'kz' ? 'Өтінім жіберілуде...' : 'Отправка заявки...';
    if (statusEl) statusEl.classList.add('hidden');

    const payload = {
      action: 'launch',
      initData,
      telegram_id: telegramId,
      adcode: adcodeVal,
      link: finalLink,
      gender: document.getElementById('f-gender').value,
      age: `${ageFrom}–${ageTo}`,
      city: cityText,
      budget: budgetText
    };

    try {
      const res = await postCabinetAction(payload);
      if (!res || res.status !== 'ok') {
        const errDetail = (res && res.details && res.details.message) || (res && res.message) || 'Backend error';
        throw new Error(errDetail);
      }

      cabinetState.liveCampaigns.unshift({
        name: `РК • ${adcodeVal.slice(0, 14)}...`,
        city: cityText,
        budget: budgetText,
        status: lang === 'kz' ? 'Модерацияда' : 'На модерации'
      });
      renderCampaigns(cabinetState.liveCampaigns);

      triggerHaptic('success');

      // Подробное информативное сообщение для клиента (Пункт Б)
      showStatus(
        lang === 'kz'
          ? 'Өтінім сәтті қабылданды!\n\n• Менеджер деректерді тексеріп жатыр (іске қосу 24–48 сағат ішінде орындалады).\n• Қажет болса, біз сізге Telegram-дағы жеке хабарламаға жазамыз.\n• Егер сіз сілтемеде немесе бюджетте қате жіберсеңіз, қолдау қызметіне хабарласыңыз.'
          : 'Заявка успешно принята!\n\n• Менеджер проверяет данные (запуск выполняется в течение 24–48 часов).\n• Мы свяжемся с вами в личных сообщениях Telegram при необходимости.\n• Если вы ошиблись со ссылкой или бюджетом, пожалуйста, обратитесь в поддержку.',
        false
      );

      e.target.reset();
      buildWaLink('');
      cabinetState.selectedGeo = new Set(['Весь Казахстан']);
      renderGeoOptions();
      updateGeoSummary();
      initAgeSelectors();
    } catch (err) {
      console.error('Launch submit error:', err);
      showStatus(
        lang === 'kz'
          ? `Өтінімді жіберу мүмкін болмады: ${err.message || 'Сервер қатесі'}`
          : `Не удалось отправить заявку: ${err.message || 'Ошибка сервера'}`,
        true
      );
    } finally {
      isSubmitting = false;
      btn.disabled = false;
      btn.innerText = I18N_CAB[cabinetState.currentLang].btn_submit_launch;
    }
  });
}
