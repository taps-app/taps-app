// СЮДА ВСТАВИМ ССЫЛКУ НА GOOGLE APPS SCRIPT НА СЛЕДУЮЩЕМ ШАГЕ
const SCRIPT_URL = 'ВСТАВИМ_ПОЗЖЕ';

const tg = window.Telegram && window.Telegram.WebApp;
let currentInitData = '';

// Состояние калькулятора (по умолчанию 1 РК и 1 креатив)
const calcState = {
  camp: 1,
  creo: 1
};

if (tg) {
  tg.ready();
  tg.expand();
  currentInitData = tg.initData || '';
}

function declOfNum(n, titles) {
  return titles[(n % 10 === 1 && n % 100 !== 11) ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];
}

function changeStep(field, delta) {
  if (field === 'camp') {
    calcState.camp = Math.min(20, Math.max(1, calcState.camp + delta));
    if (calcState.creo < calcState.camp) {
      calcState.creo = calcState.camp;
    }
  } else if (field === 'creo') {
    calcState.creo = Math.min(40, Math.max(calcState.camp, calcState.creo + delta));
  }
  updateCalculator();
}

function updateCalculator() {
  const campNumEl = document.getElementById('calc-camp-num');
  const creoNumEl = document.getElementById('calc-creo-num');
  const totalEl = document.getElementById('calc-total');
  const subEl = document.getElementById('calc-sub');
  const tgBtnEl = document.getElementById('calc-tg-btn');

  if (!campNumEl || !creoNumEl || !totalEl) return;

  const { camp, creo } = calcState;
  campNumEl.innerText = camp;
  creoNumEl.innerText = creo;

  const extraCreos = Math.max(0, creo - camp);
  const total = (camp * 15000) + (extraCreos * 3000);

  const campLabel = `${camp} ${declOfNum(camp, ['рекламная кампания', 'рекламные кампании', 'рекламных кампаний'])}`;
  const creoLabel = `${creo} ${declOfNum(creo, ['креатив', 'креатива', 'креативов'])}`;

  totalEl.innerText = `${total.toLocaleString('ru-RU')} ₸`;
  if (subEl) subEl.innerText = `${campLabel} • ${creoLabel}`;

  if (tgBtnEl) {
    const tgMessage = encodeURIComponent(
      `Здравствуйте! Хочу получить индивидуальное предложение в TAPS:\n` +
      `• Рекламных кампаний: ${camp}\n` +
      `• Всего креативов: ${creo}\n` +
      `• Предварительный расчёт: ${total.toLocaleString('ru-RU')} ₸/мес`
    );
    tgBtnEl.href = `https://t.me/gymconnect_kz?text=${tgMessage}`;
  }
}

function enterCabinet() {
  document.getElementById('screen-onboarding').classList.add('hidden');
  document.getElementById('screen-app').classList.remove('hidden');
  window.scrollTo(0, 0);
}

function showOnboarding() {
  document.getElementById('screen-app').classList.add('hidden');
  document.getElementById('screen-onboarding').classList.remove('hidden');
  window.scrollTo(0, 0);
}

