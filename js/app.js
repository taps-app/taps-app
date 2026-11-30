// ССЫЛКА НА ЗАЩИЩЁННЫЙ БЭКЕНД GOOGLE APPS SCRIPT -> SUPABASE
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyyBDAtQtTFYHq8--wn983RN-QxLh3pleoqgMe9FoX8cDPA6NE4VIky5JHgqN-Jqwlk/exec';

const tg = window.Telegram && window.Telegram.WebApp;
let currentInitData = '';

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

const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
const userStorageKey = tgUser ? `taps_reg_${tgUser.id}` : 'taps_reg_guest';

// 1. Мгновенный авто-вход в кабинет, если устройство помнит регистрацию
if (localStorage.getItem(userStorageKey) === '1' && !window.location.search.includes('landing=1')) {
  window.location.replace('cabinet.html');
}

function declOfNum(n, titles) {
  return titles[(n % 10 === 1 && n % 100 !== 11) ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];
}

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

function goToRegister() {
  window.location.href = 'register.html';
}

function openCabinetView() {
  window.location.href = 'cabinet.html';
}

async function initLanding() {
  const obBtn = document.getElementById('btn-enter-cabinet');
  const obBadge = document.getElementById('ob-tg-badge');

  if (obBtn) obBtn.addEventListener('click', goToRegister);
  updateCalculator();

  if (tgUser && obBadge) {
    obBadge.innerText = `ID: ${tgUser.id}`;
  }

  if (!currentInitData) return;

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'auth', initData: currentInitData })
    });
    const data = await res.json();

    // 2. Если сервер подтвердил, что клиент уже в базе — запоминаем и сразу переводим в кабинет!
    if (data.status === 'ok' && (data.accepted_terms || (data.tag && data.tag !== 'NEW'))) {
      localStorage.setItem(userStorageKey, '1');
      if (tgUser) {
        localStorage.setItem('taps_profile_' + tgUser.id, JSON.stringify({
          name: data.user.first_name,
          tag: data.tag,
          balance: data.balance
        }));
      }
      if (!window.location.search.includes('landing=1')) {
        window.location.replace('cabinet.html');
        return;
      }
      if (obBtn) {
        const span = obBtn.querySelector('span');
        if (span) span.innerText = 'Войти в личный кабинет';
        obBtn.removeEventListener('click', goToRegister);
        obBtn.addEventListener('click', openCabinetView);
      }
    }
  } catch (e) {
    console.error(e);
  }
}

document.addEventListener('DOMContentLoaded', initLanding);
