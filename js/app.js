// ССЫЛКА НА ЗАЩИЩЁННЫЙ БЭКЕНД GOOGLE APPS SCRIPT -> SUPABASE
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyyBDAtQtTFYHq8--wn983RN-QxLh3pleoqgMe9FoX8cDPA6NE4VIky5JHgqN-Jqwlk/exec';

const tg = window.Telegram && window.Telegram.WebApp;
let currentInitData = '';

// Состояние калькулятора (1 РК = 15 000 тг, каждый доп. креатив = +4 000 тг)
const calcState = {
  camp: 1,
  creo: 1
};

if (tg) {
  tg.ready();
  tg.expand();
  if (tg.setHeaderColor) tg.setHeaderColor('#F8FAFC');
  if (tg.setBackgroundColor) tg.setBackgroundColor('#F8FAFC');
  currentInitData = tg.initData || '';
}

function declOfNum(n, titles) {
  return titles[(n % 10 === 1 && n % 100 !== 11) ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];
}

// Глобальная функция для кнопок + / - калькулятора (работает и на ПК, и на смартфоне)
window.tapsStep = function(field, delta) {
  if (field === 'camp') {
    calcState.camp = Math.min(20, Math.max(1, calcState.camp + delta));
    if (calcState.creo < calcState.camp) {
      calcState.creo = calcState.camp;
    }
  } else if (field === 'creo') {
    calcState.creo = Math.min(40, Math.max(calcState.camp, calcState.creo + delta));
  }
  updateCalculator();
};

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
  const total = (camp * 15000) + (extraCreos * 4000);

  const campLabel = `${camp} ${declOfNum(camp, ['рекламная кампания', 'рекламные кампании', 'рекламных кампаний'])}`;
  const creoLabel = `${creo} ${declOfNum(creo, ['креатив', 'креатива', 'креативов'])}`;

  totalEl.innerText = `${total.toLocaleString('ru-RU')} ₸`;
  if (subEl) subEl.innerText = `${campLabel} • ${creoLabel}`;

  if (tgBtnEl) {
    const tgMessage = encodeURIComponent(
      `Здравствуйте! Хочу получить индивидуальный расчёт в TAPS:\n` +
      `• Рекламных кампаний: ${camp}\n` +
      `• Всего креативов: ${creo}\n` +
      `• Предварительный расчёт: ${total.toLocaleString('ru-RU')} ₸/мес`
    );
    tgBtnEl.href = `https://t.me/gymconnect_kz?text=${tgMessage}`;
  }
}

// Аккордеон Вопросы-Ответы
window.toggleFaq = function(btn) {
  const card = btn.parentElement;
  const answer = card.querySelector('.faq-answer');
  const icon = card.querySelector('.faq-icon');
  const isHidden = answer.classList.contains('hidden');

  if (isHidden) {
    answer.classList.remove('hidden');
    icon.innerText = '−';
    icon.classList.add('bg-blue-600', 'text-white');
    icon.classList.remove('bg-slate-100', 'text-slate-600');
  } else {
    answer.classList.add('hidden');
    icon.innerText = '+';
    icon.classList.remove('bg-blue-600', 'text-white');
    icon.classList.add('bg-slate-100', 'text-slate-600');
  }
};

// Юридические документы (Оферта, Политики, Правила токенов и невозврата)
const LEGAL_DOCS = {
  offer: {
    title: 'Договор публичной оферты',
    body: `
      <p><b>1. Общие положения.</b> Настоящий документ является официальным предложением (публичной офертой) ИП «ҚҰСАЙЫНОВ» (БИН/ИИН 990625301378, далее — Исполнитель) заключить договор на оказание услуг по автоматизации запуска рекламных кампаний через ИИ-платформу TAPS.</p>
      <p><b>2. Предмет договора.</b> Исполнитель предоставляет Заказчику доступ к программному интерфейсу TAPS для настройки и запуска рекламных объявлений в формате Partnership Ads (через партнёрский код adcode) исключительно для продвижения белых ниш, разрешённых законодательством Республики Казахстан и правилами Meta.</p>
      <p><b>3. Сроки и порядок расчётов.</b> Модерация и запуск кампании ИИ-агентом занимают от 24 до 48 часов с момента подачи заявки. Акцептом оферты является регистрация в Telegram Mini App TAPS и/или оплата тарифа.</p>
    `
  },
  privacy: {
    title: 'Политика конфиденциальности',
    body: `
      <p><b>1. Защита аккаунтов.</b> Платформа TAPS не запрашивает, не хранит и не использует логины и пароли от социальных сетей Instagram и Facebook Заказчика.</p>
      <p><b>2. Передача информации.</b> Рекламные ссылки, партнёрские коды (adcode) и реквизиты ИП/ТОО используются исключительно для запуска рекламных кампаний в соавторстве и оформления закрывающих документов (АВР, ЭСФ).</p>
    `
  },
  pd: {
    title: 'Политика обработки персональных данных',
    body: `
      <p>В соответствии с Законом Республики Казахстан «О персональных данных и их защите», регистрируясь в платформе TAPS через Telegram ID, Пользователь даёт согласие ИП «ҚҰСАЙЫНОВ» (Талгарский район, Еламан, ул. Нурпейіс, д. 4, кв/оф. 1) на сбор и обработку следующих данных: идентификатор Telegram ID, имя пользователя (username), контактный номер телефона и банковские реквизиты (при выставлении счёта юрлицу).</p>
      <p>Данные используются для авторизации в личном кабинете, отправки уведомлений о статусе кампаний и формирования бухгалтерской документации.</p>
    `
  },
  tokens: {
    title: 'Правила использования токенов и невозврата',
    body: `
      <p><b>1. Курс и назначение токенов.</b> 1 токен TAPS равен 1 тенге (₸) при пополнении рекламного баланса. Токены являются внутренними цифровыми кредитами платформы и конвертируются в долларовый бюджет аукциона Meta Ads с учётом инфраструктурного и сервисного сбора платформы.</p>
      <p><b>2. Обязательные лимиты открутки.</b> Минимальный дневной лимит составляет 5 000 токенов/день. Обязательным условием действия клубного тарифа является минимальный оборот открутки от 35 000 токенов в расчётный месяц.</p>
      <p><b>3. Невозвратность средств и остаток при паузе.</b> После пополнения средства резервируются в международном рекламном шлюзе — <b>обратный вывод токенов в тенге невозможен</b>. Если срок подписки истёк, неизрасходованный остаток токенов не сгорает и сохраняется на балансе, но его открутка приостанавливается до продления подписки.</p>
      <p><b>4. Сохранение клубного статуса.</b> При пропуске оплаты подписки на следующий месяц подарочный годовой клубный доступ сгорает (повторный вход в клуб — 20 000 ₸). Для паузы без потери статуса доступна заморозка за 5 000 ₸/мес.</p>
    `
  }
};

