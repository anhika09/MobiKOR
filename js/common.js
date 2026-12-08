/* ==========================================================================
   MobiKOR — Scripts (Navigation, Theme, Carousels, Filters, Cart)
   ========================================================================== */

// ---------- Form validation feedback ----------
(function () {
  var fieldSelector =
    'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]), select, textarea';
  var contactFormSelector = "#contacts form";
  var errorElements = new WeakMap();
  var successElements = new WeakMap();
  var errorSequence = 0;

  function getErrorMessage(field) {
    if (field.validity.valueMissing) return "Заповніть це поле.";
    if (field.validity.patternMismatch && field.title) return field.title;
    if (field.validity.typeMismatch) return "Перевірте формат введених даних.";
    if (
      field.validity.rangeOverflow ||
      field.validity.rangeUnderflow ||
      field.validity.stepMismatch
    ) {
      return "Введіть значення в допустимому діапазоні.";
    }
    return "Перевірте коректність введених даних.";
  }

  function showError(field, message) {
    var error = errorElements.get(field);
    if (!error) {
      error = document.createElement("span");
      error.id = field.id
        ? field.id + "-error"
        : "field-error-" + ++errorSequence;
      error.className = "field-error";
      error.setAttribute("role", "alert");
      errorElements.set(field, error);

      var anchor = field.matches('input[type="checkbox"]')
        ? field.closest("label")
        : field;
      anchor.insertAdjacentElement("afterend", error);
    }

    error.textContent = message;
    field.setAttribute("aria-invalid", "true");
    var descriptions = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter(Boolean);
    if (descriptions.indexOf(error.id) === -1) descriptions.push(error.id);
    field.setAttribute("aria-describedby", descriptions.join(" "));
  }

  function clearError(field) {
    var error = errorElements.get(field);
    if (!error) return;

    error.remove();
    errorElements.delete(field);
    field.removeAttribute("aria-invalid");

    var descriptions = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter(function (id) {
        return id && id !== error.id;
      });
    if (descriptions.length)
      field.setAttribute("aria-describedby", descriptions.join(" "));
    else field.removeAttribute("aria-describedby");
  }

  function clearSuccess(form) {
    var success = successElements.get(form);
    if (!success) return;

    success.remove();
    successElements.delete(form);
  }

  function showSuccess(form) {
    clearSuccess(form);
    var success = document.createElement("p");
    success.className = "form-success";
    success.setAttribute("role", "status");
    success.textContent = "Дякуємо! Ваша заявка прийнята.";
    form.insertAdjacentElement("afterend", success);
    successElements.set(form, success);
    alert(
      "Дякуємо! Ваша заявка прийнята. Чекайте на зворотній зв'язок від нашого менеджера на вказаний номер телефону або електронну пошту. ",
    );
  }

  function validateField(field) {
    return field.validity.valid ? "" : getErrorMessage(field);
  }

  document.addEventListener(
    "invalid",
    function (event) {
      var field = event.target;
      if (!(field instanceof Element) || !field.matches(fieldSelector)) return;
      showError(field, getErrorMessage(field));
    },
    true,
  );

  function clearValidFieldError(event) {
    var field = event.target;
    if (!(field instanceof Element)) return;

    var isContactAgreement =
      field.matches('input[type="checkbox"]') &&
      field.closest(contactFormSelector);
    if (!field.matches(fieldSelector) && !isContactAgreement) return;

    if (field.validity.valid) clearError(field);
    else if (errorElements.has(field)) {
      showError(field, getErrorMessage(field));
    }

    var form = field.closest(contactFormSelector);
    if (form) clearSuccess(form);
  }

  document.addEventListener("input", clearValidFieldError, true);
  document.addEventListener("change", clearValidFieldError, true);

  var contactForm = document.querySelector(contactFormSelector);
  if (!contactForm) return;

  var phoneField = contactForm.querySelector('[name="phone"]');
  phoneField.addEventListener("blur", function () {
    var message = validatePhone(phoneField);
    if (message) showError(phoneField, message);
    else clearError(phoneField);
  });

  var validations = [
    {
      field: contactForm.querySelector('[name="request-type"]'),
      validate: validateField,
    },
    {
      field: contactForm.querySelector('[name="name"]'),
      validate: validateField,
    },
    {
      field: contactForm.querySelector('[name="email"]'),
      validate: validateField,
    },
    {
      field: contactForm.querySelector('[name="phone"]'),
      validate: validateField,
    },
    {
      field: contactForm.querySelector('[name="message"]'),
      validate: validateField,
    },
    {
      field: contactForm.querySelector('[name="consent"]'),
      validate: validateField,
    },
  ];

  contactForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearSuccess(contactForm);

    var firstInvalidField = null;
    validations.forEach(function (validation) {
      var message = validation.validate(validation.field);
      if (message) {
        showError(validation.field, message);
        if (!firstInvalidField) firstInvalidField = validation.field;
      } else {
        clearError(validation.field);
      }
    });

    if (firstInvalidField) {
      firstInvalidField.focus();
      return;
    }
    sendContact(contactForm);
  });

  // Відправка заявки в базу (Supabase → функція submit_contact). Заявки бачить адмінка.
  function sendContact(form) {
    var button = form.querySelector('button[type="submit"]');
    var trap = form.querySelector('[name="company"]');
    if (trap && trap.value) {
      showSuccess(form);
      form.reset();
      return;
    } // бот заповнив приховане поле
    var cfg = window.MobiKORCatalog && window.MobiKORCatalog.config;
    if (!cfg || !window.fetch) {
      showSendError(
        form,
        "Не вдалося надіслати заявку. Зателефонуйте нам, будь ласка.",
      );
      return;
    }
    var value = function (name) {
      var f = form.querySelector('[name="' + name + '"]');
      return f ? f.value.trim() : "";
    };
    if (button) button.disabled = true;
    fetch(cfg.url + "/rest/v1/rpc/submit_contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.key },
      body: JSON.stringify({
        p_type: value("request-type"),
        p_name: value("name") || null,
        p_email: value("email"),
        p_phone: value("phone"),
        p_message: value("message") || null,
      }),
    })
      .then(function (res) {
        if (res.ok) {
          showSuccess(form);
          form.reset();
          return;
        }
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (body) {
            var text = body && body.message;
            showSendError(
              form,
              /[а-яіїєґ]/i.test(text || "")
                ? text
                : "Не вдалося надіслати заявку. Спробуйте ще раз.",
            );
          });
      })
      .catch(function () {
        showSendError(
          form,
          "Немає зв’язку з сервером. Перевірте інтернет і спробуйте ще раз.",
        );
      })
      .then(function () {
        if (button) button.disabled = false;
      });
  }

  function showSendError(form, text) {
    clearSuccess(form);
    var box = document.createElement("p");
    box.className = "field-error";
    box.setAttribute("role", "alert");
    box.textContent = text;
    form.insertAdjacentElement("afterend", box);
    successElements.set(form, box);
  }
})();