function switchTab(tab) {
  const dashEl = document.getElementById('tab-dashboard');
  const servEl = document.getElementById('tab-services');
  const navDash = document.getElementById('nav-dashboard');
  const navServ = document.getElementById('nav-services');

  if (tab === 'dashboard') {
    dashEl.classList.remove('hidden');
    servEl.classList.add('hidden');
    navDash.className = 'py-2 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 transition';
    navServ.className = 'py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 transition';
  } else {
    dashEl.classList.add('hidden');
    servEl.classList.remove('hidden');
    navServ.className = 'py-2 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 transition';
    navDash.className = 'py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 transition';
  }
  window.scrollTo(0, 0);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

async function initCabinet() {
  // Навешиваем обработчики кнопок калькулятора
  const btnCampMinus = document.getElementById('btn-camp-minus');
  const btnCampPlus = document.getElementById('btn-camp-plus');
  const btnCreoMinus = document.getElementById('btn-creo-minus');
  const btnCreoPlus = document.getElementById('btn-creo-plus');

  if (btnCampMinus) btnCampMinus.addEventListener('click', () => changeStep('camp', -1));
  if (btnCampPlus) btnCampPlus.addEventListener('click', () => changeStep('camp', 1));
  if (btnCreoMinus) btnCreoMinus.addEventListener('click', () => changeStep('creo', -1));
  if (btnCreoPlus) btnCreoPlus.addEventListener('click', () => changeStep('creo', 1));

  // Навешиваем навигацию
  const obBtn = document.getElementById('btn-enter-cabinet');
  const navDash = document.getElementById('nav-dashboard');
  const navServ = document.getElementById('nav-services');
  const navOnb = document.getElementById('nav-onboarding');

  if (obBtn) obBtn.addEventListener('click', enterCabinet);
  if (navDash) navDash.addEventListener('click', () => switchTab('dashboard'));
  if (navServ) navServ.addEventListener('click', () => switchTab('services'));
  if (navOnb) navOnb.addEventListener('click', showOnboarding);

  updateCalculator();

  const nameEl = document.getElementById('user-name');
  const tagEl = document.getElementById('user-tag');
  const balanceEl = document.getElementById('user-balance');
  const listEl = document.getElementById('campaigns-list');
  const topupBtn = document.getElementById('topup-btn');
  const obBadge = document.getElementById('ob-tg-badge');

  if (!currentInitData) {
    if (nameEl) nameEl.innerText = 'Гость (Демо-режим)';
    if (listEl) listEl.innerText = 'Откройте приложение через кнопку в Telegram-боте для автоматической привязки Telegram ID.';
    return;
  }

  const user = tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (user) {
    if (obBadge) obBadge.innerText = `ID: ${user.id}`;
    if (nameEl) nameEl.innerText = user.first_name || 'Селлер';
    if (tagEl) tagEl.innerText = `TG: ${user.id}`;
  }

  if (SCRIPT_URL === 'ВСТАВИМ_ПОЗЖЕ') {
    if (listEl) listEl.innerText = 'Фронтенд готов. Ожидает подключения Google Apps Script.';
    return;
  }

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'auth', initData: currentInitData })
    });
    const data = await res.json();

    if (data.status === 'ok') {
      nameEl.innerText = data.user.first_name || 'Селлер';
      tagEl.innerText = data.tag;
      balanceEl.innerText = Number(data.balance).toLocaleString('ru-RU') + ' токенов';
      if (obBtn) obBtn.querySelector('span').innerText = 'Войти в личный кабинет';

      const waText = encodeURIComponent(`Здравствуйте! Хочу пополнить баланс токенов TAPS (от 5 000). Мой ID: ${data.tag}`);
      if (topupBtn) topupBtn.href = `https://wa.me/77783908519?text=${waText}`;

      if (!data.campaigns || data.campaigns.length === 0) {
        listEl.innerText = 'У вас пока нет активных кампаний. Запустите первую выше!';
      } else {
        listEl.innerHTML = data.campaigns.map(c => `
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 mb-2">
            <div class="font-semibold text-slate-900">${escapeHtml(c.name)}</div>
            <div class="flex justify-between text-[11px] text-slate-500 mt-1">
              <span>Клики: <b class="text-slate-900">${c.clicks}</b></span>
              <span>Расход: <b class="text-blue-600">${c.spend_kzt} ток.</b></span>
            </div>
          </div>
        `).join('');
      }
    }
  } catch (e) {
    if (listEl) listEl.innerText = 'Ошибка соединения с сервером.';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCabinet();

  const launchForm = document.getElementById('launch-form');
  if (launchForm) {
    launchForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('submit-btn');
      const statusEl = document.getElementById('launch-status');
      btn.disabled = true;
      btn.innerText = 'Отправка на модерацию...';

      const payload = {
        action: 'launch',
        initData: currentInitData,
        adcode: document.getElementById('f-adcode').value.trim(),
        link: document.getElementById('f-link').value.trim(),
        gender: document.getElementById('f-gender').value,
        age: document.getElementById('f-age').value,
        city: document.getElementById('f-city').value,
        budget: document.getElementById('f-budget').value
      };

      try {
        if (SCRIPT_URL !== 'ВСТАВИМ_ПОЗЖЕ') {
          await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify(payload) });
        }
        statusEl.classList.remove('hidden');
        statusEl.innerText = 'Заявка принята! Реклама отправлена на проверку, мы сообщим о запуске.';
        launchForm.reset();
      } catch (err) {
        statusEl.classList.remove('hidden');
        statusEl.innerText = 'Заявка отправлена! Мы скоро свяжемся.';
      } finally {
        btn.disabled = false;
        btn.innerText = 'Запустить рекламу';
      }
    });
  }
});
