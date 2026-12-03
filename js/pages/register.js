import { loadComponents } from '../core/component-loader.js';
import { getTokenPriceKzt, MIN_DAILY_TOKEN_BUDGET, MIN_TOKEN_TOPUP } from '../core/config.js';
import { getInitData, getTelegramUser, initTelegramWebApp, refreshLucideIcons, triggerHaptic } from '../core/telegram.js';
import { postAppsScript } from '../services/api.js';
import { formatConsentTimestamp, markUserRegistered, saveLegalConsent } from '../services/auth.js';
import { persistLegalConsentToSupabase } from '../services/supabase.js';

const I18N_REG = {
  ru: {
    back_home: 'На главную',
    step_badge: 'Шаг 1 из 1 • Создание аккаунта',
    reg_title: 'Завершение регистрации',
    reg_subtitle: 'Проверьте данные профиля и подтвердите согласие с правилами платформы для входа в личный кабинет.',
    tg_account_lbl: 'Аккаунт Telegram',
    tg_detecting: 'Определение профиля...',
    tg_user_default: 'Пользователь Telegram',
    tg_guest: 'Гостевой вход (вне Telegram)',
    name_lbl: 'Ваше имя',
    name_placeholder: 'Введите ваше имя',
    agree_html: `Я принимаю условия <a href="legal.html?doc=offer" class="text-[#1877F2] underline">Договора публичной оферты</a>, <a href="legal.html?doc=privacy" class="text-[#1877F2] underline">Политики конфиденциальности</a>, <a href="legal.html?doc=pd" class="text-[#1877F2] underline">Политики обработки персональных данных</a> и <a href="legal.html?doc=tokens" class="text-[#1877F2] underline">Правил использования токенов и невозврата</a> (ИП «ҚҰСАЙЫНОВ», ИИН 990625301378).`,
    submit_btn: 'Создать кабинет и войти',
    submitting_btn: 'Создание кабинета...',
    alert_agree: 'Пожалуйста, подтвердите согласие с правилами и публичной офертой.',
    docs: {
      offer: {
        title: 'Договор публичной оферты',
        body: '<p>ИП «ҚҰСАЙЫНОВ» (ИИН/БИН 990625301378) предоставляет доступ к платформе TAPS by The Ali Agency для технического запуска и показа рекламных объявлений исключительно для белых ниш, разрешённых законодательством РК. Платформа отвечает за размещение и показы рекламы, а за конверсию в заявки и продажи отвечает рекламодатель.</p>'
      },
      privacy: {
        title: 'Политика конфиденциальности',
        body: '<p>Платформа TAPS by The Ali Agency не запрашивает и не хранит пароли от Instagram и Facebook. Переданные ссылки и коды публикаций используются исключительно для запуска рекламных кампаний и оформления закрывающих документов.</p>'
      },
      pd: {
        title: 'Политика обработки персональных данных',
        body: '<p>В соответствии с Законом РК «О персональных данных и их защите», Пользователь даёт согласие на обработку Telegram ID, имени и платёжных данных для работы в личном кабинете и выставления счетов.</p>'
      },
      tokens: {
        title: 'Правила использования токенов и невозврата',
        body: `<p>1 токен TAPS = $1 чистого рекламного бюджета в аукционе Meta (актуальная цена: ${getTokenPriceKzt()} ₸/токен). В стоимость токена уже включены сервисный и инфраструктурный сбор платформы, международный рекламный шлюз, банковский эквайринг и защита от колебаний курса. Запуск 1 рекламной кампании на 30 дней — от 15 000 ₸. Минимальный дневной расход — ${MIN_DAILY_TOKEN_BUDGET} токенов/день ($${MIN_DAILY_TOKEN_BUDGET}), минимальное пополнение рекламного баланса — ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP} = 7 дней открутки). После запуска рекламы списанные токены возврату не подлежат; при истечении подписки свободный остаток сохраняется на балансе до её продления.</p>`
      }
    }
  },
  kz: {
    back_home: 'Басты бетке',
    step_badge: '1-қадам • Аккаунт ашу',
    reg_title: 'Тіркелуді аяқтау',
    reg_subtitle: 'Жеке кабинетке кіру үшін профиль деректерін тексеріп, платформа ережелерімен келісіміңізді растаңыз.',
    tg_account_lbl: 'Telegram аккаунты',
    tg_detecting: 'Профиль анықталуда...',
    tg_user_default: 'Telegram пайдаланушысы',
    tg_guest: 'Қонақ ретінде кіру (Telegram-нан тыс)',
    name_lbl: 'Сіздің есіміңіз',
    name_placeholder: 'Есіміңізді енгізіңіз',
    agree_html: `Мен <a href="legal.html?doc=offer" class="text-[#1877F2] underline">Жария оферта шартының</a>, <a href="legal.html?doc=privacy" class="text-[#1877F2] underline">Құпиялылық саясатының</a>, <a href="legal.html?doc=pd" class="text-[#1877F2] underline">Дербес деректерді өңдеу саясатының</a> және <a href="legal.html?doc=tokens" class="text-[#1877F2] underline">Токендерді пайдалану және қайтармау ережелерінің</a> талаптарын қабылдаймын (ЖК «ҚҰСАЙЫНОВ», ЖСН 990625301378).`,
    submit_btn: 'Кабинет ашу және кіру',
    submitting_btn: 'Кабинет ашылуда...',
    alert_agree: 'Платформа ережелерімен және жария офертамен келісіміңізді растаңыз.',
    docs: {
      offer: {
        title: 'Жария оферта шарты',
        body: '<p>ЖК «ҚҰСАЙЫНОВ» (ЖСН/БСН 990625301378) ҚР заңнамасымен рұқсат етілген ақ нишалар үшін жарнамалық хабарландыруларды техникалық іске қосу және көрсету мақсатында TAPS by The Ali Agency платформасына қолжетімділік береді. Платформа жарнаманы орналастыру мен көрсетуге, ал өтінімдер мен сатылым конверсиясына жарнама беруші жауап береді.</p>'
      },
      privacy: {
        title: 'Құпиялылық саясаты',
        body: '<p>TAPS by The Ali Agency платформасы Instagram және Facebook құпиясөздерін сұрамайды және сақтамайды. Берілген сілтемелер мен жарияланым кодтары тек жарнамалық кампанияларды іске қосу және жабу құжаттарын рәсімдеу үшін пайдаланылады.</p>'
      },
      pd: {
        title: 'Дербес деректерді өңдеу саясаты',
        body: '<p>ҚР «Дербес деректер және оларды қорғау туралы» Заңына сәйкес Пайдаланушы жеке кабинетте жұмыс істеу және төлем шоттарын шығару үшін Telegram ID, есімі және төлем деректерін өңдеуге келісім береді.</p>'
      },
      tokens: {
        title: 'Токендерді пайдалану және қайтармау ережелері',
        body: `<p>1 TAPS токені = Meta аукционындағы $1 таза жарнама бюджеті (өзекті бағасы: ${getTokenPriceKzt()} ₸/токен). Токен құнына платформаның сервистік және инфрақұрылымдық алымы, халықаралық жарнама шлюзі, банк эквайрингі және бағам ауытқуынан қорғау кіреді. 30 күнге 1 кампанияны іске қосу — 15 000 ₸ бастап. Ең аз күндік шығын — күніне ${MIN_DAILY_TOKEN_BUDGET} токен ($${MIN_DAILY_TOKEN_BUDGET}), жарнама балансын ең аз толықтыру — ${MIN_TOKEN_TOPUP} токен ($${MIN_TOKEN_TOPUP} = 7 күн). Жарнамаға жұмсалған токендер қайтарылмайды; жазылым аяқталғанда бос қалдық ұзартқанға дейін баланста сақталады.</p>`
      }
    }
  }
};

