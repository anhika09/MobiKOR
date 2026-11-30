// ==========================================================================
// MobiKOR — оформлення замовлення (checkout.html). Лише для авторизованих.
// Замовлення створює функція БД place_order: ціни й залишки вона бере
// з таблиць, тому підміна ціни в браузері не впливає на суму.
// ==========================================================================
(function () {
  var auth = window.MobiKORAuth;
  var cartApi = window.MobiKORCart;
  var catalog = window.MobiKORCatalog;
  var statusBox = document.getElementById("checkout-status");
  var statusText = document.getElementById("checkout-status-text");
  var statusLink = document.getElementById("checkout-status-link");
  var view = document.getElementById("checkout-view");
  var form = document.getElementById("checkout-form");
  var message = document.getElementById("checkout-message");
  if (!statusBox || !view) return;

  function $(id) {
    return document.getElementById(id);
  }
  function showStatus(text, withLink) {
    view.classList.add("hidden");
    statusBox.classList.remove("hidden");
    statusText.textContent = text;
    statusLink.classList.toggle("hidden", !withLink);
  }
  function showError(text) {
    message.textContent = text;
    message.className =
      "text-sm rounded-lg border p-3 m-0 border-red-500/40 bg-red-500/10 text-text";
  }
  function deliveryValue() {
    var checked = form.querySelector('input[name="delivery"]:checked');
    return checked ? checked.value : "pickup";
  }
  // Літери (укр./лат.), пробіл, апостроф, дефіс, крапка; щонайменше 2 літери поспіль
  var LETTERS = "A-Za-zА-ЯЁа-яёІіЇїЄєҐґ";
  var NAME_RE = new RegExp("^[" + LETTERS + "'’ .-]{2,80}$");
  var CITY_RE = new RegExp("^[" + LETTERS + "'’ .()-]{2,80}$");
  var HAS_LETTERS = new RegExp("[" + LETTERS + "]{2}");
  function nameOk(value) {
    return NAME_RE.test(value) && HAS_LETTERS.test(value);
  }
  function cityOk(value) {
    return CITY_RE.test(value) && HAS_LETTERS.test(value);
  }
  function branchOk(value) {
    return value.length <= 120 && /\d/.test(value) && !/[<>{}]/.test(value);
  }
  function phoneOk(value) {
    return /^(380\d{9}|0\d{9})$/.test(String(value || "").replace(/\D/g, ""));
  }

  if (!auth || !cartApi || !catalog) {
    showStatus("Не вдалося завантажити сторінку. Оновіть її.", true);
    return;
  }
  var client = auth.client;

  function renderSummary(items) {
    var total = 0;
    $("checkout-items").innerHTML = items
      .map(function (i) {
        total += i.price * i.quantity;
        return (
          '<li class="flex justify-between gap-3 text-sm">' +
          '<span class="min-w-0 text-text">' +
          catalog.esc(i.name) +
          ' <span class="text-text-muted">× ' +
          catalog.esc(i.quantity) +
          "</span></span>" +
          '<span class="whitespace-nowrap font-semibold text-text">' +
          catalog.esc(catalog.formatPrice(i.price * i.quantity)) +
          "</span></li>"
        );
      })
      .join("");
    $("checkout-total").textContent = catalog.formatPrice(total);
  }

  function toOrderItems(items) {
    return items.map(function (i) {
      var parts = String(i.id).split(":");
      var line = { id_product: Number(parts[0]), quantity: i.quantity };
      if (parts[1]) line.id_variant = Number(parts[1]);
      return line;
    });
  }

  // Доставка: поля Нової Пошти лише за потреби
  form.querySelectorAll('input[name="delivery"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      $("np-fields").classList.toggle(
        "hidden",
        deliveryValue() !== "nova_poshta",
      );
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    message.className = "hidden";
    var items = cartApi.items();
    var name = $("co-name").value.trim();
    var phone = $("co-phone").value.trim();
    var delivery = deliveryValue();
    var city = $("co-city").value.trim();
    var branch = $("co-branch").value.trim();
    if (!items.length) return showStatus("Кошик порожній.", true);
    if (!nameOk(name)) return showError("Вкажіть ім’я та прізвище літерами.");
    if (!phoneOk(phone))
      return showError("Введіть номер повністю: 0XXXXXXXXX або +380XXXXXXXXX.");
    if (delivery === "nova_poshta") {
      if (!cityOk(city))
        return showError(
          "Вкажіть назву міста літерами (наприклад, Київ або Івано-Франківськ).",
        );
      if (!branchOk(branch))
        return showError(
          "Вкажіть номер відділення або поштомату (наприклад, Відділення №5).",
        );
    }

    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    client
      .rpc("place_order", {
        p_items: toOrderItems(items),
        p_name: name,
        p_phone: phone,
        p_delivery: delivery,
        p_np_city: delivery === "nova_poshta" ? city : null,
        p_np_branch: delivery === "nova_poshta" ? branch : null,
        p_comment: $("co-comment").value.trim() || null,
      })
      .then(function (res) {
        btn.disabled = false;
        if (res.error) {
          // Повідомлення place_order уже українською; решту — загальною фразою
          var text = res.error.message || "";
          if (/JWT|not authenticated|увійти/i.test(text)) {
            window.location.href = "account.html?next=checkout.html";
            return;
          }
          showError(
            /[а-яіїєґ]/i.test(text)
              ? text
              : "Не вдалося оформити замовлення. Спробуйте ще раз.",
          );
          return;
        }
        cartApi.clear();
        window.location.href =
          "account.html?order=" + encodeURIComponent(res.data) + "#orders";
      });
  });

  // Старт: потрібна сесія і непорожній кошик
  Promise.all([client.auth.getSession(), cartApi.ready]).then(
    function (results) {
      var session = results[0].data && results[0].data.session;
      if (!session) {
        window.location.href = "account.html?next=checkout.html";
        return;
      }
      var items = cartApi.items();
      if (!items.length) {
        showStatus("Кошик порожній. Додайте товари з каталогу.", true);
        return;
      }
      renderSummary(items);
      var meta = session.user.user_metadata || {};
      client
        .from("profiles")
        .select("full_name, phone")
        .eq("id", session.user.id)
        .maybeSingle()
        .then(function (res) {
          var p = res.data || {};
          if (!$("co-name").value)
            $("co-name").value = p.full_name || meta.full_name || "";
          if (!$("co-phone").value)
            $("co-phone").value = p.phone || meta.phone || "";
        });
      statusBox.classList.add("hidden");
      view.classList.remove("hidden");
    },
  );
})();
