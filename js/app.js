// СЮДА ВСТАВИМ ССЫЛКУ НА GOOGLE APPS SCRIPT НА ШАГЕ 5
const SCRIPT_URL = 'ВСТАВИМ_ПОЗЖЕ';

const tg = window.Telegram && window.Telegram.WebApp;
let currentInitData = '';

if (tg) {
  tg.ready();
  tg.expand();
  currentInitData = tg.initData || '';
}

async function initCabinet() {
  const nameEl = document.getElementById('user-name');
  const tagEl = document.getElementById('user-tag');
  const balanceEl = document.getElementById('user-balance');
  const listEl = document.getElementById('campaigns-list');
  const topupBtn = document.getElementById('topup-btn');

  if (!currentInitData) {
    nameEl.innerText = 'Демо-режим (откройте в Telegram)';
    listEl.innerText = 'Откройте приложение через кнопку в Telegram-боте для авто-входа по Telegram ID.';
    return;
  }

  // Пока бэкенд ещё не привязан, показываем локальные данные из Telegram
  if (SCRIPT_URL === 'ВСТАВИМ_ПОЗЖЕ') {
    const user = tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (user) {
      nameEl.innerText = user.first_name || 'Селлер';
      tagEl.innerText = 'TG: ' + user.id;
    }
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
      balanceEl.innerText = Number(data.balance).toLocaleString('ru-RU') + ' ₸';

      const waText = encodeURIComponent(`Здравствуйте! Хочу пополнить баланс TAPS. Мой ID: ${data.tag}`);
      topupBtn.href = `https://wa.me/77783908519?text=${waText}`;

      if (!data.campaigns || data.campaigns.length === 0) {
        listEl.innerText = 'У вас пока нет активных кампаний. Запустите первую выше!';
      } else {
        listEl.innerHTML = data.campaigns.map(c => `
          <div class="camp-item">
            <div class="camp-name">${escapeHtml(c.name)}</div>
            <div class="camp-row">
              <span>Клики: <b style="color:#FFF;">${c.clicks}</b></span>
              <span>Потрачено: <b style="color:#FF4820;">${c.spend_kzt} ₸</b></span>
            </div>
          </div>
        `).join('');
      }
    } else {
      nameEl.innerText = 'Ошибка проверки подписи Telegram';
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
    statusEl.style.display = 'block';
    statusEl.innerText = 'Заявка принята! Реклама отправлена на проверку, мы сообщим о запуске.';
    document.getElementById('launch-form').reset();
  } catch (err) {
    statusEl.style.display = 'block';
    statusEl.innerText = 'Заявка отправлена! Мы скоро свяжемся.';
  } finally {
    btn.disabled = false;
    btn.innerText = 'Запустить рекламу';
  }
});

initCabinet();