let currentLang = localStorage.getItem('taps_lang') || 'ru';

function registerGlobals() {
  window.setRegLang = function (lang) {
    currentLang = lang === 'kz' ? 'kz' : 'ru';
    localStorage.setItem('taps_lang', currentLang);
    document.documentElement.lang = currentLang === 'kz' ? 'kk' : 'ru';

    const btnRu = document.getElementById('lang-btn-ru');
    const btnKz = document.getElementById('lang-btn-kz');
    if (btnRu && btnKz) {
      btnRu.className =
        currentLang === 'ru'
          ? 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#1877F2] text-white shadow-sm transition-all duration-150 active:scale-[0.97]'
          : 'px-2.5 py-1 rounded-full text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] transition-all duration-150 active:scale-[0.97]';
      btnKz.className =
        currentLang === 'kz'
          ? 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#1877F2] text-white shadow-sm transition-all duration-150 active:scale-[0.97]'
          : 'px-2.5 py-1 rounded-full text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] transition-all duration-150 active:scale-[0.97]';
    }

    const dict = I18N_REG[currentLang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.innerText = dict[key];
    });

    const nameInput = document.getElementById('reg-name');
    if (nameInput) nameInput.placeholder = dict.name_placeholder;

    const agreeEl = document.getElementById('reg-agree-text');
    if (agreeEl) agreeEl.innerHTML = dict.agree_html;

    const submitLbl = document.getElementById('reg-submit-label');
    if (submitLbl) submitLbl.innerText = dict.submit_btn;
    refreshLucideIcons();
  };

  window.openDoc = function (key) {
    const doc = I18N_REG[currentLang].docs[key];
    if (!doc) return;
    triggerHaptic('light');
    document.getElementById('reg-modal-title').innerText = doc.title;
    document.getElementById('reg-modal-body').innerHTML = doc.body;
    document.getElementById('reg-modal').classList.remove('hidden');
  };

  window.closeDoc = function () {
    document.getElementById('reg-modal').classList.add('hidden');
  };
}