// ---------- 1. Перемикач теми (Dark / Light) ----------
(function () {
  var root = document.documentElement;
  var btn = document.getElementById("theme-toggle");
  if (!btn) return;

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var icon = btn.querySelector("i");
    if (icon) icon.className = theme === "dark" ? "bi bi-sun" : "bi bi-moon";
    btn.removeAttribute("aria-pressed");
    btn.setAttribute(
      "aria-label",
      theme === "dark"
        ? "Перемкнути на світлу тему"
        : "Перемкнути на темну тему",
    );
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta)
      meta.setAttribute("content", theme === "dark" ? "#0a1020" : "#f2f5fa");
  }

  var savedTheme = root.getAttribute("data-theme") || "dark";
  apply(savedTheme);

  btn.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    apply(next);
    try {
      localStorage.setItem("theme", next);
    } catch (error) {
      console.warn("Theme preference could not be saved.", error);
    }
  });
})();

// ---------- 2. Мобільне меню (Hamburger) ----------
(function () {
  var toggle = document.getElementById("menu-toggle");
  var navigation = document.getElementById("primary-navigation");
  if (!toggle || !navigation) return;

  var icon = toggle.querySelector("i");

  function closeMenu() {
    navigation.classList.add("hidden");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Відкрити меню");
    if (icon) {
      icon.classList.remove("bi-x-lg");
      icon.classList.add("bi-list");
    }
  }

  function openMenu() {
    navigation.classList.remove("hidden");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Закрити меню");
    if (icon) {
      icon.classList.remove("bi-list");
      icon.classList.add("bi-x-lg");
    }
    var firstLink = navigation.querySelector("a");
    if (firstLink) firstLink.focus();
  }

  toggle.addEventListener("click", function (event) {
    event.stopPropagation();
    if (toggle.getAttribute("aria-expanded") === "true") closeMenu();
    else openMenu();
  });

  navigation.addEventListener("click", function (event) {
    if (event.target.closest("a")) closeMenu();
  });

  document.addEventListener("click", function (event) {
    if (!toggle.contains(event.target) && !navigation.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (toggle.getAttribute("aria-expanded") !== "true") return;

    if (event.key === "Escape") {
      closeMenu();
      toggle.focus();
      return;
    }

    if (event.key === "Tab") {
      var links = Array.from(
        navigation.querySelectorAll("a[href], button:not(:disabled)"),
      );
      var focusable = [toggle].concat(links);
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  var desktopQuery = window.matchMedia("(min-width: 768px)");
  if (desktopQuery.addEventListener)
    desktopQuery.addEventListener("change", function (event) {
      if (event.matches) closeMenu();
    });
  else
    desktopQuery.addListener(function (event) {
      if (event.matches) closeMenu();
    });
})();

// ---------- 3. Динаміка карток для мобільних пристроїв (Touch Tactile Dynamics) ----------
(function () {
  var touchTargetSelector =
    ".card-lift, .step-card-hover, .button, .product-item";
  var activeTouchEl = null;
  var touchTimer = null;

  document.addEventListener(
    "touchstart",
    function (event) {
      var el = event.target.closest(touchTargetSelector);
      if (!el) return;
      if (activeTouchEl && activeTouchEl !== el) {
        activeTouchEl.classList.remove("is-touch-active");
      }
      activeTouchEl = el;
      el.classList.add("is-touch-active");
    },
    { passive: true },
  );

  document.addEventListener(
    "touchend",
    function () {
      if (!activeTouchEl) return;
      var el = activeTouchEl;
      clearTimeout(touchTimer);
      touchTimer = setTimeout(function () {
        el.classList.remove("is-touch-active");
      }, 250);
      activeTouchEl = null;
    },
    { passive: true },
  );

  document.addEventListener(
    "touchcancel",
    function () {
      if (activeTouchEl) {
        activeTouchEl.classList.remove("is-touch-active");
        activeTouchEl = null;
      }
    },
    { passive: true },
  );
})();

// ---------- 4. Поява карток при прокручуванні ----------
(function () {
  var revealItems = document.querySelectorAll(".card-lift:not([data-aos])");
  if (!revealItems.length) return;

  revealItems.forEach(function (item, index) {
    item.classList.add("reveal");
    item.style.setProperty("--i", String(index % 5));
  });

  if (!("IntersectionObserver" in window)) {
    revealItems.forEach(function (item) {
      item.classList.add("is-visible");
    });
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 },
  );
  revealItems.forEach(function (item) {
    observer.observe(item);
  });
})();

// ---------- 5. Video motion preference ----------
(function () {
  var video = document.querySelector(".hero video");
  if (!video) return;

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function syncPlayback() {
    if (motionQuery.matches) {
      video.pause();
      return;
    }

    video.play().catch(function (error) {
      if (motionQuery.matches && error && error.name === "AbortError") return;
      console.warn("Hero video could not start playback.", error);
    });
  }

  syncPlayback();
  if (motionQuery.addEventListener)
    motionQuery.addEventListener("change", syncPlayback);
  else motionQuery.addListener(syncPlayback);
})();

// ---------- 6. Ініціалізація плагіна AOS.js (Animate On Scroll) ----------
(function () {
  function initAOS() {
    if (typeof AOS === "undefined") return;
    // На мобільних fade-left/right виштовхують елементи за край екрана → хедер «їде».
    // Замінюємо їх на fade-up, який не створює горизонтального переповнення.
    if (window.matchMedia("(max-width: 767px)").matches) {
      document.querySelectorAll('[data-aos="fade-left"], [data-aos="fade-right"]').forEach(function (el) {
        el.setAttribute("data-aos", "fade-up");
      });
    }
    var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    AOS.init({
      duration: 650,
      easing: "ease-out-cubic",
      once: true,
      offset: 50,
      disable: motionQuery.matches ? true : false,
    });

    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", function (e) {
        if (e.matches) {
          document.querySelectorAll("[data-aos]").forEach(function (el) {
            el.classList.add("aos-animate");
          });
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAOS);
  } else {
    initAOS();
  }
})();
