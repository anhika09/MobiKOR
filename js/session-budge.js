// ==========================================================================
// MobiKOR — ім'я користувача в шапці замість «Увійти».
// Легкий скрипт без supabase-js: читає збережену сесію з localStorage
// (ключ 'mobikor-auth' задає js/auth.js). Підключається на всіх сторінках.
// ==========================================================================
(function () {
  var STORAGE_KEY = "mobikor-auth";
  var originals = new WeakMap();

  function readUser() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var session = JSON.parse(raw);
      var user =
        session &&
        (session.user ||
          (session.currentSession && session.currentSession.user));
      return user && user.id ? user : null;
    } catch (error) {
      return null;
    }
  }

  function displayName(user) {
    var meta = user.user_metadata || {};
    var name = String(meta.full_name || "")
      .trim()
      .split(/\s+/)[0];
    return name || "Кабінет";
  }

  // Змінюємо лише текстовий вузол «Увійти» всередині посилань на кабінет, іконку не чіпаємо
  function refresh() {
    var user = readUser();
    var links = document.querySelectorAll(
      '#site-header a[href$="account.html"], #site-header a[href*="account.html#"]',
    );
    links.forEach(function (link) {
      var textNode = Array.prototype.find.call(link.childNodes, function (n) {
        return n.nodeType === 3 && n.textContent.trim();
      });
      if (!textNode) return;
      if (!originals.has(link)) originals.set(link, textNode.textContent);
      textNode.textContent = user
        ? " " + displayName(user)
        : originals.get(link);
      link.setAttribute(
        "aria-label",
        user ? "Особистий кабінет: " + displayName(user) : "Увійти до кабінету",
      );
    });
  }

  window.MobiKORSessionBadge = { refresh: refresh };
  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) refresh();
  });
  refresh();
})();
