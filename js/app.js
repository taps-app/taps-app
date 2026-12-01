const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyyBDAtQtTFYHq8--wn983RN-QxLh3pleoqgMe9FoX8cDPA6NE4VIky5JHgqN-Jqwlk/exec';

const tg = window.Telegram && window.Telegram.WebApp;
let initData = '';

if (tg) {
  tg.ready();
  tg.expand();
  if (tg.setHeaderColor) tg.setHeaderColor('#F2F4F7');
  if (tg.setBackgroundColor) tg.setBackgroundColor('#F2F4F7');
  initData = tg.initData || '';
}

const LEGAL_DOCS = {
  offer: {
    title: 'Договор публичной оферты',
    body: `
      <p><b>1. Общие положения.</b> Настоящий документ является официальным предложением ИП «ҚҰСАЙЫНОВ» (ИИН/БИН 990625301378, далее — «Исполнитель») заключить договор на использование ИИ-платформы автоматизации рекламы <b>taps (Powered by The.Ali.Agency)</b>.</p>
      <p><b>2. Предмет и разграничение ответственности.</b> Исполнитель предоставляет доступ к программному функционалу и обеспечивает технический запуск и показы рекламных объявлений (привлечение трафика на указанную Заказчиком ссылку). Исполнитель не гарантирует количество кликов, заявок и объём продаж — за качество продукта, посадочной страницы и обработку обращений отвечает Заказчик.</p>
      <p><b>3. Требования к нишам.</b> К запуску допускаются исключительно белые ниши, разрешённые законодательством Республики Казахстан и правилами рекламной платформы. Срок модерации и запуска составляет в среднем 24–48 часов.</p>
    `
  },
  privacy: {
    title: 'Политика конфиденциальности',
    body: `
      <p><b>1. Безопасность данных.</b> Платформа taps не запрашивает, не обрабатывает и не хранит логины и пароли от аккаунтов Instagram и Facebook Заказчика. Запуск выполняется по официальному партнёрскому коду публикации.</p>
      <p><b>2. Использование информации.</b> Переданные ссылки, коды публикаций и реквизиты компании применяются исключительно для настройки рекламных кампаний и оформления закрывающих документов (АВР, ЭСФ).</p>
    `
  },
  pd: {
    title: 'Политика обработки персональных данных',
    body: `
      <p><b>1. Согласие субъекта.</b> В соответствии с Законом Республики Казахстан «О персональных данных и их защите», Пользователь при регистрации в Telegram Mini App даёт согласие на сбор и обработку Telegram ID, имени, никнейма и платёжных реквизитов.</p>
      <p><b>2. Защита и удаление.</b> Данные не передаются третьим лицам, за исключением случаев, предусмотренных законодательством РК. Пользователь вправе в любой момент удалить свой личный кабинет и очистить данные профиля в настройках аккаунта.</p>
    `
  },
  tokens: {
    title: 'Правила использования токенов и невозврата',
    body: `
      <p><b>1. Единица расчёта.</b> 1 TAPS токен = 1 ₸. Минимальный дневной лимит открутки составляет 5 000 токенов/день, минимальное пополнение рекламного баланса — 35 000 токенов.</p>
      <p><b>2. Невозвратность и заморозка.</b> После зачисления средств в международный рекламный шлюз обратный вывод токенов в тенге невозможен. При окончании срока действия подписки остаток токенов не сгорает, а сохраняется на балансе до её продления.</p>
      <p><b>3. Документы для ИП и ТОО.</b> Выставление счёта и оформление АВР/ЭСФ доступны при пополнении рекламного баланса от 200 000 ₸ (без учёта стоимости подписки).</p>
    `
  }
};

window.openLegalModal = function (docKey) {
  const modal = document.getElementById('legal-modal');
  const titleEl = document.getElementById('legal-modal-title');
  const bodyEl = document.getElementById('legal-modal-body');
  if (!modal || !LEGAL_DOCS[docKey]) return;

  titleEl.innerText = LEGAL_DOCS[docKey].title;
  bodyEl.innerHTML = LEGAL_DOCS[docKey].body;
  modal.classList.remove('hidden');
};

window.closeLegalModal = function () {
  const modal = document.getElementById('legal-modal');
  if (modal) modal.classList.add('hidden');
};

window.toggleFaq = function (btnEl) {
  const answer = btnEl.parentElement.querySelector('.faq-answer');
  const icon = btnEl.querySelector('.faq-icon');
  if (!answer) return;
  const isHidden = answer.classList.contains('hidden');
  answer.classList.toggle('hidden');
  if (icon) {
    icon.innerText = isHidden ? '−' : '+';
    icon.classList.toggle('bg-[#1877F2]', isHidden);
    icon.classList.toggle('text-white', isHidden);
    icon.classList.toggle('bg-[#F2F4F7]', !isHidden);
    icon.classList.toggle('text-[#6B7280]', !isHidden);
  }
};

function isUserRegisteredLocally(userId) {
  if (userId && localStorage.getItem('taps_reg_' + userId) === '1') return true;
  if (localStorage.getItem('taps_reg_guest') === '1') return true;
  return false;
}

document.addEventListener('DOMContentLoaded', async () => {
  const user = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  const userId = user ? user.id : null;

  const badgeEl = document.getElementById('ob-tg-badge');
  if (badgeEl && user) {
    badgeEl.innerText = `ID: ${user.id}`;
  }

  // Автоматический переход в кабинет, если пользователь уже зарегистрирован
  if (isUserRegisteredLocally(userId)) {
    window.location.replace('cabinet.html');
    return;
  }

  if (tg && tg.CloudStorage) {
    tg.CloudStorage.getItem('taps_registered', (err, val) => {
      if (!err && val === '1') {
        if (userId) localStorage.setItem('taps_reg_' + userId, '1');
        window.location.replace('cabinet.html');
      }
    });
  }

  const enterBtn = document.getElementById('btn-enter-cabinet');
  if (enterBtn) {
    enterBtn.addEventListener('click', () => {
      if (isUserRegisteredLocally(userId)) {
        window.location.href = 'cabinet.html';
      } else {
        window.location.href = 'register.html';
      }
    });
  }

  // Фоновая проверка регистрации на сервере
  if (initData) {
    try {
      const res = await fetch(SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'auth', initData: initData })
      });
      const data = await res.json();
      if (data.status === 'ok' && data.is_registered) {
        if (userId) localStorage.setItem('taps_reg_' + userId, '1');
        if (tg && tg.CloudStorage) tg.CloudStorage.setItem('taps_registered', '1');
        window.location.replace('cabinet.html');
      }
    } catch (e) {
      console.error(e);
    }
  }
});