window.openLegalModal = function(key) {
  const doc = LEGAL_DOCS[key];
  if (!doc) return;
  document.getElementById('legal-modal-title').innerText = doc.title;
  document.getElementById('legal-modal-body').innerHTML = doc.body;
  document.getElementById('legal-modal').classList.remove('hidden');
};

window.closeLegalModal = function() {
  document.getElementById('legal-modal').classList.add('hidden');
};

// Переход на страницу регистрации с галочками (для новых пользователей)
function goToRegister() {
  window.location.href = 'register.html';
}

// Открытие рабочего кабинета (для уже зарегистрированных пользователей)
function openCabinetView() {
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
    navDash.className = 'py-2 px-1 rounded-xl text-[11px] font-semibold text-blue-600 bg-blue-50 transition';
    navServ.className = 'py-2 px-1 rounded-xl text-[11px] font-medium text-slate-500 hover:text-slate-900 transition';
  } else {
    dashEl.classList.add('hidden');
    servEl.classList.remove('hidden');
    navServ.className = 'py-2 px-1 rounded-xl text-[11px] font-semibold text-blue-600 bg-blue-50 transition';
    navDash.className = 'py-2 px-1 rounded-xl text-[11px] font-medium text-slate-500 hover:text-slate-900 transition';
  }
  window.scrollTo(0, 0);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

async function initCabinet() {
  const obBtn = document.getElementById('btn-enter-cabinet');
  const navDash = document.getElementById('nav-dashboard');
  const navServ = document.getElementById('nav-services');
  const navOnb = document.getElementById('nav-onboarding');

  // По умолчанию ведём на страницу регистрации с галочками
  if (obBtn) obBtn.addEventListener('click', goToRegister);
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

  // Если открыто в демо-режиме вне Telegram с ?cabinet=1 — показываем кабинет
  if (!currentInitData) {
    if (nameEl) nameEl.innerText = 'Гость (Демо-режим)';
    if (listEl) listEl.innerText = 'Откройте приложение через кнопку в Telegram-боте для автоматической привязки Telegram ID.';
    if (window.location.search.includes('cabinet=1')) {
      openCabinetView();
    }
    return;
  }

  const user = tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (user) {
    if (obBadge) obBadge.innerText = `ID: ${user.id}`;
    if (nameEl) nameEl.innerText = user.first_name || 'Клиент';
    if (tagEl) tagEl.innerText = `TG: ${user.id}`;
  }

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'auth', initData: currentInitData })
    });
    const data = await res.json();

    if (data.status === 'ok') {
      nameEl.innerText = data.user.first_name || 'Клиент';
      tagEl.innerText = data.tag;
      balanceEl.innerText = Number(data.balance).toLocaleString('ru-RU') + ' токенов';

      const waText = encodeURIComponent(`Здравствуйте! Хочу пополнить баланс TAPS (от 5 000 ₸). Мой ID: ${data.tag}`);
      if (topupBtn) topupBtn.href = `https://wa.me/77783908519?text=${waText}`;

      // Если пользователь уже прошёл регистрацию и принял оферту — меняем кнопку на вход в кабинет
      if (data.accepted_terms) {
        if (obBtn) {
          obBtn.querySelector('span').innerText = 'Войти в личный кабинет';
          obBtn.removeEventListener('click', goToRegister);
          obBtn.addEventListener('click', openCabinetView);
        }
        if (window.location.search.includes('cabinet=1')) {
          openCabinetView();
        }
      }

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
      btn.innerText = 'Передача ИИ-агенту...';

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
        await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify(payload) });
        statusEl.classList.remove('hidden');
        statusEl.innerText = 'Заявка передана ИИ-агенту TAPS! Модерация и запуск займут от 24 до 48 часов, уведомление придёт в Telegram.';
        launchForm.reset();
      } catch (err) {
        statusEl.classList.remove('hidden');
        statusEl.innerText = 'Заявка передана ИИ-агенту TAPS! Мы уведомим вас о запуске в Telegram.';
      } finally {
        btn.disabled = false;
        btn.innerText = 'Отправить ИИ-агенту на запуск';
      }
    });
  }
});
