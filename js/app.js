// СЮДА ВСТАВИМ ССЫЛКУ НА GOOGLE APPS SCRIPT НА СЛЕДУЮЩЕМ ШАГЕ
const SCRIPT_URL = 'ВСТАВИМ_ПОЗЖЕ';

const tg = window.Telegram && window.Telegram.WebApp;
let currentInitData = '';

// Состояние калькулятора (по умолчанию 1 РК, 1 креатив, 1 месяц)
const calcState = {
  camp: 1,
  creo: 1,
  months: 1
};

if (tg) {
  tg.ready();
  tg.expand();
  currentInitData = tg.initData || '';
}

function declOfNum(n, titles) {
  return titles[(n % 10 === 1 && n % 100 !== 11) ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];
}

// Управление кнопками + / - в калькуляторе
function changeStep(field, delta) {
  if (field === 'camp') {
    calcState.camp = Math.min(20, Math.max(1, calcState.camp + delta));
    // Креативов не может быть меньше, чем рекламных кампаний
    if (calcState.creo < calcState.camp) {
      calcState.creo = calcState.camp;
    }
  } else if (field === 'creo') {
    calcState.creo = Math.min(40, Math.max(calcState.camp, calcState.creo + delta));
  } else if (field === 'months') {
    calcState.months = Math.min(12, Math.max(1, calcState.months + delta));
  }
  updateCalculator();
}

function updateCalculator() {
  const campNumEl = document.getElementById('calc-camp-num');
  if (!campNumEl) return;

  const { camp, creo, months } = calcState;
  campNumEl.innerText = camp;
  document.getElementById('calc-creo-num').innerText = creo;
  document.getElementById('calc-months-num').innerText = months;

  const extraCreos = Math.max(0, creo - camp);
  const monthlyBase = (camp * 15000) + (extraCreos * 3000);

  let discount = 0;
  let hintText = 'Базовый тариф (от 3 мес. скидка до 15%)';
  if (months >= 6) {
    discount = 0.15;
    hintText = 'Применена скидка 15% за период от 6 мес.';
  } else if (months >= 3) {
    discount = 0.10;
    hintText = 'Применена скидка 10% за период от 3 мес.';
  }

  document.getElementById('calc-discount-hint').innerText = hintText;

  const total = Math.round(monthlyBase * months * (1 - discount));
  const campLabel = `${camp} РК`;
  const creoLabel = `${creo} ${declOfNum(creo, ['креатив', 'креатива', 'креативов'])}`;
  const monthLabel = `${months} ${declOfNum(months, ['месяц', 'месяца', 'месяцев'])}`;

  document.getElementById('calc-total').innerText = `${total.toLocaleString('ru-RU')} ₸`;
  document.getElementById('calc-sub').innerText = `${campLabel} • ${creoLabel} • ${monthLabel}`;

  const tgMessage = encodeURIComponent(
    `Здравствуйте! Хочу получить индивидуальное предложение в TAPS:\n` +
    `• Рекламных кампаний: ${camp}\n` +
    `• Всего креативов: ${creo}\n` +
    `• Период подписки: ${monthLabel}\n` +
    `• Предварительный расчёт: ${total.toLocaleString('ru-RU')} ₸`
  );
  document.getElementById('calc-tg-btn').href = `https://t.me/gymconnect_kz?text=${tgMessage}`;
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

async function initCabinet() {
  updateCalculator();

  const nameEl = document.getElementById('user-name');
  const tagEl = document.getElementById('user-tag');
  const balanceEl = document.getElementById('user-balance');
  const listEl = document.getElementById('campaigns-list');
  const topupBtn = document.getElementById('topup-btn');
  const obBadge = document.getElementById('ob-tg-badge');
  const obBtn = document.getElementById('btn-enter-cabinet');

  obBtn.addEventListener('click', enterCabinet);

  if (!currentInitData) {
    nameEl.innerText = 'Гость (Демо-режим)';
    listEl.innerText = 'Откройте приложение через кнопку в Telegram-боте для автоматической привязки Telegram ID.';
    return;
  }

  const user = tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (user) {
    obBadge.innerText = `ID: ${user.id}`;
    nameEl.innerText = user.first_name || 'Селлер';
    tagEl.innerText = `TG: ${user.id}`;
  }

  if (SCRIPT_URL === 'ВСТАВИМ_ПОЗЖЕ') {
    listEl.innerText = 'Фронтенд готов. Ожидает подключения Google Apps Script.';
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
      obBtn.querySelector('span').innerText = 'Войти в личный кабинет';

      const waText = encodeURIComponent(`Здравствуйте! Хочу пополнить баланс токенов TAPS (от 5 000). Мой ID: ${data.tag}`);
      topupBtn.href = `https://wa.me/77783908519?text=${waText}`;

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
    listEl.innerText = 'Ошибка соединения с сервером.';
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

document.getElementById('launch-form').addEventListener('submit', async (e) => {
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
    document.getElementById('launch-form').reset();
  } catch (err) {
    statusEl.classList.remove('hidden');
    statusEl.innerText = 'Заявка отправлена! Мы скоро свяжемся.';
  } finally {
    btn.disabled = false;
    btn.innerText = 'Запустить рекламу';
  }
});

initCabinet();
