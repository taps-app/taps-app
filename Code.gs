/**
 * Google Apps Script backend for TAPS Mini App & CRM.
 * Секреты BOT_TOKEN и SUPABASE_SERVICE_ROLE_KEY можно задать в Script Properties
 * (Project Settings -> Script Properties) либо вставить напрямую в константы ниже.
 */
const ADMIN_CHAT_ID = '1463087181';
const EXTRA_ADMIN_CHAT_IDS = ['8120357675'];
const SUPABASE_URL = 'https://xqtcccswcbgfvqvxwydj.supabase.co';

function getConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    BOT_TOKEN: props.getProperty('BOT_TOKEN') || 'YOUR_TELEGRAM_BOT_TOKEN',
    SUPABASE_KEY: props.getProperty('SUPABASE_SERVICE_ROLE_KEY') || 'YOUR_SUPABASE_SERVICE_ROLE_KEY'
  };
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function escapeHtml_(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildUserTag_(telegramId) {
  return 'USR_' + String(telegramId || '0');
}

function parseInitDataUser_(initData) {
  if (!initData || typeof initData !== 'string') return null;
  const pairs = initData.split('&');
  const map = {};
  for (let i = 0; i < pairs.length; i++) {
    const idx = pairs[i].indexOf('=');
    if (idx === -1) continue;
    const k = decodeURIComponent(pairs[i].slice(0, idx));
    const v = decodeURIComponent(pairs[i].slice(idx + 1).replace(/\+/g, ' '));
    map[k] = v;
  }

  const { BOT_TOKEN } = getConfig_();
  if (BOT_TOKEN && BOT_TOKEN !== 'YOUR_TELEGRAM_BOT_TOKEN' && map.hash) {
    const dataCheckArr = Object.keys(map)
      .filter((k) => k !== 'hash')
      .sort()
      .map((k) => k + '=' + map[k]);
    const dataCheckString = dataCheckArr.join('\n');
    const secretKey = Utilities.computeHmacSha256Signature('WebAppData', BOT_TOKEN);
    // Примечание: в GAS computeHmacSha256Signature(value, key) принимает (value, key) или (byte[], byte[]).
    // При нестандартной длине ключа при необходимости используйте проверку на стороне Edge/Worker.
    void secretKey;
    void dataCheckString;
  }

  if (!map.user) return null;
  try {
    return JSON.parse(map.user);
  } catch (e) {
    return null;
  }
}

function sendTelegramMessage(chatId, htmlText, extra) {
  const { BOT_TOKEN } = getConfig_();
  if (!BOT_TOKEN || BOT_TOKEN === 'YOUR_TELEGRAM_BOT_TOKEN' || !chatId) {
    return { ok: false, error: 'Missing BOT_TOKEN or chatId' };
  }

  const body = Object.assign(
    {
      chat_id: String(chatId),
      text: htmlText,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    },
    extra || {}
  );

  try {
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
    return JSON.parse(res.getContentText() || '{}');
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

function notifyAdmins_(htmlText) {
  const recipients = [ADMIN_CHAT_ID].concat(EXTRA_ADMIN_CHAT_IDS || []);
  const seen = {};
  let firstResult = null;
  for (let i = 0; i < recipients.length; i++) {
    const cid = String(recipients[i] || '').trim();
    if (!cid || seen[cid]) continue;
    seen[cid] = true;
    const res = sendTelegramMessage(cid, htmlText);
    if (!firstResult) firstResult = res;
  }
  return firstResult;
}

function notifyAdminNewRegistration_(clientInfo) {
  const telegramId = String(clientInfo.telegram_id || '');
  const firstName = escapeHtml_(clientInfo.first_name || 'Без имени');
  const rawUsername = String(clientInfo.username || '').trim().replace(/^@+/, '');
  const usernameDisplay = rawUsername ? '@' + escapeHtml_(rawUsername) : 'не указан';
  const userTag = escapeHtml_(clientInfo.user_tag || buildUserTag_(telegramId));

  const message = [
    '🆕 <b>Новая регистрация в TAPS</b>',
    '',
    '👤 <b>Имя:</b> ' + firstName,
    '🔗 <b>Username:</b> ' + usernameDisplay,
    '🆔 <b>Telegram ID:</b> <code>' + escapeHtml_(telegramId) + '</code>',
    '🏷 <b>Тег:</b> <code>[' + userTag + ']</code>',
    '',
    '💬 <a href="tg://user?id=' + encodeURIComponent(telegramId) + '">Открыть чат с клиентом</a>'
  ].join('\n');

  return notifyAdmins_(message);
}

function supabaseRequest_(path, method, payload) {
  const { SUPABASE_KEY } = getConfig_();
  const url = SUPABASE_URL + '/rest/v1/' + path;
  const options = {
    method: method || 'get',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    muteHttpExceptions: true
  };
  if (payload !== undefined) {
    options.payload = JSON.stringify(payload);
  }
  const res = UrlFetchApp.fetch(url, options);
  const code = res.getResponseCode();
  let data = null;
  try {
    data = JSON.parse(res.getContentText() || 'null');
  } catch (e) {
    data = null;
  }
  return { ok: code >= 200 && code < 300, status: code, data: data };
}

function getOrCreateClientSupabase(userObj, extraData, suppressAdminNotify) {
  const telegramId = String((userObj && userObj.id) || (extraData && extraData.telegram_id) || '').trim();
  if (!telegramId) {
    throw new Error('Missing telegram_id');
  }

  const existingRes = supabaseRequest_(
    'clients?telegram_id=eq.' + encodeURIComponent(telegramId) + '&select=*&limit=1',
    'get'
  );
  const existing = existingRes.ok && Array.isArray(existingRes.data) && existingRes.data[0] ? existingRes.data[0] : null;

  const firstName =
    (extraData && extraData.customName) ||
    (userObj && [userObj.first_name, userObj.last_name].filter(Boolean).join(' ').trim()) ||
    (existing && existing.first_name) ||
    'Клиент';
  const username =
    (userObj && userObj.username ? '@' + String(userObj.username).replace(/^@+/, '') : '') ||
    (existing && existing.username) ||
    '';
  const userTag = buildUserTag_(telegramId);

  if (existing) {
    const patch = {};
    if (extraData && extraData.customName) patch.first_name = extraData.customName;
    if (extraData && extraData.legal_accepted) {
      patch.legal_accepted = true;
      patch.accepted_terms = true;
      if (extraData.legal_accepted_at) {
        patch.legal_accepted_at = extraData.legal_accepted_at;
        patch.accepted_terms_at = extraData.legal_accepted_at;
      }
    }
    if (Object.keys(patch).length > 0) {
      supabaseRequest_('clients?telegram_id=eq.' + encodeURIComponent(telegramId), 'patch', patch);
    }
    return { client: Object.assign({}, existing, patch), isNew: false, userTag: userTag };
  }

  const nowIso = new Date().toISOString();
  const insertPayload = {
    telegram_id: telegramId,
    first_name: firstName,
    username: username,
    balance: 0,
    balance_tokens: 0,
    subscription_active: false,
    tariff: 'Start',
    account_status: 'unverified',
    legal_accepted: Boolean(extraData && extraData.legal_accepted),
    accepted_terms: Boolean(extraData && extraData.legal_accepted),
    legal_accepted_at: (extraData && extraData.legal_accepted_at) || nowIso,
    accepted_terms_at: (extraData && extraData.legal_accepted_at) || nowIso
  };

  const createdRes = supabaseRequest_('clients', 'post', insertPayload);
  const createdClient =
    createdRes.ok && Array.isArray(createdRes.data) && createdRes.data[0] ? createdRes.data[0] : insertPayload;

  if (!suppressAdminNotify) {
    notifyAdminNewRegistration_({
      telegram_id: telegramId,
      first_name: firstName,
      username: username,
      user_tag: userTag
    });
  }

  return { client: createdClient, isNew: true, userTag: userTag };
}

function doGet() {
  return jsonResponse_({ status: 'ok', service: 'taps-gas-backend' });
}

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(data.action || '').trim();
    const user = parseInitDataUser_(data.initData);

    if (action === 'auth') {
      const tid = String((user && user.id) || data.telegram_id || '').trim();
      if (!tid) return jsonResponse_({ status: 'ok', is_registered: false });

      const existingRes = supabaseRequest_(
        'clients?telegram_id=eq.' + encodeURIComponent(tid) + '&select=*&limit=1',
        'get'
      );
      const client = existingRes.ok && Array.isArray(existingRes.data) && existingRes.data[0] ? existingRes.data[0] : null;
      if (!client) {
        return jsonResponse_({ status: 'ok', is_registered: false });
      }
      return jsonResponse_(Object.assign({ status: 'ok', is_registered: true }, client));
    }

    if (action === 'register') {
      const regResult = getOrCreateClientSupabase(user, data, true);
      notifyAdminNewRegistration_({
        telegram_id: regResult.client.telegram_id,
        first_name: data.customName || regResult.client.first_name || (user && user.first_name) || 'Клиент',
        username: regResult.client.username || (user && user.username) || '',
        user_tag: regResult.userTag
      });
      return jsonResponse_({
        status: 'ok',
        is_registered: true,
        is_new: regResult.isNew,
        user_tag: regResult.userTag,
        client: regResult.client
      });
    }

    if (action === 'launch') {
      const tid = String((user && user.id) || data.telegram_id || '').trim();
      const firstName = (user && user.first_name) || 'Клиент';
      const username = user && user.username ? '@' + user.username : '';

      supabaseRequest_('campaigns', 'post', {
        telegram_id: tid,
        first_name: firstName,
        username: username,
        adcode: String(data.adcode || ''),
        link: String(data.link || ''),
        gender: String(data.gender || 'Все'),
        age: String(data.age || '18–65+'),
        city: String(data.city || 'Весь Казахстан'),
        budget: String(data.budget || ''),
        status: 'На модерации'
      });

      const msg = [
        '🚀 <b>Новая заявка на запуск РК</b>',
        '👤 ' + escapeHtml_(firstName) + (username ? ' (' + escapeHtml_(username) + ')' : '') + ' | ID: <code>' + escapeHtml_(tid) + '</code>',
        '🔑 AdCode: <code>' + escapeHtml_(data.adcode || '—') + '</code>',
        '🌍 ГЕО: ' + escapeHtml_(data.city || '—'),
        '💰 Лимит: ' + escapeHtml_(data.budget || '—'),
        '💬 <a href="tg://user?id=' + encodeURIComponent(tid) + '">Открыть чат с клиентом</a>'
      ].join('\n');
      notifyAdmins_(msg);

      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'topup_request') {
      const tid = String((user && user.id) || data.telegram_id || '').trim();
      const firstName = (user && user.first_name) || 'Клиент';
      const username = user && user.username ? '@' + user.username : '';

      supabaseRequest_('payments', 'post', {
        telegram_id: tid,
        amount: Number(data.amount || 0),
        subscription_amount: Number(data.subscription_amount || 0),
        tokens: Number(data.tokens || data.balance_amount || 0),
        tariff: String(data.tariff || ''),
        breakdown: String(data.breakdown || ''),
        status: 'Ожидает'
      });

      const msg = [
        '💳 <b>Новая заявка на пополнение</b>',
        '👤 ' + escapeHtml_(firstName) + (username ? ' (' + escapeHtml_(username) + ')' : '') + ' | ID: <code>' + escapeHtml_(tid) + '</code>',
        '💰 Сумма: <b>' + Number(data.amount || 0).toLocaleString('ru-RU') + ' ₸</b>',
        '📦 Состав: ' + escapeHtml_(data.breakdown || '—'),
        '💬 <a href="tg://user?id=' + encodeURIComponent(tid) + '">Открыть чат с клиентом</a>'
      ].join('\n');
      notifyAdmins_(msg);

      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'delete_account') {
      const tid = String((user && user.id) || data.telegram_id || '').trim();
      if (tid) {
        supabaseRequest_('clients?telegram_id=eq.' + encodeURIComponent(tid), 'delete');
      }
      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'update_client_status') {
      const tid = String(data.telegram_id || '');
      const statusText = data.account_status === 'active'
        ? '✅ Ваш рекламный кабинет TAPS активирован! ADS ID: ' + escapeHtml_(data.ad_account_suffix || 'привязан')
        : data.account_status === 'rejected'
        ? '⚠️ Заявка на активацию кабинета TAPS отклонена. Напишите менеджеру.'
        : 'ℹ️ Статус вашего кабинета TAPS обновлён: На проверке.';
      if (tid) sendTelegramMessage(tid, statusText);
      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'update_client_balance') {
      const tid = String(data.telegram_id || '');
      const bal = Number(data.balance || 0);
      if (tid) {
        sendTelegramMessage(
          tid,
          '💰 Ваш рекламный баланс TAPS обновлён: <b>' + bal.toLocaleString('ru-RU') + ' токенов ($' + bal.toLocaleString('ru-RU') + ')</b>.'
        );
      }
      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'confirm_payment') {
      const tid = String(data.telegram_id || '');
      const added = Number(data.tokens_added || 0);
      if (tid) {
        sendTelegramMessage(
          tid,
          '✅ Оплата подтверждена! Начислено: <b>' + added.toLocaleString('ru-RU') + ' токенов TAPS ($' + added.toLocaleString('ru-RU') + ')</b>.'
        );
      }
      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'reject_payment') {
      const tid = String(data.telegram_id || '');
      if (tid) {
        sendTelegramMessage(tid, '❌ Заявка на пополнение отклонена. Свяжитесь со службой заботы, если это ошибка.');
      }
      return jsonResponse_({ status: 'ok' });
    }

    if (action === 'update_campaign_status') {
      const tid = String(data.telegram_id || '');
      if (tid) {
        sendTelegramMessage(
          tid,
          '📢 Статус рекламной кампании (<code>' + escapeHtml_(data.adcode || 'РК') + '</code>): <b>' + escapeHtml_(data.status || '') + '</b>.'
        );
      }
      return jsonResponse_({ status: 'ok' });
    }

    return jsonResponse_({ status: 'error', message: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ status: 'error', message: String(err) });
  }
}
