// ==========================================================================
// MobiKOR — адмін-панель (admin.html).
// Доступ перевіряє БАЗА: RLS і функції 006_staff.sql. Ця сторінка лише
// показує інтерфейс; клієнт, який відкриє її, не отримає жодних даних.
//   admin  — замовлення + ремонти;  master — лише ремонти.
// Усі дані з БД виводяться через esc().
// ==========================================================================
(function () {
  var auth = window.MobiKORAuth;
  var catalog = window.MobiKORCatalog;
  if (!auth) return;
  var client = auth.client;
  var esc = catalog
    ? catalog.esc
    : function (v) {
        return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
          return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          }[c];
        });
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
  var CONTACT_STATUS = {
    new: "Нова",
    in_progress: "В роботі",
    closed: "Закрита",
  };
  var CONTACT_TYPE = { repair: "Ремонт", shop: "Товар", other: "Інше" };
  var role = null;
  var contactsCache = [];
  var repairsCache = [];

  function $(id) {
    return document.getElementById(id);
  }
  function money(v) {
    return v == null ? "—" : Number(v).toLocaleString("uk-UA") + " ₴";
  }
  function formatDate(v) {
    try {
      return new Date(v).toLocaleString("uk-UA", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return "";
    }
  }
  function options(map, selected) {
    return Object.keys(map)
      .map(function (k) {
        return (
          '<option value="' +
          k +
          '"' +
          (k === selected ? " selected" : "") +
          ">" +
          esc(map[k]) +
          "</option>"
        );
      })
      .join("");
  }
  function telLink(phone) {
    var digits = String(phone || "").replace(/[^\d+]/g, "");
    return (
      '<a class="text-accent-text" href="tel:' +
      esc(digits) +
      '">' +
      esc(phone) +
      "</a>"
    );
  }
  function say(text, ok) {
    var el = $("admin-message");
    el.textContent = text;
    el.className =
      "text-sm rounded-lg border p-3 mb-4 " +
      (ok
        ? "border-success/40 bg-success/10 text-text"
        : "border-red-500/40 bg-red-500/10 text-text");
    clearTimeout(say.t);
    if (ok)
      say.t = setTimeout(function () {
        el.classList.add("hidden");
      }, 4000);
  }
  function errorText(err) {
    var t = (err && err.message) || "";
    return /[а-яіїєґ]/i.test(t) ? t : "Не вдалося зберегти. Спробуйте ще раз.";
  }
  function deny(text, withLogin) {
    $("admin-view").classList.add("hidden");
    $("admin-denied").classList.remove("hidden");
    $("admin-denied-text").textContent = text;
    $("admin-denied").querySelector("a").classList.toggle("hidden", !withLogin);
    $("admin-who").textContent = "";
  }

  // ---------- Вкладки ----------
  function showTab(name) {
    ["orders", "repairs", "contacts"].forEach(function (t) {
      var on = t === name;
      $("panel-" + t).classList.toggle("hidden", !on);
      $("tab-" + t).setAttribute("aria-selected", on ? "true" : "false");
      $("tab-" + t).classList.toggle("button--primary", on);
      $("tab-" + t).classList.toggle("button--secondary", !on);
    });
    if (name === "orders") loadOrders();
    else if (name === "repairs") loadRepairs();
    else loadContacts();
  }
  $("tab-orders").addEventListener("click", function () {
    showTab("orders");
  });
  $("tab-repairs").addEventListener("click", function () {
    showTab("repairs");
  });
  $("tab-contacts").addEventListener("click", function () {
    showTab("contacts");
  });

  // ---------- Замовлення ----------
  function orderCard(o) {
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
        ? "Самовивіз"
        : "Нова Пошта: " + esc(o.np_city) + ", " + esc(o.np_branch);
    var locked = o.status === "cancelled";
    return (
      '<details class="rounded-xl border border-border bg-surface p-4" data-order="' +
      esc(o.id_order) +
      '">' +
      '<summary class="cursor-pointer flex flex-wrap items-center gap-x-4 gap-y-1">' +
      '<span class="font-semibold text-text">№' +
      esc(o.id_order) +
      "</span>" +
      '<span class="text-sm text-text-muted">' +
      esc(formatDate(o.created_at)) +
      "</span>" +
      '<span class="text-sm text-text">' +
      esc(o.customer_name) +
      "</span>" +
      '<span class="text-xs font-semibold px-2 py-0.5 rounded-md bg-accent/15 text-accent-text">' +
      esc(ORDER_STATUS[o.status] || o.status) +
      "</span>" +
      '<span class="font-bold text-accent-text ml-auto">' +
      esc(money(o.total)) +
      "</span>" +
      "</summary>" +
      '<div class="mt-3 grid gap-4 lg:grid-cols-2">' +
      '<div class="text-sm">' +
      '<p class="m-0 mb-1 text-text">Телефон: ' +
      telLink(o.phone) +
      "</p>" +
      '<p class="m-0 mb-1 text-text">' +
      delivery +
      "</p>" +
      (o.comment
        ? '<p class="m-0 mb-1 text-text-muted">Коментар: ' +
          esc(o.comment) +
          "</p>"
        : "") +
      '<ul class="list-none p-0 mt-2 mb-0 space-y-1 text-text">' +
      items +
      "</ul>" +
      "</div>" +
      (locked
        ? '<p class="text-sm text-text-muted m-0">Замовлення скасоване, товар повернуто на склад.</p>'
        : '<form class="order-form space-y-3" data-id="' +
          esc(o.id_order) +
          '">' +
          '<div><label class="block text-sm font-medium text-text mb-1">Статус</label>' +
          '<select name="status" class="field">' +
          options(ORDER_STATUS, o.status) +
          "</select></div>" +
          (o.delivery === "nova_poshta"
            ? '<div><label class="block text-sm font-medium text-text mb-1">ТТН Нової Пошти</label>' +
              '<input name="ttn" class="field" inputmode="numeric" maxlength="20" placeholder="14 цифр" value="' +
              esc(o.ttn || "") +
              '"></div>'
            : "") +
          '<button type="submit" class="button button--primary py-2 text-sm">Зберегти</button>' +
          '<small class="block text-xs text-text-muted">Скасування повертає товар на склад.</small>' +
          "</form>") +
      "</div>" +
      "</details>"
    );
  }

  function loadOrders() {
    if (role !== "admin") return;
    var box = $("orders-list");
    box.innerHTML = '<p class="text-sm text-text-muted m-0">Завантаження…</p>';
    var q = client
      .from("orders")
      .select(
        "id_order, status, customer_name, phone, delivery, np_city, np_branch, comment, total, ttn, created_at, order_item(line_no, product_name, color_name, quantity, unit_price)",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    var f = $("orders-filter").value;
    if (f) q = q.eq("status", f);
    q.then(function (res) {
      if (res.error) {
        box.innerHTML =
          '<p class="text-sm text-text-muted m-0">Не вдалося завантажити замовлення.</p>';
        return;
      }
      var list = res.data || [];
      box.innerHTML = list.length
        ? list.map(orderCard).join("")
        : '<p class="text-sm text-text-muted m-0">Замовлень з таким статусом немає.</p>';
    });
  }
  $("orders-filter").addEventListener("change", loadOrders);
  $("orders-reload").addEventListener("click", loadOrders);

  $("orders-list").addEventListener("submit", function (e) {
    var form = e.target.closest(".order-form");
    if (!form) return;
    e.preventDefault();
    var status = form.elements.status.value;
    var ttn = form.elements.ttn ? form.elements.ttn.value.trim() : null;
    if (ttn && !/^\d{14}$/.test(ttn.replace(/\s/g, ""))) {
      say("ТТН Нової Пошти — 14 цифр.");
      return;
    }
    if (
      status === "cancelled" &&
      !window.confirm(
        "Скасувати замовлення №" +
          form.dataset.id +
          "? Товар повернеться на склад.",
      )
    )
      return;
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    client
      .rpc("admin_update_order", {
        p_id: Number(form.dataset.id),
        p_status: status,
        p_ttn: ttn || null,
      })
      .then(function (res) {
        btn.disabled = false;
        if (res.error) {
          say(errorText(res.error));
          return;
        }
        say("Замовлення №" + form.dataset.id + " збережено.", true);
        loadOrders();
      });
  });

  // ---------- Ремонти ----------
  function repairCard(r) {
    var events = (r.repair_event || [])
      .slice()
      .sort(function (a, b) {
        return new Date(a.created_at) - new Date(b.created_at);
      })
      .map(function (ev) {
        return (
          '<li class="relative pl-5 pb-3 border-l border-border last:pb-0">' +
          '<span class="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ' +
          (ev.is_public ? "bg-accent" : "bg-text-muted") +
          '"></span>' +
          '<p class="text-sm font-semibold text-text m-0">' +
          esc(REPAIR_STATUS[ev.status] || ev.status) +
          ' <span class="font-normal text-text-muted">· ' +
          esc(formatDate(ev.created_at)) +
          "</span>" +
          (ev.is_public
            ? ""
            : ' <span class="text-xs font-normal px-1.5 rounded bg-surface-raised text-text-muted border border-border">внутрішнє</span>') +
          "</p>" +
          (ev.note
            ? '<p class="text-sm text-text-muted m-0 mt-0.5">' +
              esc(ev.note) +
              "</p>"
            : "") +
          "</li>"
        );
      })
      .join("");
    var id = esc(r.id_repair);
    return (
      '<details class="rounded-xl border border-border bg-surface p-4">' +
      '<summary class="cursor-pointer flex flex-wrap items-center gap-x-4 gap-y-1">' +
      '<span class="font-semibold text-text">' +
      esc(r.receipt_code) +
      "</span>" +
      '<span class="text-sm text-text">' +
      esc(r.device) +
      "</span>" +
      '<span class="text-sm text-text-muted">' +
      esc(r.customer_name) +
      "</span>" +
      '<span class="text-xs font-semibold px-2 py-0.5 rounded-md bg-success/15 text-success">' +
      esc(REPAIR_STATUS[r.status] || r.status) +
      "</span>" +
      (r.user_id
        ? ""
        : '<span class="text-xs text-text-muted" title="Клієнт без акаунта бачить ремонт лише в трекері">без акаунта</span>') +
      '<span class="text-sm text-text-muted ml-auto">' +
      esc(formatDate(r.updated_at)) +
      "</span>" +
      "</summary>" +
      '<div class="mt-3 grid gap-5 lg:grid-cols-2">' +
      "<div>" +
      '<p class="text-sm m-0 mb-1 text-text">Телефон: ' +
      telLink(r.customer_phone) +
      "</p>" +
      '<p class="text-sm m-0 mb-3 text-text-muted">Несправність: ' +
      esc(r.problem) +
      "</p>" +
      (events
        ? '<ol class="list-none p-0 m-0 ml-1.5">' + events + "</ol>"
        : "") +
      "</div>" +
      '<div class="space-y-5">' +
      '<form class="event-form space-y-3" data-id="' +
      id +
      '">' +
      '<p class="text-sm font-semibold text-text m-0">Запис у звіт майстра</p>' +
      '<select name="status" class="field" aria-label="Новий статус">' +
      options(REPAIR_STATUS, r.status) +
      "</select>" +
      '<textarea name="note" rows="3" maxlength="2000" class="field" placeholder="Що зроблено / що виявлено"></textarea>' +
      '<label class="flex items-center gap-2 text-sm text-text cursor-pointer">' +
      '<input type="checkbox" name="public" checked class="shrink-0 !w-4 !h-4 !min-w-0 !min-h-0 !p-0"> Бачить клієнт</label>' +
      '<button type="submit" class="button button--primary py-2 text-sm">Додати запис</button>' +
      '<small class="block text-xs text-text-muted">Статус «Очікує погодження» покаже клієнту кнопку «Погодити кошторис».</small>' +
      "</form>" +
      '<form class="price-form grid grid-cols-2 gap-3 items-end" data-id="' +
      id +
      '">' +
      '<div><label class="block text-sm font-medium text-text mb-1">Кошторис, ₴</label>' +
      '<input name="estimate" type="number" min="0" step="1" class="field" value="' +
      esc(r.estimate == null ? "" : Number(r.estimate)) +
      '"></div>' +
      '<div><label class="block text-sm font-medium text-text mb-1">Фінальна ціна, ₴</label>' +
      '<input name="final" type="number" min="0" step="1" class="field" value="' +
      esc(r.final_price == null ? "" : Number(r.final_price)) +
      '"></div>' +
      '<button type="submit" class="button button--secondary py-2 text-sm col-span-2">Зберегти ціни</button>' +
      "</form>" +
      "</div>" +
      "</div>" +
      "</details>"
    );
  }

  function renderRepairs() {
    var box = $("repairs-list");
    var term = $("repairs-search").value.trim().toLowerCase();
    var termDigits = term.replace(/\D/g, "");
    var list = repairsCache.filter(function (r) {
      if (!term) return true;
      return (
        String(r.receipt_code).toLowerCase().indexOf(term) !== -1 ||
        String(r.device).toLowerCase().indexOf(term) !== -1 ||
        String(r.customer_name).toLowerCase().indexOf(term) !== -1 ||
        (termDigits.length >= 3 &&
          String(r.customer_phone).replace(/\D/g, "").indexOf(termDigits) !==
            -1)
      );
    });
    box.innerHTML = list.length
      ? list.map(repairCard).join("")
      : '<p class="text-sm text-text-muted m-0">Ремонтів не знайдено.</p>';
  }

  function loadRepairs() {
    var box = $("repairs-list");
    box.innerHTML = '<p class="text-sm text-text-muted m-0">Завантаження…</p>';
    var q = client
      .from("repair")
      .select(
        "id_repair, receipt_code, user_id, customer_name, customer_phone, device, problem, status, estimate, final_price, accepted_at, updated_at, repair_event(status, note, is_public, created_at)",
      )
      .order("updated_at", { ascending: false })
      .limit(300);
    var f = $("repairs-filter").value;
    if (f === "active") q = q.not("status", "in", "(done,cancelled)");
    else if (f) q = q.eq("status", f);
    q.then(function (res) {
      if (res.error) {
        box.innerHTML =
          '<p class="text-sm text-text-muted m-0">Не вдалося завантажити ремонти.</p>';
        return;
      }
      repairsCache = res.data || [];
      renderRepairs();
    });
  }
  $("repairs-filter").addEventListener("change", loadRepairs);
  $("repairs-reload").addEventListener("click", loadRepairs);
  $("repairs-search").addEventListener("input", renderRepairs);

  $("repairs-list").addEventListener("submit", function (e) {
    var form = e.target;
    var id = Number(form.dataset.id);
    if (!id) return;
    e.preventDefault();
    var btn = form.querySelector('button[type="submit"]');
    var call;
    if (form.classList.contains("event-form")) {
      call = client.rpc("staff_add_repair_event", {
        p_id_repair: id,
        p_status: form.elements.status.value,
        p_note: form.elements.note.value.trim() || null,
        p_public: form.elements.public.checked,
      });
    } else if (form.classList.contains("price-form")) {
      var est = form.elements.estimate.value,
        fin = form.elements.final.value;
      call = client.rpc("staff_set_repair_price", {
        p_id_repair: id,
        p_estimate: est === "" ? null : Number(est),
        p_final_price: fin === "" ? null : Number(fin),
      });
    } else return;
    btn.disabled = true;
    call.then(function (res) {
      btn.disabled = false;
      if (res.error) {
        say(errorText(res.error));
        return;
      }
      say("Збережено.", true);
      loadRepairs();
    });
  });

  $("new-repair-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var name = $("nr-name").value.trim(),
      phone = $("nr-phone").value.trim();
    var device = $("nr-device").value.trim(),
      problem = $("nr-problem").value.trim();
    var est = $("nr-estimate").value;
    if (name.length < 2 || device.length < 2 || problem.length < 3) {
      say("Заповніть ім’я, пристрій і несправність.");
      return;
    }
    if (!/^(380\d{9}|0\d{9})$/.test(phone.replace(/\D/g, ""))) {
      say("Введіть телефон повністю: 0XXXXXXXXX або +380XXXXXXXXX.");
      return;
    }
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    client
      .rpc("staff_create_repair", {
        p_name: name,
        p_phone: phone,
        p_device: device,
        p_problem: problem,
        p_estimate: est === "" ? null : Number(est),
      })
      .then(function (res) {
        btn.disabled = false;
        if (res.error) {
          say(errorText(res.error));
          return;
        }
        say(
          "Квитанцію створено: " + res.data + ". Дайте цей код клієнту.",
          true,
        );
        form.reset();
        $("repairs-filter").value = "active";
        loadRepairs();
      });
  });

  // ---------- Заявки з форми «Напиши нам» ----------
  function updateContactsBadge() {
    client
      .from("contact_request")
      .select("id_request")
      .eq("status", "new")
      .limit(999)
      .then(function (res) {
        var n = (res.data || []).length;
        var badge = $("contacts-badge");
        badge.textContent = String(n);
        badge.classList.toggle("hidden", !n);
      });
  }

  function contactCard(c) {
    var mail = String(c.email || "");
    return (
      '<details class="rounded-xl border border-border bg-surface p-4"' +
      (c.status === "new" ? " open" : "") +
      ">" +
      '<summary class="cursor-pointer flex flex-wrap items-center gap-x-4 gap-y-1">' +
      '<span class="font-semibold text-text">' +
      esc(c.name || "Без імені") +
      "</span>" +
      '<span class="text-xs font-semibold px-2 py-0.5 rounded-md bg-accent/15 text-accent-text">' +
      esc(CONTACT_TYPE[c.request_type] || c.request_type) +
      "</span>" +
      '<span class="text-xs font-semibold px-2 py-0.5 rounded-md ' +
      (c.status === "new"
        ? "bg-red-500/15 text-red-400"
        : "bg-success/15 text-success") +
      '">' +
      esc(CONTACT_STATUS[c.status] || c.status) +
      "</span>" +
      '<span class="text-sm text-text-muted ml-auto">' +
      esc(formatDate(c.created_at)) +
      "</span>" +
      "</summary>" +
      '<div class="mt-3 grid gap-5 lg:grid-cols-2">' +
      '<div class="text-sm">' +
      '<p class="m-0 mb-1 text-text">Телефон: ' +
      telLink(c.phone) +
      "</p>" +
      '<p class="m-0 mb-2 text-text">Пошта: <a class="text-accent-text" href="mailto:' +
      esc(encodeURIComponent(mail).replace(/%40/g, "@")) +
      '">' +
      esc(mail) +
      "</a></p>" +
      '<p class="m-0 text-text-muted whitespace-pre-line">' +
      (c.message ? esc(c.message) : "Без опису") +
      "</p>" +
      "</div>" +
      '<form class="contact-form space-y-3" data-id="' +
      esc(c.id_request) +
      '">' +
      '<select name="status" class="field" aria-label="Статус заявки">' +
      options(CONTACT_STATUS, c.status) +
      "</select>" +
      '<textarea name="note" rows="2" maxlength="2000" class="field" placeholder="Нотатка: що домовились">' +
      esc(c.staff_note || "") +
      "</textarea>" +
      '<div class="flex flex-wrap gap-2">' +
      '<button type="submit" class="button button--primary py-2 text-sm">Зберегти</button>' +
      (c.request_type === "repair"
        ? '<button type="button" class="button button--secondary py-2 text-sm" data-to-repair="' +
          esc(c.id_request) +
          '"><i class="bi bi-tools" aria-hidden="true"></i> Створити квитанцію</button>'
        : "") +
      "</div>" +
      "</form>" +
      "</div>" +
      "</details>"
    );
  }

  function loadContacts() {
    var box = $("contacts-list");
    box.innerHTML = '<p class="text-sm text-text-muted m-0">Завантаження…</p>';
    var q = client
      .from("contact_request")
      .select(
        "id_request, request_type, name, email, phone, message, status, staff_note, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(300);
    var f = $("contacts-filter").value;
    if (f === "open") q = q.not("status", "eq", "closed");
    else if (f) q = q.eq("status", f);
    q.then(function (res) {
      if (res.error) {
        box.innerHTML =
          '<p class="text-sm text-text-muted m-0">Не вдалося завантажити заявки.</p>';
        return;
      }
      contactsCache = res.data || [];
      box.innerHTML = contactsCache.length
        ? contactsCache.map(contactCard).join("")
        : '<p class="text-sm text-text-muted m-0">Заявок немає.</p>';
    });
    updateContactsBadge();
  }
  $("contacts-filter").addEventListener("change", loadContacts);
  $("contacts-reload").addEventListener("click", loadContacts);

  $("contacts-list").addEventListener("submit", function (e) {
    var form = e.target.closest(".contact-form");
    if (!form) return;
    e.preventDefault();
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    client
      .rpc("staff_update_contact", {
        p_id: Number(form.dataset.id),
        p_status: form.elements.status.value,
        p_note: form.elements.note.value.trim() || null,
      })
      .then(function (res) {
        btn.disabled = false;
        if (res.error) {
          say(errorText(res.error));
          return;
        }
        say("Заявку збережено.", true);
        loadContacts();
      });
  });

  // «Створити квитанцію» — переносить ім'я, телефон і опис у форму нового ремонту
  $("contacts-list").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-to-repair]");
    if (!btn) return;
    var c = contactsCache.filter(function (x) {
      return String(x.id_request) === btn.dataset.toRepair;
    })[0];
    if (!c) return;
    $("nr-name").value = c.name || "";
    $("nr-phone").value = c.phone || "";
    $("nr-problem").value = c.message || "";
    $("nr-device").value = "";
    showTab("repairs");
    var details = $("new-repair-form").closest("details");
    if (details) details.open = true;
    $("nr-device").focus();
    say(
      "Дані із заявки перенесено. Вкажіть пристрій і створіть квитанцію, а заявку потім позначте «Закрита».",
      true,
    );
  });

  // ---------- Старт: хто зайшов ----------
  client.auth.getSession().then(function (res) {
    var session = res.data && res.data.session;
    if (!session) {
      deny("Увійдіть під акаунтом адміністратора або майстра.", true);
      return;
    }
    client.rpc("my_role").then(function (r) {
      role = r.data;
      if (r.error || (role !== "admin" && role !== "master")) {
        deny(
          "Ця сторінка доступна лише адміністратору та майстрам. Ваш акаунт — клієнтський.",
          false,
        );
        return;
      }
      $("admin-denied").classList.add("hidden");
      $("admin-view").classList.remove("hidden");
      $("admin-who").textContent =
        (role === "admin" ? "Адміністратор" : "Майстер") +
        " · " +
        (session.user.email || "");
      updateContactsBadge();
      if (role !== "admin") {
        $("tab-orders").classList.add("hidden");
        showTab("repairs");
      } else {
        showTab("orders");
      }
    });
  });
})();
