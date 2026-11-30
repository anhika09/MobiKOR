// ==========================================================================
// MobiKOR — клієнт Supabase Auth (вхід, сесія). Потрібен supabase-js (UMD).
// Сесія зберігається в localStorage під ключем 'mobikor-auth' і оновлюється
// автоматично. Підключається лише там, де потрібна авторизація:
// account.html і checkout.html.
// ==========================================================================
(function () {
  var cfg = window.MobiKORCatalog && window.MobiKORCatalog.config;
  if (!cfg || !window.supabase || !window.supabase.createClient) {
    console.error(
      "Supabase Auth не ініціалізовано: бракує catalog-api.js або supabase-js.",
    );
    return;
  }

  var client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: {
      storageKey: "mobikor-auth",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true, // посилання з листа «скинути пароль»
    },
  });

  client.auth.onAuthStateChange(function () {
    // даємо supabase-js записати сесію, потім оновлюємо шапку
    setTimeout(function () {
      if (window.MobiKORSessionBadge) window.MobiKORSessionBadge.refresh();
    }, 0);
  });

  // Повідомлення Supabase Auth → зрозуміла українська
  function translateError(error) {
    var msg = (error && error.message) || "";
    var map = [
      [/invalid login credentials/i, "Невірний email або пароль."],
      [
        /email not confirmed/i,
        "Підтвердіть email за посиланням у листі, а потім увійдіть.",
      ],
      [
        /user already registered/i,
        "Користувач із таким email уже існує. Увійдіть або відновіть пароль.",
      ],
      [
        /password should be at least/i,
        "Пароль має містити щонайменше 8 символів.",
      ],
      [
        /weak password|password is known to be weak/i,
        "Пароль занадто простий. Додайте цифри й літери різного регістру.",
      ],
      [
        /rate limit|too many requests|security purposes/i,
        "Забагато спроб. Зачекайте хвилину й спробуйте ще раз.",
      ],
      [/unable to validate email|invalid email/i, "Перевірте формат email."],
      [/signups not allowed/i, "Реєстрацію тимчасово вимкнено."],
      [
        /same password|different from the old/i,
        "Новий пароль має відрізнятися від старого.",
      ],
      [
        /failed to fetch|network/i,
        "Немає з’єднання з сервером. Перевірте інтернет.",
      ],
    ];
    for (var i = 0; i < map.length; i++)
      if (map[i][0].test(msg)) return map[i][1];
    return msg || "Щось пішло не так. Спробуйте ще раз.";
  }

  window.MobiKORAuth = { client: client, translateError: translateError };
})();
