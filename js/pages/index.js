import { loadComponents } from '../core/component-loader.js';
import { getTokenPriceKzt, MIN_DAILY_TOKEN_BUDGET, MIN_TOKEN_TOPUP, TELEGRAM_SUPPORT_URL } from '../core/config.js';
import { enableAutoAnimate, getInitData, getTelegramUser, initTelegramWebApp, refreshLucideIcons, triggerHaptic } from '../core/telegram.js';
import { postAppsScript } from '../services/api.js';
import { checkCloudRegistered, isUserRegisteredLocally, markUserRegistered } from '../services/auth.js';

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
      <p><b>1. Единица расчёта.</b> 1 токен TAPS = $1 чистого рекламного бюджета в аукционе Meta (актуальная цена: ${getTokenPriceKzt()} ₸/токен). В стоимость токена уже включены сервисный и инфраструктурный сбор платформы, международный рекламный шлюз, банковский эквайринг и защита от колебаний курса. Стоимость запуска 1 РК на 30 дней — от 15 000 ₸. Минимальный дневной лимит — от ${MIN_DAILY_TOKEN_BUDGET} токенов/день ($${MIN_DAILY_TOKEN_BUDGET}), минимальное пополнение рекламного баланса — от ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP} = 7 дней открутки).</p>
      <p><b>2. Невозвратность и заморозка.</b> Списанные в запущенные рекламные кампании токены возврату не подлежат. При окончании срока действия подписки свободный остаток токенов не сгорает, а сохраняется на балансе до её продления.</p>
      <p><b>3. Документы для ИП и ТОО.</b> Выставление счёта и оформление АВР/ЭСФ доступны при пополнении рекламного баланса от 200 000 ₸ (без учёта стоимости подписки).</p>
    `
  }
};

const I18N_INDEX = {
  ru: {
    support_btn: 'Поддержка',
    hero_title_1: 'Запуск таргета в Instagram в один тап.',
    hero_title_2: 'На наших кабинетах и без таргетологов.',
    hero_sub: 'Экономьте до <span class="font-semibold text-[#0A0A0B]">300 000 ₸/мес</span> на услугах таргетолога и направляйте этот бюджет напрямую в рекламу.',
    agent_online: 'ИИ-агент онлайн',
    agent_badge: 'Забирает рутину вместо вас',
    badge_token: '1 токен TAPS = $1 бюджета',
    badge_white: 'Только белые ниши',
    stat_1_val: '2 минуты',
    stat_1_lbl: 'настройка',
    stat_2_val: '24–48 ч',
    stat_2_lbl: 'запуск РК',
    stat_3_val: 'В тенге',
    cta_main: 'Запустить рекламу через Telegram',
    cta_sub: 'Авторизация в 1 клик • Без пароля от Instagram',
    how_title: 'Как устроен сервис',
    how_badge: 'Прозрачная модель',
    how_desc: '<span class="font-semibold text-[#0A0A0B]">TAPS</span> — платформа автоматического запуска рекламы. Вы получаете тот же официальный таргет, что и через таргетолога или самостоятельную настройку, но без сложностей с кабинетами и валютными картами.',
    zone_taps_title: 'Зона TAPS',
    zone_taps_desc: 'Технический запуск, показы и замена кабинета при блокировке.',
    zone_client_title: 'Ваша зона',
    zone_client_desc: 'Оффер, обработка заявок в WhatsApp и продажи клиентам.',
    preview_title: 'Как выглядит ваша реклама',
    preview_ava: 'Ваш',
    preview_sponsored: 'Реклама • В соавторстве',
    preview_post_tag: 'Ваш пост или Reels',
    preview_post_text: 'Показывается целевой аудитории вашего города',
    preview_cta: 'Написать в WhatsApp / Перейти на сайт',
    cmp_title: 'Сравнение в цифрах',
    cmp_badge: 'Выгода до 300 000 ₸',
    cmp_row1_lbl: 'Ведение в месяц:',
    cmp_row1_old: '150–300 тыс. ₸',
    cmp_row1_new: 'от 15 000 ₸',
    cmp_row2_lbl: 'При блокировке РК:',
    cmp_row2_new: 'Переносим на резервный кабинет',
    cmp_row2_sub: 'Ваши личные карты и аккаунт не страдают',
    cmp_row3_lbl: 'Оплата и документы:',
    cmp_row3_new: 'В ₸ • Kaspi / АВР / ЭСФ',
    steps_title: 'Этапы запуска рекламы',
    step1_title: 'Вход в кабинет в один тап',
    step1_desc: 'Авторизуетесь через Telegram за секунду — без логинов и паролей.',
    step2_title: 'Выбор тарифа и пополнение в ₸',
    step2_desc: 'Оплачиваете запуск РК (от 15 000 ₸) и рекламные токены через Kaspi Pay (1 токен TAPS = $1).',
    step3_title: 'Параметры кампании и код поста',
    step3_desc: 'Вставляете код публикации, выбираете города Казахстана, возраст и ссылку на WhatsApp.',
    step4_title: 'Модерация и старт трафика',
    step4_desc: 'Запуск кампании в течение 24–48 часов после проверки заявки.',
    tariffs_title: 'Тарифы подписки',
    tariffs_swipe: 'Листайте влево →',
    promo_december: '<span class="font-semibold text-[#1877F2]">Акция до конца декабря:</span> годовой клубный доступ (обычно 20 000 ₸) идёт в подарок ко всем тарифам.',
    tariff_note_budget: `<span class="font-semibold text-[#0A0A0B]">Обратите внимание:</span> стоимость запуска 1 рекламной кампании на 30 дней — от 15 000 ₸. <span class="font-medium text-[#0A0A0B]">Рекламный баланс пополняется отдельно от ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP} = 7 дней от $${MIN_DAILY_TOKEN_BUDGET}/день, актуальная цена: ${getTokenPriceKzt()} ₸/токен):</span> 1 токен TAPS = $1 чистого рекламного бюджета в аукционе Meta. В стоимость токена уже включены сервисный и инфраструктурный сбор платформы, международный рекламный шлюз, банковский эквайринг и защита от колебаний курса.`,
    club_gift: 'Клуб в подарок',
    per_month: ' / мес',
    t1_f1: '• 1 рекламная кампания',
    t1_f2: '• 1 креатив внутри',
    t1_f3: `• + баланс от ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP})`,
    btn_choose_start: 'Выбрать Start',
    t2_f1: '• 3 рекламные кампании',
    t2_f2: '• До 2 креативов в каждой',
    t2_f3: '• Выгода 18 000 ₸ в месяц',
    btn_choose_optimal: 'Выбрать Optimal',
    t3_f1: '• 6 рекламных кампаний',
    t3_f2: '• По 2 креатива в каждой',
    t3_f3: '• Выгода 45 000 ₸ в месяц',
    btn_choose_scale: 'Выбрать Scale',
    calc_title: 'Собрать свой тариф',
    calc_subtitle: 'Услуга запуска кампаний (без учёта бюджета)',
    calc_badge: 'Калькулятор',
    calc_camp_lbl: 'Рекламные кампании',
    calc_camp_sub: '15 000 ₸/мес за 1 РК (1 креатив включён)',
    calc_creo_lbl: 'Всего креативов',
    calc_creo_sub: 'Доп. креатив внутри РК: +4 000 ₸',
    calc_total_lbl: 'Услуга запуска за месяц',
    calc_cta: 'Оформить →',
    calc_budget_foot: `+ рекламный баланс (1 токен TAPS = $1 бюджета в Meta) пополняется отдельно в кабинете от ${MIN_TOKEN_TOPUP} токенов ($${MIN_TOKEN_TOPUP}).`,
    faq_heading: 'Вопросы и ответы',
    faq1_q: 'Входит ли рекламный бюджет в стоимость тарифа?',
    faq1_a: `Нет. Запуск 1 рекламной кампании на 30 дней стоит от 15 000 ₸ (платформа и техническое сопровождение). Рекламный баланс для показов в Meta Ads пополняется отдельно в токенах TAPS от ${MIN_TOKEN_TOPUP} шт. (7 дней по $${MIN_DAILY_TOKEN_BUDGET}/день). 1 токен TAPS = $1 чистого рекламного бюджета в аукционе Meta. В стоимость токена уже включены сервисный и инфраструктурный сбор платформы, международный рекламный шлюз, банковский эквайринг и защита от колебаний курса.`,
    faq2_q: 'Что происходит при блокировке рекламного кабинета?',
    faq2_a: 'Риск блокировки существует в любой рекламной системе, но в этом случае мы оперативно переключаем вашу кампанию на другой резервный кабинет. Ваши личные карты и аккаунт Instagram при этом не затрагиваются.',
    faq3_q: 'Нужен ли пароль от Instagram?',
    faq3_a: 'Нет. Запуск идёт через официальный партнёрский код публикации без передачи паролей.',
    faq4_q: 'Сгорают ли токены после окончания подписки?',
    faq4_a: 'Нет, остаток токенов сохраняется на балансе до продления подписки. Обратный вывод в тенге не осуществляется.',
    faq5_q: 'Предоставляете ли документы для ИП и ТОО?',
    faq5_a: 'Да, выставляем счёт, АВР и ЭСФ при пополнении рекламного баланса от 200 000 ₸.',
    legal_ip: 'ИП «ҚҰСАЙЫНОВ» • ИИН 990625301378',
    legal_bin: '• ИИН / БИН: <span class="font-mono text-[#0A0A0B]">990625301378</span> • КБе: 19',
    legal_addr: '• Юр. адрес: Алматинская обл., Талгарский р-н, с. Еламан, ул. Нурпейіс, 4/1',
    legal_bank: '• Банк: АО «Kaspi Bank» • БИК: CASPKZKA',
    legal_iban: '• Счёт (IBAN): <span class="font-mono text-[#0A0A0B]">KZ52722S000015674591</span>',
    docs_heading: 'Правовая документация:',
    doc_1: '1. Договор публичной оферты',
    doc_2: '2. Политика конфиденциальности',
    doc_3: '3. Политика обработки персональных данных',
    doc_4: '4. Правила использования токенов и невозврата',
    footer_copy: '© 2026 TAPS by The Ali Agency. Сервис оказывает услуги технического размещения и показа рекламных объявлений.'
  },
  kz: {
    support_btn: 'Қолдау қызметі',
    hero_title_1: 'Instagram-да таргетті бір таппен іске қосыңыз.',
    hero_title_2: 'Біздің кабинеттерде және таргетологсыз.',
    hero_sub: 'Таргетолог қызметінен айына <span class="font-semibold text-[#0A0A0B]">300 000 ₸</span> дейін үнемдеп, бұл бюджетті тікелей жарнамаға бағыттаңыз.',
    agent_online: 'ЖИ-агент онлайн',
    agent_badge: 'Барлық баптауды өзі атқарады',
    badge_token: '1 токен TAPS = $1 бюджет',
    badge_white: 'Тек рұқсат етілген нишалар',
    stat_1_val: '2 минут',
    stat_1_lbl: 'баптау',
    stat_2_val: '24–48 сағ',
    stat_2_lbl: 'іске қосу',
    stat_3_val: 'Теңгемен',
    cta_main: 'Telegram арқылы жарнама қосу',
    cta_sub: '1 рет басу арқылы кіру • Instagram құпиясөзінсіз',
    how_title: 'Сервис қалай жұмыс істейді',
    how_badge: 'Ашық жүйе',
    how_desc: '<span class="font-semibold text-[#0A0A0B]">TAPS</span> — жарнаманы автоматты іске қосу платформасы. Сіз таргетолог арқылы немесе өзіңіз қосқандай ресми таргет аласыз, бірақ кабинеттер мен шетелдік карталардың қиындықтарынсыз.',
    zone_taps_title: 'TAPS жауапкершілігі',
    zone_taps_desc: 'Техникалық іске қосу, көрсетілім және бұғаттау кезінде кабинетті ауыстыру.',
    zone_client_title: 'Сіздің аймағыңыз',
    zone_client_desc: 'Ұсыныс (оффер), WhatsApp-тағы өтінімдерді өңдеу және сату.',
    preview_title: 'Жарнамаңыз қалай көрінеді',
    preview_ava: 'Сіздің',
    preview_sponsored: 'Жарнама • Бірлескен жарияланым',
    preview_post_tag: 'Сіздің пост немесе Reels',
    preview_post_text: 'Қалаңыздағы мақсатты аудиторияға көрсетіледі',
    preview_cta: 'WhatsApp-қа жазу / Сайтқа өту',
    cmp_title: 'Сандармен салыстыру',
    cmp_badge: '300 000 ₸ дейін үнем',
    cmp_row1_lbl: 'Айлық жүргізу құны:',
    cmp_row1_old: '150–300 мың ₸',
    cmp_row1_new: '15 000 ₸ бастап',
    cmp_row2_lbl: 'Кабинет бұғатталса:',
    cmp_row2_new: 'Резервтік кабинетке ауыстырамыз',
    cmp_row2_sub: 'Жеке карталарыңыз бен аккаунтыңыз зардап шекпейді',
    cmp_row3_lbl: 'Төлем және құжаттар:',
    cmp_row3_new: 'Теңгемен • Kaspi / АВР / ЭСФ',
    steps_title: 'Жарнаманы іске қосу кезеңдері',
    step1_title: 'Кабинетке бір таппен кіру',
    step1_desc: 'Telegram арқылы 1 секундта тіркелесіз — логин мен құпиясөзсіз.',
    step2_title: 'Тариф таңдау және ₸ толықтыру',
    step2_desc: 'ЖК іске қосуды (15 000 ₸ бастап) және жарнама токендерін Kaspi Pay арқылы төлейсіз (1 токен TAPS = $1).',
    step3_title: 'Кампания параметрлері мен пост коды',
    step3_desc: 'Жарияланым кодын, Қазақстан қалаларын, жас аралығын және WhatsApp сілтемесін енгізесіз.',
    step4_title: 'Модерация және трафик басталуы',
    step4_desc: 'Өтінім тексерілген соң 24–48 сағат ішінде жарнама іске қосылады.',
    tariffs_title: 'Жазылым тарифтері',
    tariffs_swipe: 'Солға жылжытыңыз →',
    promo_december: '<span class="font-semibold text-[#1877F2]">Желтоқсан соңына дейін акция:</span> жылдық клубтық мәртебе (әдетте 20 000 ₸) барлық тарифтерге сыйлыққа беріледі.',
    tariff_note_budget: `<span class="font-semibold text-[#0A0A0B]">Назар аударыңыз:</span> 30 күнге 1 жарнамалық кампанияны іске қосу құны — 15 000 ₸ бастап. <span class="font-medium text-[#0A0A0B]">Жарнама балансы бөлек ${MIN_TOKEN_TOPUP} токеннен бастап (күніне $${MIN_DAILY_TOKEN_BUDGET} есебімен 7 күн, өзекті бағасы: ${getTokenPriceKzt()} ₸/токен) толықтырылады:</span> 1 TAPS токені = Meta аукционындағы $1 таза жарнама бюджеті. Токен құнына платформаның сервистік және инфрақұрылымдық алымы, халықаралық жарнама шлюзі, банк эквайрингі және бағам ауытқуынан қорғау кіреді.`,
    club_gift: 'Клуб сыйлыққа',
    per_month: ' / ай',
    t1_f1: '• 1 жарнамалық кампания',
    t1_f2: '• Ішінде 1 креатив',
    t1_f3: `• + ${MIN_TOKEN_TOPUP} токеннен ($${MIN_TOKEN_TOPUP}) баланс`,
    btn_choose_start: 'Start таңдау',
    t2_f1: '• 3 жарнамалық кампания',
    t2_f2: '• Әрқайсысында 2 креативке дейін',
    t2_f3: '• Айына 18 000 ₸ үнем',
    btn_choose_optimal: 'Optimal таңдау',
    t3_f1: '• 6 жарнамалық кампания',
    t3_f2: '• Әрқайсысында 2 креативтен',
    t3_f3: '• Айына 45 000 ₸ үнем',
    btn_choose_scale: 'Scale таңдау',
    calc_title: 'Өз тарифіңізді жинау',
    calc_subtitle: 'Іске қосу қызметі (жарнама бюджетінсіз)',
    calc_badge: 'Калькулятор',
    calc_camp_lbl: 'Жарнамалық кампаниялар',
    calc_camp_sub: '1 ЖК үшін 15 000 ₸/ай (1 креатив кіреді)',
    calc_creo_lbl: 'Барлық креативтер саны',
    calc_creo_sub: 'Қосымша креатив: +4 000 ₸',
    calc_total_lbl: 'Айлық іске қосу қызметі',
    calc_cta: 'Рәсімдеу →',
    calc_budget_foot: `+ жарнама балансы (1 токен TAPS = $1 Meta бюджеті) кабинетте ${MIN_TOKEN_TOPUP} токеннен ($${MIN_TOKEN_TOPUP}) бөлек толықтырылады.`,
    faq_heading: 'Жиі қойылатын сұрақтар',
    faq1_q: 'Жарнама бюджеті тариф құнына кіре ме?',
    faq1_a: `Жоқ. 30 күнге 1 кампанияны іске қосу және сүйемелдеу құны — 15 000 ₸ бастап. Meta Ads көрсетілім балансы бөлек TAPS токендерімен ${MIN_TOKEN_TOPUP} данадан бастап (күніне $${MIN_DAILY_TOKEN_BUDGET}-дан 7 күн) толықтырылады. 1 TAPS токені = Meta аукционындағы $1 таза жарнама бюджеті. Токен құнына платформаның сервистік және инфрақұрылымдық алымы, халықаралық жарнама шлюзі, банк эквайрингі және бағам ауытқуынан қорғау кіреді.`,
    faq2_q: 'Жарнама кабинеті бұғатталса не болады?',
    faq2_a: 'Бұғаттау тәуекелі кез келген жарнама жүйесінде бар, бірақ мұндай жағдайда біз кампанияңызды жедел түрде басқа резервтік кабинетке ауыстырамыз. Жеке карталарыңыз бен Instagram аккаунтыңыз зардап шекпейді.',
    faq3_q: 'Instagram құпиясөзін беру керек пе?',
    faq3_a: 'Жоқ. Жарнама құпиясөздерді бермей-ақ жарияланымның ресми серіктестік коды арқылы қосылады.',
    faq4_q: 'Жазылым аяқталған соң токендер күйіп кете ме?',
    faq4_a: 'Жоқ, қалған токендер жазылымды ұзартқанға дейін баланста сақталады. Теңгеге кері қайтару қарастырылмаған.',
    faq5_q: 'ЖК (ИП) және ЖШС (ТОО) үшін құжаттар бересіздер ме?',
    faq5_a: 'Иә, жарнама балансын 200 000 ₸ бастап толықтырған кезде төлем шотын, АВР және ЭСФ рәсімдейміз.',
    legal_ip: 'ЖК «ҚҰСАЙЫНОВ» • ЖСН 990625301378',
    legal_bin: '• ЖСН / БСН: <span class="font-mono text-[#0A0A0B]">990625301378</span> • КБе: 19',
    legal_addr: '• Заңды мекенжайы: Алматы обл., Талғар ауд., Еламан а., Нұрпейіс к-сі, 4/1',
    legal_bank: '• Банк: «Kaspi Bank» АҚ • БСК: CASPKZKA',
    legal_iban: '• Есепшот (IBAN): <span class="font-mono text-[#0A0A0B]">KZ52722S000015674591</span>',
    docs_heading: 'Құқықтық құжаттама:',
    doc_1: '1. Жария оферта шарты',
    doc_2: '2. Құпиялылық саясаты',
    doc_3: '3. Дербес деректерді өңдеу саясаты',
    doc_4: '4. Токендерді пайдалану және қайтармау ережелері',
    footer_copy: '© 2026 TAPS by The Ali Agency. Сервис жарнамалық материалдарды техникалық орналастыру және көрсету қызметтерін көрсетеді.'
  }
};

let currentLang = localStorage.getItem('taps_lang') || 'ru';
let customCamp = 1;
let customCreo = 1;

function registerIndexGlobals() {
  window.openLegalModal = function (docKey) {
    const modal = document.getElementById('legal-modal');
    const titleEl = document.getElementById('legal-modal-title');
    const bodyEl = document.getElementById('legal-modal-body');
    if (!modal || !LEGAL_DOCS[docKey]) return;

    triggerHaptic('light');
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
    triggerHaptic('light');
    const isHidden = answer.classList.contains('hidden');
    answer.classList.toggle('hidden');
    if (icon) {
      icon.innerText = isHidden ? '−' : '+';
      icon.classList.toggle('bg-[#1877F2]', isHidden);
      icon.classList.toggle('text-white', isHidden);
      icon.classList.toggle('bg-slate-100', !isHidden);
      icon.classList.toggle('text-[#64748B]', !isHidden);
    }
  };

  window.setSiteLang = function (lang) {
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

    const dict = I18N_INDEX[currentLang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.innerHTML = dict[key];
    });

    window.stepCustomTariff('refresh', 0);
    refreshLucideIcons();
  };

  window.updateTariffDots = function () {
    const el = document.getElementById('tariffs-carousel');
    if (!el) return;
    const idx = Math.round(el.scrollLeft / (el.clientWidth * 0.8));
    [0, 1, 2].forEach((i) => {
      const dot = document.getElementById('tdot-' + i);
      if (dot) {
        dot.className =
          i === idx
            ? 'w-4 h-1.5 rounded-full bg-[#1877F2] transition-all'
            : 'w-1.5 h-1.5 rounded-full bg-slate-300 transition-all';
      }
    });
  };

  window.stepCustomTariff = function (type, delta) {
    if (type !== 'refresh') triggerHaptic('light');
    if (type === 'camp') {
      customCamp = Math.max(1, Math.min(30, customCamp + delta));
      if (customCreo < customCamp) customCreo = customCamp;
    } else if (type === 'creo') {
      customCreo = Math.max(customCamp, Math.min(60, customCreo + delta));
    }

    const extraCreo = Math.max(0, customCreo - customCamp);
    const total = customCamp * 15000 + extraCreo * 4000;

    document.getElementById('calc-camp-num').innerText = String(customCamp);
    document.getElementById('calc-creo-num').innerText = String(customCreo);
    document.getElementById('calc-total').innerText = `${total.toLocaleString('ru-RU')} ₸`;
    document.getElementById('calc-sub').innerText =
      currentLang === 'kz' ? `${customCamp} ЖК • ${customCreo} креат.` : `${customCamp} РК • ${customCreo} креат.`;

    const hintEl = document.getElementById('calc-bundle-hint');

    if (customCamp === 3 && customCreo <= 6 && total > 39000) {
      hintEl.classList.remove('hidden');
      hintEl.innerHTML =
        currentLang === 'kz'
          ? `Дайын <b>Optimal (39 000 ₸)</b> пакетін алған тиімдірек (3 ЖК және 6 креативке дейін) — үнем ${(total - 39000).toLocaleString('ru-RU')} ₸.`
          : `Выгоднее взять готовый пакет <b>Optimal за 39 000 ₸</b> (3 РК и до 6 креативов) — экономия ${(total - 39000).toLocaleString('ru-RU')} ₸.`;
    } else if (customCamp === 6 && customCreo <= 12 && total > 69000) {
      hintEl.classList.remove('hidden');
      hintEl.innerHTML =
        currentLang === 'kz'
          ? `Дайын <b>Scale (69 000 ₸)</b> пакетін алған тиімдірек (6 ЖК және 12 креативке дейін) — үнем ${(total - 69000).toLocaleString('ru-RU')} ₸.`
          : `Выгоднее взять готовый пакет <b>Scale за 69 000 ₸</b> (6 РК и до 12 креативов) — экономия ${(total - 69000).toLocaleString('ru-RU')} ₸.`;
    } else if (customCamp > 6) {
      const scalePacks = Math.floor(customCamp / 6);
      const remCamp = customCamp % 6;
      const optPacks = remCamp >= 3 ? 1 : 0;
      const singleCamp = remCamp >= 3 ? remCamp - 3 : remCamp;
      const includedCreo = scalePacks * 12 + optPacks * 6 + singleCamp;
      const remExtraCreo = Math.max(0, customCreo - includedCreo);
      const comboPrice = scalePacks * 69000 + optPacks * 39000 + singleCamp * 15000 + remExtraCreo * 4000;

      if (comboPrice < total) {
        const parts = [];
        if (scalePacks > 0) parts.push(`${scalePacks}× Scale`);
        if (optPacks > 0) parts.push(`1× Optimal`);
        if (singleCamp > 0) parts.push(currentLang === 'kz' ? `${singleCamp} жеке ЖК` : `${singleCamp} РК поштучно`);
        hintEl.classList.remove('hidden');
        hintEl.innerHTML =
          currentLang === 'kz'
            ? `<b>${customCamp} ЖК</b> үшін <b>${parts.join(' + ')}</b> комбинациясы тиімдірек — барлығы <b>${comboPrice.toLocaleString('ru-RU')} ₸</b> (үнем ${(total - comboPrice).toLocaleString('ru-RU')} ₸).`
            : `Для <b>${customCamp} РК</b> выгоднее скомбинировать <b>${parts.join(' + ')}</b> за <b>${comboPrice.toLocaleString('ru-RU')} ₸</b> (экономия ${(total - comboPrice).toLocaleString('ru-RU')} ₸).`;
      } else {
        hintEl.classList.add('hidden');
      }
    } else {
      hintEl.classList.add('hidden');
    }

    const tgBtn = document.getElementById('calc-tg-btn');
    if (tgBtn) {
      const msg =
        currentLang === 'kz'
          ? encodeURIComponent(
              `Сәлеметсіз бе! TAPS жеке тарифін рәсімдегім келеді (іске қосу қызметі):\n` +
                `• Жарнамалық кампаниялар: ${customCamp}\n` +
                `• Креативтер: ${customCreo}\n` +
                `• Іске қосу құны: ${total.toLocaleString('ru-RU')} ₸/ай (баланс бөлек)`
            )
          : encodeURIComponent(
              `Здравствуйте! Хочу оформить индивидуальную сборку тарифа TAPS (услуга запуска):\n` +
                `• Рекламных кампаний: ${customCamp}\n` +
                `• Креативов: ${customCreo}\n` +
                `• Расчёт за запуск: ${total.toLocaleString('ru-RU')} ₸/мес (баланс отдельно)`
            );
      tgBtn.href = `${TELEGRAM_SUPPORT_URL}?text=${msg}`;
    }
  };
}

async function bootIndexPage() {
  initTelegramWebApp('#F6F8FB', '#F6F8FB');

  try {
    await loadComponents();
    registerIndexGlobals();
    window.setSiteLang(currentLang);
    refreshLucideIcons();
    enableAutoAnimate(['#faq-accordion-list']);

    const user = getTelegramUser();
    const userId = user ? user.id : null;

    const badgeEl = document.getElementById('ob-tg-badge');
    if (badgeEl && user) {
      badgeEl.innerText = `ID: ${user.id}`;
    }

    if (isUserRegisteredLocally(userId)) {
      window.location.replace('cabinet.html');
      return;
    }

    checkCloudRegistered(() => {
      if (userId) localStorage.setItem('taps_reg_' + userId, '1');
      window.location.replace('cabinet.html');
    });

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

    const initData = getInitData();
    if (initData) {
      try {
        const data = await postAppsScript({ action: 'auth', initData });
        if (data && data.status === 'ok' && data.is_registered) {
          markUserRegistered(userId);
          window.location.replace('cabinet.html');
        }
      } catch (e) {
        console.error(e);
      }
    }
  } catch (err) {
    console.error('Index init error:', err);
  }
}

document.addEventListener('DOMContentLoaded', bootIndexPage);