async function bootRegisterPage() {
  initTelegramWebApp('#F6F8FB', '#F6F8FB');

  try {
    await loadComponents();
    registerGlobals();
    window.setRegLang(currentLang);
    refreshLucideIcons();

    const user = getTelegramUser();
    const nameInput = document.getElementById('reg-name');
    const userPreview = document.getElementById('reg-tg-user');
    const idBadge = document.getElementById('reg-tg-id');
    const dict = I18N_REG[currentLang];

    if (user) {
      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
      userPreview.innerText = fullName || dict.tg_user_default;
      idBadge.innerText = `ID: ${user.id}`;
      if (fullName) nameInput.value = fullName;
    } else {
      userPreview.innerText = dict.tg_guest;
    }

    const consentCheckbox = document.getElementById('legal-consent-checkbox');
    const submitBtn = document.getElementById('reg-submit-btn');
    const syncConsentButtonState = () => {
      if (submitBtn && consentCheckbox) {
        submitBtn.disabled = !consentCheckbox.checked;
      }
    };
    if (consentCheckbox) {
      consentCheckbox.addEventListener('change', () => {
        triggerHaptic('light');
        syncConsentButtonState();
      });
      syncConsentButtonState();
    }

    const form = document.getElementById('register-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const activeDict = I18N_REG[currentLang];
        if (!consentCheckbox || !consentCheckbox.checked) {
          alert(activeDict.alert_agree);
          return;
        }
        triggerHaptic('success');

        const acceptedAtIso = new Date().toISOString();
        const acceptedAtLocal = formatConsentTimestamp(acceptedAtIso);

        const btn = document.getElementById('reg-submit-btn');
        btn.disabled = true;
        btn.innerHTML = `<span>${activeDict.submitting_btn}</span>`;

        const customName = nameInput.value.trim();

        saveLegalConsent(user ? user.id : null, acceptedAtIso);
        if (user) {
          localStorage.setItem(
            'taps_profile_' + user.id,
            JSON.stringify({
              name: customName || user.first_name,
              balance: 0,
              sub_active: false,
              legal_accepted: true,
              legal_accepted_at: acceptedAtIso
            })
          );
        }
        markUserRegistered(user ? user.id : null);

        const initData = getInitData();
        try {
          if (initData) {
            await postAppsScript({
              action: 'register',
              initData,
              customName,
              legal_accepted: true,
              legal_accepted_at: acceptedAtIso,
              legal_accepted_local: acceptedAtLocal,
              accepted_terms: true,
              accepted_terms_at: acceptedAtIso
            });
          }
          if (user && user.id) {
            await persistLegalConsentToSupabase(user.id, acceptedAtIso);
          }
        } catch (err) {
          console.error(err);
        }

        window.location.href = 'cabinet.html';
      });
    }
  } catch (err) {
    console.error('Register init error:', err);
  }
}

document.addEventListener('DOMContentLoaded', bootRegisterPage);
