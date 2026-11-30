// ==========================================================================
// MobiKOR — особистий кабінет: вхід, реєстрація, відновлення пароля,
// профіль, мої замовлення й ремонти, швидкий трекер за кодом і телефоном.
// Дані з БД виводяться лише через textContent / esc().
// ==========================================================================
(function () {
  var auth = window.MobiKORAuth;
  var catalog = window.MobiKORCatalog;
  if (!auth) return;
  var client = auth.client;
  var esc = catalog
    ? catalog.esc
    : function (v) {
        return String(v == null ? "" : v);
      };

  var REPAIR_STATUS = {
    accepted: "Прийнято",
    diagnostics: "Діагностика",
    approval: "Очікує погодження",
    waiting_parts: "Очікує деталь",
    repair: "У ремонті",
    ready: "Готово до видачі",
    done: "Видано",
    cancelled: "Скасовано",
  };
  var ORDER_STATUS = {
    new: "Нове",
    confirmed: "Підтверджено",
    shipped: "Відправлено",
    done: "Виконано",
    cancelled: "Скасовано",
  };

  function $(id) {
    return document.getElementById(id);
  }
  var params = new URLSearchParams(window.location.search);
  var nextPage = /^[a-z-]+\.html$/.test(params.get("next") || "")
    ? params.get("next")
    : null;
  var recoveryMode = false;

  // ---------- Допоміжне ----------
  function phoneOk(value) {
    return /^(380\d{9}|0\d{9})$/.test(String(value || "").replace(/\D/g, ""));
  }
  function emailOk(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }
  function formatDate(value) {
    try {
      return new Date(value).toLocaleString("uk-UA", {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return "";
    }
  }
  function money(value) {
    return value == null ? "—" : Number(value).toLocaleString("uk-UA") + " ₴";
  }
  function showMessage(el, text, type) {
    el.textContent = text;
    el.className =
      "text-sm rounded-lg border p-3 mb-4 " +
      (type === "ok"
        ? "border-success/40 bg-success/10 text-text"
        : "border-red-500/40 bg-red-500/10 text-text");
    el.classList.remove("hidden");
  }
  function hideMessage(el) {
    el.classList.add("hidden");
  }
  function setBusy(form, busy) {
    var btn = form.querySelector('button[type="submit"]');
    if (btn) {
      btn.disabled = busy;
      btn.setAttribute("aria-busy", busy ? "true" : "false");
    }
  }

  // ---------- Перемикання форм гостя ----------
  var guestForms = ["login-form", "register-form", "forgot-form", "reset-form"];
  function showGuestForm(id) {
    guestForms.forEach(function (f) {
      $(f).classList.toggle("hidden", f !== id);
    });
    var tabs = $("auth-tabs");
    tabs.classList.toggle(
      "hidden",
      id === "forgot-form" || id === "reset-form",
    );
    [
      ["tab-login", "login-form"],
      ["tab-register", "register-form"],
    ].forEach(function (pair) {
      var active = pair[1] === id;
      var tab = $(pair[0]);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.classList.toggle("button--primary", active);
      tab.classList.toggle("button--secondary", !active);
    });
    $("auth-title").textContent = {
      "login-form": "Вхід до кабінету",
      "register-form": "Створення акаунту",
      "forgot-form": "Відновлення пароля",
      "reset-form": "Новий пароль",
    }[id];
    hideMessage($("auth-message"));
  }

  $("tab-login").addEventListener("click", function () {
    showGuestForm("login-form");
  });
  $("tab-register").addEventListener("click", function () {
    showGuestForm("register-form");
  });
  $("show-forgot").addEventListener("click", function () {
    $("forgot-email").value = $("login-email").value;
    showGuestForm("forgot-form");
  });
  $("back-to-login").addEventListener("click", function () {
    showGuestForm("login-form");
  });

  function afterSignIn() {
    if (nextPage) {
      window.location.href = nextPage;
      return;
    }
    render();
  }

  // ---------- Вхід ----------
  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var email = $("login-email").value.trim();
    var password = $("login-password").value;
    if (!emailOk(email) || !password)
      return showMessage($("auth-message"), "Вкажіть email і пароль.");
    setBusy(form, true);
    client.auth
      .signInWithPassword({ email: email, password: password })
      .then(function (res) {
        setBusy(form, false);
        if (res.error)
          return showMessage($("auth-message"), auth.translateError(res.error));
        form.reset();
        afterSignIn();
      });
  });

  // ---------- Реєстрація ----------
  $("register-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var name = $("reg-name").value.trim();
    var phone = $("reg-phone").value.trim();
    var email = $("reg-email").value.trim();
    var password = $("reg-password").value;
    var msg = $("auth-message");
    if (name.length < 2) return showMessage(msg, "Вкажіть ім’я.");
    if (!phoneOk(phone))
      return showMessage(
        msg,
        "Введіть номер повністю: 0XXXXXXXXX або +380XXXXXXXXX.",
      );
    if (!emailOk(email)) return showMessage(msg, "Перевірте формат email.");
    if (password.length < 8)
      return showMessage(msg, "Пароль має містити щонайменше 8 символів.");
    if (!$("reg-consent").checked)
      return showMessage(msg, "Потрібна згода на обробку персональних даних.");
    setBusy(form, true);
    client.auth
      .signUp({
        email: email,
        password: password,
        options: {
          data: { full_name: name, phone: phone },
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      })
      .then(function (res) {
        setBusy(form, false);
        if (res.error) return showMessage(msg, auth.translateError(res.error));
        form.reset();
        if (res.data && res.data.session) return afterSignIn();
        showGuestForm("login-form");
        showMessage(
          msg,
          "Акаунт створено. Ми надіслали лист на " +
            email +
            ": підтвердьте адресу й увійдіть.",
          "ok",
        );
      });
  });

  // ---------- Забули пароль ----------
  $("forgot-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var email = $("forgot-email").value.trim();
    if (!emailOk(email))
      return showMessage($("auth-message"), "Перевірте формат email.");
    setBusy(form, true);
    client.auth
      .resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      })
      .then(function (res) {
        setBusy(form, false);
        if (
          res.error &&
          /rate limit|security purposes/i.test(res.error.message || "")
        ) {
          return showMessage($("auth-message"), auth.translateError(res.error));
        }
        // Однакова відповідь незалежно від того, чи існує акаунт
        showMessage(
          $("auth-message"),
          "Якщо акаунт із цим email існує, лист із посиланням уже в дорозі.",
          "ok",
        );
      });
  });

  // ---------- Новий пароль (після посилання з листа) ----------
  $("reset-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var password = $("reset-password").value;
    if (password.length < 8)
      return showMessage(
        $("auth-message"),
        "Пароль має містити щонайменше 8 символів.",
      );
    setBusy(form, true);
    client.auth.updateUser({ password: password }).then(function (res) {
      setBusy(form, false);
      if (res.error)
        return showMessage($("auth-message"), auth.translateError(res.error));
      recoveryMode = false;
      form.reset();
      flash("Пароль змінено. Ви увійшли до кабінету.");
      render();
    });
  });

  // ---------- Профіль ----------
  $("profile-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var name = $("profile-name").value.trim();
    var phone = $("profile-phone").value.trim();
    var msg = $("profile-message");
    if (name.length < 2) return showMessage(msg, "Вкажіть ім’я.");
    if (phone && !phoneOk(phone))
      return showMessage(
        msg,
        "Введіть номер повністю: 0XXXXXXXXX або +380XXXXXXXXX.",
      );
    setBusy(form, true);
    client.auth.getUser().then(function (u) {
      var user = u.data && u.data.user;
      if (!user) {
        setBusy(form, false);
        return render();
      }
      return client
        .from("profiles")
        .update({ full_name: name, phone: phone || null })
        .eq("id", user.id)
        .then(function (res) {
          setBusy(form, false);
          if (res.error)
            return showMessage(msg, "Не вдалося зберегти профіль.");
          client.auth.updateUser({ data: { full_name: name, phone: phone } }); // ім'я в шапці
          $("user-greeting").textContent =
            "Вітаємо, " + name.split(/\s+/)[0] + "!";
          showMessage(msg, "Профіль збережено.", "ok");
        });
    });
  });

  $("logout-btn").addEventListener("click", function () {
    client.auth.signOut().then(function () {
      showGuestForm("login-form");
      render();
    });
  });

  // ---------- Мої замовлення ----------
  function renderOrders(list) {
    var box = $("my-orders");
    if (!list.length) {
      box.innerHTML =
        '<p class="text-sm text-text-muted m-0">Замовлень поки немає. <a href="shop.html" class="text-accent-text">Перейти до магазину</a></p>';
      return;
    }
    box.innerHTML = list
      .map(function (o) {
        var items = (o.order_item || [])
          .slice()
          .sort(function (a, b) {
            return a.line_no - b.line_no;
          })
          .map(function (i) {
            return (
              '<li class="flex justify-between gap-3"><span class="min-w-0">' +
              esc(i.product_name) +
              (i.color_name ? " — " + esc(i.color_name) : "") +
              " × " +
              esc(i.quantity) +
              "</span>" +
              '<span class="whitespace-nowrap">' +
              esc(money(i.unit_price * i.quantity)) +
              "</span></li>"
            );
          })
          .join("");
        var delivery =
          o.delivery === "pickup"
            ? "Самовивіз, Калинівка"
            : "Нова Пошта: " + esc(o.np_city) + ", " + esc(o.np_branch);
        return (
          '<details class="rounded-xl border border-border bg-surface-raised p-4">' +
          '<summary class="cursor-pointer flex flex-wrap items-center justify-between gap-2">' +
          '<span class="font-semibold text-text">Замовлення №' +
          esc(o.id_order) +
          "</span>" +
          '<span class="text-sm text-text-muted">' +
          esc(formatDate(o.created_at)) +
          "</span>" +
          '<span class="text-xs font-semibold px-2 py-0.5 rounded-md bg-accent/15 text-accent-text">' +
          esc(ORDER_STATUS[o.status] || o.status) +
          "</span>" +
          '<span class="font-bold text-accent-text">' +
          esc(money(o.total)) +
          "</span>" +
          "</summary>" +
          '<ul class="list-none p-0 mt-3 mb-2 space-y-1 text-sm text-text">' +
          items +
          "</ul>" +
          '<p class="text-xs text-text-muted m-0">' +
          delivery +
          (o.ttn ? " · ТТН " + esc(o.ttn) : "") +
          "</p>" +
          "</details>"
        );
      })
      .join("");
  }

  // ---------- Мої ремонти / трекер ----------
  // Телефон сервісу для кнопки «Зв’язатися з майстром». Впиши свій, напр. '+380671234567'.
  // Якщо порожньо — кнопка веде на сторінку ремонту.
  var SERVICE_PHONE = "";

  // mode: 'own' — мій ремонт у кабінеті (можна погодити кошторис), 'track' — трекер без входу
  function approvalBox(r, mode) {
    if (r.status !== "approval") return "";
    var contact = SERVICE_PHONE
      ? '<a href="tel:' +
        esc(SERVICE_PHONE.replace(/[^\d+]/g, "")) +
        '" class="button button--secondary text-sm py-2 no-underline"><i class="bi bi-telephone" aria-hidden="true"></i> Зв’язатися з майстром</a>'
      : '<a href="repair.html" class="button button--secondary text-sm py-2 no-underline"><i class="bi bi-telephone" aria-hidden="true"></i> Зв’язатися з майстром</a>';
    var head =
      '<div class="mt-3 rounded-xl border border-accent-text/40 bg-accent/10 p-3">' +
      '<p class="text-sm font-semibold text-text m-0 mb-1">Потрібне ваше погодження</p>' +
      '<p class="text-sm text-text m-0 mb-3">Кошторис ремонту: <span class="font-bold">' +
      esc(money(r.estimate)) +
      "</span></p>";
    if (mode !== "own") {
      return (
        head +
        '<p class="text-sm text-text-muted m-0 mb-3">Щоб погодити кошторис, увійдіть у кабінет під акаунтом з цим номером телефону.</p>' +
        '<div class="flex flex-wrap gap-2">' +
        contact +
        "</div></div>"
      );
    }
    return (
      head +
      '<div class="flex flex-wrap gap-2">' +
      '<button type="button" class="button button--primary text-sm py-2" data-estimate="approve" data-code="' +
      esc(r.receipt_code) +
      '"><i class="bi bi-check2-circle" aria-hidden="true"></i> Погодити кошторис</button>' +
      '<button type="button" class="button button--secondary text-sm py-2" data-estimate="refuse" data-code="' +
      esc(r.receipt_code) +
      '">Відмовитись</button>' +
      contact +
      "</div></div>"
    );
  }

  function repairCard(r, events, mode) {
    var timeline = (events || [])
      .filter(function (ev) {
        return ev.is_public !== false;
      })
      .slice()
      .sort(function (a, b) {
        return new Date(a.created_at) - new Date(b.created_at);
      })
      .map(function (ev) {
        return (
          '<li class="relative pl-5 pb-3 border-l border-border last:pb-0">' +
          '<span class="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-accent"></span>' +
          '<p class="text-sm font-semibold text-text m-0">' +
          esc(REPAIR_STATUS[ev.status] || ev.status) +
          ' <span class="font-normal text-text-muted">· ' +
          esc(formatDate(ev.created_at)) +
          "</span></p>" +
          (ev.note
            ? '<p class="text-sm text-text-muted m-0 mt-0.5">' +
              esc(ev.note) +
              "</p>"
            : "") +
          "</li>"
        );
      })
      .join("");
    var price =
      r.final_price != null
        ? "Фінальна ціна: " + money(r.final_price)
        : r.estimate != null
          ? "Попередня ціна: " + money(r.estimate)
          : "";
    return (
      '<div class="rounded-xl border border-border bg-surface-raised p-4">' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-1">' +
      '<span class="font-semibold text-text">' +
      esc(r.device) +
      "</span>" +
      '<span class="text-xs font-semibold px-2 py-0.5 rounded-md bg-success/15 text-success">' +
      esc(REPAIR_STATUS[r.status] || r.status) +
      "</span>" +
      "</div>" +
      '<p class="text-xs text-text-muted m-0 mb-3">Квитанція ' +
      esc(r.receipt_code) +
      (price ? " · " + esc(price) : "") +
      "</p>" +
      (r.problem
        ? '<p class="text-sm text-text-muted mt-0 mb-3">' +
          esc(r.problem) +
          "</p>"
        : "") +
      (timeline
        ? '<ol class="list-none p-0 m-0 ml-1.5">' + timeline + "</ol>"
        : "") +
      approvalBox(r, mode) +
      "</div>"
    );
  }

  function renderRepairs(list) {
    var box = $("my-repairs");
    if (!list.length) {
      box.innerHTML =
        '<p class="text-sm text-text-muted m-0">Ремонтів поки немає. Квитанції, оформлені на ваш акаунт, з’являться тут.</p>';
      return;
    }
    box.innerHTML = list
      .map(function (r) {
        return repairCard(r, r.repair_event, "own");
      })
      .join("");
  }

  $("track-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var code = $("track-number").value.trim().toUpperCase();
    var phone = $("track-phone").value.trim();
    var out = $("track-result");
    if (!/^MK-\d{4}-[A-Z0-9]{4,8}$/.test(code)) {
      out.innerHTML =
        '<p class="text-sm text-text-muted m-0">Номер має вигляд MK-2026-XXXXX.</p>';
      return;
    }
    if (!phoneOk(phone)) {
      out.innerHTML =
        '<p class="text-sm text-text-muted m-0">Введіть номер телефону повністю.</p>';
      return;
    }
    setBusy(form, true);
    out.innerHTML =
      '<p class="text-sm text-text-muted m-0">Шукаємо квитанцію…</p>';
    client
      .rpc("track_repair", { p_code: code, p_phone: phone })
      .then(function (res) {
        setBusy(form, false);
        if (res.error) {
          out.innerHTML =
            '<p class="text-sm text-text-muted m-0">Сервіс тимчасово недоступний. Спробуйте пізніше.</p>';
          return;
        }
        if (!res.data) {
          out.innerHTML =
            '<p class="text-sm text-text-muted m-0">Квитанцію не знайдено. Перевірте номер квитанції й телефон.</p>';
          return;
        }
        out.innerHTML = repairCard(res.data, res.data.events, "track");
      });
  });

  // Погодження / відмова від кошторису (лише власник; перевіряє функція respond_estimate)
  $("my-repairs").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-estimate]");
    if (!btn) return;
    var approve = btn.dataset.estimate === "approve";
    if (
      !approve &&
      !window.confirm(
        "Відмовитися від ремонту? Пристрій можна буде забрати в сервісному центрі.",
      )
    )
      return;
    btn.disabled = true;
    client
      .rpc("respond_estimate", { p_code: btn.dataset.code, p_approve: approve })
      .then(function (res) {
        btn.disabled = false;
        if (res.error) {
          var t = res.error.message || "";
          flash(
            /[а-яіїєґ]/i.test(t)
              ? t
              : "Не вдалося зберегти відповідь. Спробуйте ще раз.",
          );
          return;
        }
        flash(
          approve
            ? "Дякуємо! Кошторис погоджено, майстер починає ремонт."
            : "Ви відмовилися від ремонту. Пристрій можна забрати в сервісному центрі.",
        );
        client.auth.getSession().then(function (r) {
          if (r.data && r.data.session) loadRepairs(r.data.session.user);
        });
      });
  });

  // ---------- Рендер стану ----------
  function flash(text) {
    var el = $("account-flash");
    el.textContent = text;
    el.classList.remove("hidden");
  }

  function loadUserData(user) {
    client
      .from("profiles")
      .select("full_name, phone")
      .eq("id", user.id)
      .maybeSingle()
      .then(function (res) {
        var p = res.data || {};
        var name =
          p.full_name ||
          (user.user_metadata && user.user_metadata.full_name) ||
          "";
        $("user-greeting").textContent = name
          ? "Вітаємо, " + name.split(/\s+/)[0] + "!"
          : "Вітаємо!";
        $("profile-name").value = name;
        $("profile-phone").value =
          p.phone || (user.user_metadata && user.user_metadata.phone) || "";
      });
    // Посилання на адмінку — лише для admin / master (дані захищає БД, це лише кнопка)
    client.rpc("my_role").then(function (res) {
      var link = $("admin-link");
      if (link)
        link.classList.toggle(
          "hidden",
          !(res.data === "admin" || res.data === "master"),
        );
    });
    // .eq('user_id') — щоб адмін у своєму кабінеті бачив лише СВОЇ замовлення, а не всі
    client
      .from("orders")
      .select(
        "id_order, status, total, delivery, np_city, np_branch, ttn, created_at, order_item(line_no, product_name, color_name, quantity, unit_price)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(function (res) {
        if (res.error) {
          $("my-orders").innerHTML =
            '<p class="text-sm text-text-muted m-0">Не вдалося завантажити замовлення.</p>';
          return;
        }
        renderOrders(res.data || []);
      });
    loadRepairs(user);
  }

  function loadRepairs(user) {
    client
      .from("repair")
      .select(
        "receipt_code, device, problem, status, estimate, final_price, accepted_at, updated_at, repair_event(status, note, is_public, created_at)",
      )
      .eq("user_id", user.id)
      .order("accepted_at", { ascending: false })
      .then(function (res) {
        if (res.error) {
          $("my-repairs").innerHTML =
            '<p class="text-sm text-text-muted m-0">Не вдалося завантажити ремонти.</p>';
          return;
        }
        renderRepairs(res.data || []);
      });
  }

  function render() {
    client.auth.getSession().then(function (res) {
      var session = res.data && res.data.session;
      var loggedIn = !!session && !recoveryMode;
      $("auth-guest").classList.toggle("hidden", loggedIn);
      $("auth-user").classList.toggle("hidden", !loggedIn);
      $("user-data").classList.toggle("hidden", !loggedIn);
      if (loggedIn && nextPage) {
        window.location.href = nextPage;
        return;
      }
      if (loggedIn) {
        $("user-email").textContent = session.user.email || "";
        loadUserData(session.user);
      }
      if (window.MobiKORSessionBadge) window.MobiKORSessionBadge.refresh();
    });
  }

  client.auth.onAuthStateChange(function (event) {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      showGuestForm("reset-form");
      setTimeout(render, 0);
    }
  });

  if (params.get("order"))
    flash(
      "Дякуємо! Замовлення №" +
        params.get("order").replace(/\D/g, "") +
        " оформлено. Ми зв’яжемося з вами для підтвердження.",
    );
  if (nextPage === "checkout.html") {
    $("auth-subtitle").textContent =
      "Увійдіть або зареєструйтеся, щоб оформити замовлення";
  }
  showGuestForm("login-form");
  render();
})();
