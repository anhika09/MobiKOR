// ---------- 7. Фільтри та пошук магазину ----------
(function () {
  var searchInput = document.getElementById("catalog-search");
  var btnSearch = document.getElementById("btn-search-trigger");
  var priceMinInput = document.getElementById("price-min");
  var priceMaxInput = document.getElementById("price-max");
  var priceRange = document.getElementById("price-range");
  var priceRangeVal = document.getElementById("price-range-val");
  var btnPriceApply = document.getElementById("btn-price-apply");
  var stockOnly = document.getElementById("stock-only");
  var sortSelect = document.getElementById("sort-select");
  var btnReset = document.getElementById("btn-reset-filters");
  var btnResetEmpty = document.getElementById("btn-reset-empty");
  var productCountEl = document.getElementById("product-count");
  var noProductsEl = document.getElementById("no-products");
  var tagPills = document.querySelectorAll(".tag-pill");
  var productList = document.getElementById("products-catalog-list");
  var filtersPanel = document.getElementById("catalog-filters");
  var activeFilterCount = document.querySelectorAll(".filter-active-count");

  var catList = document.getElementById("filter-cat-list");
  var brandList = document.getElementById("filter-brand-list");
  var catalog = window.MobiKORCatalog;

  if (!productList) return;

  var items = [];
  var priceDefaultMax = 7000; // після завантаження = ціна найдорожчого товару
  var loaded = false; // поки товари не прийшли з БД, фільтри лише оновлюють лічильник
  var desktopFilters = window.matchMedia("(min-width: 1024px)");

  function syncFilterPanel() {
    if (filtersPanel) filtersPanel.open = desktopFilters.matches;
  }

  syncFilterPanel();
  if (desktopFilters.addEventListener)
    desktopFilters.addEventListener("change", syncFilterPanel);
  else desktopFilters.addListener(syncFilterPanel);

  function updateActiveFilterCount() {
    var minPrice = priceMinInput ? parseFloat(priceMinInput.value) || 0 : 0;
    var maxPrice = priceMaxInput
      ? parseFloat(priceMaxInput.value) || 999999
      : 999999;
    var selectedCats = document.querySelectorAll(
      'input[name="cat"]:checked',
    ).length;
    var selectedBrands = document.querySelectorAll(
      'input[name="brand"]:checked',
    ).length;
    var activeCount =
      (searchInput && searchInput.value.trim() ? 1 : 0) +
      (minPrice !== 0 || maxPrice !== priceDefaultMax ? 1 : 0) +
      (stockOnly && stockOnly.checked ? 1 : 0) +
      (selectedCats ? 1 : 0) +
      (selectedBrands ? 1 : 0);

    activeFilterCount.forEach(function (counter) {
      counter.textContent = String(activeCount);
    });
  }

  function filterAndSort() {
    if (!loaded) {
      updateActiveFilterCount();
      return;
    }
    var query = (searchInput ? searchInput.value : "").toLowerCase().trim();
    var minPrice = priceMinInput ? parseFloat(priceMinInput.value) || 0 : 0;
    var maxPrice = priceMaxInput
      ? parseFloat(priceMaxInput.value) || 999999
      : 999999;
    var requireStock = stockOnly ? stockOnly.checked : false;

    // Вибрані категорії
    var selectedCats = Array.from(
      document.querySelectorAll('input[name="cat"]:checked'),
    ).map(function (cb) {
      return cb.value;
    });
    // Вибрані бренди
    var selectedBrands = Array.from(
      document.querySelectorAll('input[name="brand"]:checked'),
    ).map(function (cb) {
      return cb.value;
    });

    var visibleCount = 0;

    items.forEach(function (item) {
      var name = (item.getAttribute("data-name") || "").toLowerCase();
      var brand = item.getAttribute("data-brand") || "";
      var cat = item.getAttribute("data-category") || "";
      var price = parseFloat(item.getAttribute("data-price")) || 0;
      var inStock = item.getAttribute("data-stock") === "1";

      var matchQuery =
        !query ||
        name.includes(query) ||
        brand.toLowerCase().includes(query) ||
        cat.toLowerCase().includes(query);
      var matchPrice = price >= minPrice && price <= maxPrice;
      var matchStock = !requireStock || inStock;
      var matchCat = !selectedCats.length || selectedCats.includes(cat);
      var matchBrand = !selectedBrands.length || selectedBrands.includes(brand);

      if (matchQuery && matchPrice && matchStock && matchCat && matchBrand) {
        item.classList.remove("hidden");
        visibleCount++;
      } else {
        item.classList.add("hidden");
      }
    });

    // Сортування
    var sortType = sortSelect ? sortSelect.value : "pop";
    items.sort(function (a, b) {
      var priceA = parseFloat(a.getAttribute("data-price")) || 0;
      var priceB = parseFloat(b.getAttribute("data-price")) || 0;
      var popA = parseFloat(a.getAttribute("data-pop")) || 0;
      var popB = parseFloat(b.getAttribute("data-pop")) || 0;
      var nameA = a.getAttribute("data-name") || "";
      var nameB = b.getAttribute("data-name") || "";

      if (sortType === "price-asc") return priceA - priceB;
      if (sortType === "price-desc") return priceB - priceA;
      if (sortType === "name") return nameA.localeCompare(nameB);
      return popB - popA;
    });

    items.forEach(function (item) {
      productList.appendChild(item);
    });

    if (productCountEl) productCountEl.textContent = String(visibleCount);
    if (noProductsEl) noProductsEl.classList.toggle("hidden", visibleCount > 0);

    updateActiveFilterCount();
  }

  // Синхронізація повзунка цін
  if (priceRange) {
    priceRange.addEventListener("input", function () {
      if (priceMaxInput) priceMaxInput.value = priceRange.value;
      if (priceRangeVal)
        priceRangeVal.textContent =
          "до " + Number(priceRange.value).toLocaleString("uk-UA") + " ₴";
      filterAndSort();
    });
  }

  if (priceMaxInput) {
    priceMaxInput.addEventListener("input", function () {
      if (priceRange) priceRange.value = priceMaxInput.value;
      if (priceRangeVal)
        priceRangeVal.textContent =
          "до " + Number(priceMaxInput.value).toLocaleString("uk-UA") + " ₴";
      updateActiveFilterCount();
    });
  }
  if (priceMinInput)
    priceMinInput.addEventListener("input", updateActiveFilterCount);

  if (btnPriceApply) btnPriceApply.addEventListener("click", filterAndSort);
  if (searchInput) searchInput.addEventListener("input", filterAndSort);
  if (btnSearch) btnSearch.addEventListener("click", filterAndSort);
  if (stockOnly) stockOnly.addEventListener("change", filterAndSort);
  if (sortSelect) sortSelect.addEventListener("change", filterAndSort);

  // Чекбокси категорій і брендів генеруються з БД, тому слухаємо зміни делегуванням
  if (filtersPanel) {
    filtersPanel.addEventListener("change", function (event) {
      var name = event.target && event.target.name;
      if (name === "cat" || name === "brand") filterAndSort();
    });
  }

  // Клік на теги швидких категорій
  tagPills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      var tag = pill.getAttribute("data-tag");
      tagPills.forEach(function (p) {
        p.classList.remove(
          "border-accent",
          "bg-accent/15",
          "text-accent-text",
          "font-semibold",
        );
        p.classList.add("border-border", "bg-surface");
      });
      pill.classList.remove("border-border", "bg-surface");
      pill.classList.add(
        "border-accent",
        "bg-accent/15",
        "text-accent-text",
        "font-semibold",
      );

      document.querySelectorAll('input[name="cat"]').forEach(function (cb) {
        cb.checked = cb.value === tag;
      });
      filterAndSort();
    });
  });

  // Скидання всіх фільтрів
  function resetAll() {
    if (searchInput) searchInput.value = "";
    if (priceMinInput) priceMinInput.value = 0;
    setPriceMax(priceDefaultMax);
    if (stockOnly) stockOnly.checked = false;
    document
      .querySelectorAll('input[name="cat"], input[name="brand"]')
      .forEach(function (cb) {
        cb.checked = false;
      });
    tagPills.forEach(function (p, i) {
      var isFirst = i === 0;
      p.classList.toggle("border-accent", isFirst);
      p.classList.toggle("bg-accent/15", isFirst);
      p.classList.toggle("text-accent-text", isFirst);
      p.classList.toggle("font-semibold", isFirst);
      p.classList.toggle("border-border", !isFirst);
      p.classList.toggle("bg-surface", !isFirst);
    });
    filterAndSort();
  }

  function setPriceMax(value) {
    if (priceMaxInput) priceMaxInput.value = value;
    if (priceRange) priceRange.value = value;
    if (priceRangeVal)
      priceRangeVal.textContent =
        "до " + Number(value).toLocaleString("uk-UA") + " ₴";
  }

  // Межа ціни за замовчуванням = найдорожчий товар, тож фільтр нічого не ховає
  function applyPriceBounds(products) {
    var top = products.reduce(function (max, p) {
      return Math.max(max, p.price);
    }, 0);
    priceDefaultMax = Math.max(1000, Math.ceil(top / 500) * 500);
    if (priceRange) {
      priceRange.min = "0";
      priceRange.max = String(priceDefaultMax);
    }
    if (priceMaxInput) priceMaxInput.max = String(priceDefaultMax);
    setPriceMax(priceDefaultMax);
  }

  if (btnReset) btnReset.addEventListener("click", resetAll);
  if (btnResetEmpty) btnResetEmpty.addEventListener("click", resetAll);

  // ---------- 7.1 Завантаження товарів із Supabase ----------
  function renderCard(p) {
    var esc = catalog.esc;
    var media = p.image
      ? '<img src="' +
        esc(p.image) +
        '" alt="' +
        esc(p.imageAlt) +
        '" loading="lazy" class="w-full h-full object-contain p-3 transition-transform duration-300 hover:scale-105">'
      : '<i class="bi ' + esc(p.icon) + '" aria-hidden="true"></i>';
    var badgeClass =
      p.badgeTone === "success"
        ? "bg-success/20 text-success border border-success/30"
        : "bg-accent text-white";
    var badge = p.badge
      ? '<span class="absolute top-2 left-2 px-2 py-0.5 rounded-md ' +
        badgeClass +
        ' text-sm font-bold uppercase">' +
        esc(p.badge) +
        "</span>"
      : "";
    var hasColors = p.variants.length > 0;
    var stockLine = p.inStock
      ? '<p class="text-sm text-success font-medium mb-2">● В наявності</p>'
      : hasColors && catalog.allowPreorder
        ? '<p class="text-sm text-text-muted font-medium mb-2">○ Під замовлення</p>'
        : '<p class="text-sm text-text-muted font-medium mb-2">○ Очікується постачання</p>';
    var oldPrice = p.oldPrice
      ? '<span class="text-sm text-text-muted line-through">' +
        esc(catalog.formatPrice(p.oldPrice)) +
        "</span>"
      : "";
    // Товар із кольорами: кнопка веде на сторінку товару, де обирається колір
    var action = hasColors
      ? '<a href="' +
        esc(p.url) +
        '" class="button button--primary w-full text-sm py-2 no-underline" aria-label="Переглянути ' +
        esc(p.name) +
        ' та обрати колір">Переглянути <i class="bi bi-arrow-right" aria-hidden="true"></i></a>'
      : p.inStock
        ? '<button type="button" class="btn-add-to-cart button button--primary w-full text-sm py-2" data-id="' +
          esc(p.id) +
          '" data-name="' +
          esc(p.name) +
          '" data-price="' +
          esc(p.price) +
          '"><i class="bi bi-cart-plus" aria-hidden="true"></i> В кошик</button>'
        : '<a href="index.html#contacts" class="button button--secondary w-full text-sm py-2 no-underline"><i class="bi bi-bell" aria-hidden="true"></i> Повідомити про надходження</a>';

    return (
      '<article class="card-lift product-item p-5 sm:p-6 rounded-2xl border border-border bg-surface flex flex-col justify-between min-h-[400px]"' +
      ' data-category="' +
      esc(p.category) +
      '" data-brand="' +
      esc(p.brand) +
      '" data-price="' +
      esc(p.price) +
      '"' +
      ' data-stock="' +
      (p.inStock ? "1" : "0") +
      '" data-pop="' +
      esc(p.popularity) +
      '" data-name="' +
      esc(p.name) +
      '">' +
      "<div>" +
      '<a href="' +
      esc(p.url) +
      '" class="relative aspect-square rounded-xl bg-surface-raised flex items-center justify-center text-5xl text-accent-text mb-3 overflow-hidden" tabindex="-1" aria-hidden="true">' +
      media +
      badge +
      "</a>" +
      '<span class="text-sm font-semibold text-text-muted">' +
      esc(p.brand) +
      "</span>" +
      '<h3 class="text-h3 font-semibold text-text mt-1 mb-1.5 leading-snug"><a href="' +
      esc(p.url) +
      '" class="text-text hover:text-accent-text no-underline transition-colors">' +
      esc(p.name) +
      "</a></h3>" +
      catalog.swatchesHtml(p.variants) +
      stockLine +
      "</div>" +
      '<div class="pt-3 border-t border-border/60">' +
      '<div class="flex items-baseline justify-between mb-3"><span class="text-xl font-bold text-accent-text">' +
      esc(catalog.formatPrice(p.price)) +
      "</span>" +
      oldPrice +
      "</div>" +
      action +
      "</div>" +
      "</article>"
    );
  }

  function renderCheckboxes(container, name, options) {
    if (!container) return;
    container.innerHTML = options
      .map(function (o) {
        return (
          '<label class="flex items-center gap-2 cursor-pointer hover:text-accent-text transition">' +
          '<input type="checkbox" name="' +
          name +
          '" value="' +
          catalog.esc(o.value) +
          '"> ' +
          catalog.esc(o.label) +
          "</label>"
        );
      })
      .join("");
  }

  function renderFilters(products) {
    var cats = {};
    var brands = {};
    products.forEach(function (p) {
      if (p.category && !cats[p.category])
        cats[p.category] = {
          value: p.category,
          label: p.categoryName || p.category,
          sort: p.categorySort,
        };
      if (p.brand) brands[p.brand] = { value: p.brand, label: p.brand };
    });
    renderCheckboxes(
      catList,
      "cat",
      Object.keys(cats)
        .map(function (k) {
          return cats[k];
        })
        .sort(function (a, b) {
          return a.sort - b.sort || a.label.localeCompare(b.label, "uk");
        }),
    );
    renderCheckboxes(
      brandList,
      "brand",
      Object.keys(brands)
        .map(function (k) {
          return brands[k];
        })
        .sort(function (a, b) {
          return a.label.localeCompare(b.label, "uk");
        }),
    );
  }

  function showStatus(text, withRetry) {
    var box = document.createElement("div");
    box.className =
      "sm:col-span-2 xl:col-span-3 p-12 text-center rounded-2xl border border-border bg-surface";
    box.setAttribute("role", "status");
    var p = document.createElement("p");
    p.className = "text-sm text-text-muted m-0";
    p.textContent = text;
    box.appendChild(p);
    if (withRetry) {
      var retry = document.createElement("button");
      retry.type = "button";
      retry.className = "button button--secondary text-sm mt-4";
      retry.textContent = "Спробувати ще раз";
      retry.addEventListener("click", loadCatalog);
      box.appendChild(retry);
    }
    productList.replaceChildren(box);
    if (noProductsEl) noProductsEl.classList.add("hidden");
  }

  function loadCatalog() {
    if (!catalog) {
      showStatus("Не вдалося завантажити каталог. Оновіть сторінку.", false);
      if (productCountEl) productCountEl.textContent = "0";
      return;
    }
    showStatus("Завантажуємо товари…", false);
    if (productCountEl) productCountEl.textContent = "…";
    productList.setAttribute("aria-busy", "true");

    catalog
      .load()
      .then(function (products) {
        renderFilters(products);
        applyPriceBounds(products);
        productList.innerHTML = products.map(renderCard).join("");
        items = Array.from(productList.querySelectorAll(".product-item"));
        loaded = true;
        filterAndSort();
      })
      .catch(function (error) {
        console.error("Каталог не завантажено.", error);
        showStatus(
          "Не вдалося завантажити товари. Перевірте з’єднання з інтернетом.",
          true,
        );
        if (productCountEl) productCountEl.textContent = "0";
      })
      .finally(function () {
        productList.removeAttribute("aria-busy");
      });
  }

  loadCatalog();
})();

// ---------- 8. Swiper промо-банерів магазину (з свайпінгом) ----------
(function () {
  var promoEl = document.querySelector(".shop-promo-swiper");
  if (!promoEl || typeof Swiper === "undefined") return;

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  new Swiper(promoEl, {
    loop: true,
    speed: 600,
    effect: "slide",
    simulateTouch: true,
    allowTouchMove: true,
    grabCursor: true,
    touchRatio: 1,
    touchAngle: 45,
    threshold: 5,
    resistance: true,
    resistanceRatio: 0.85,
    preventClicks: true,
    preventClicksPropagation: true,
    mousewheel: {
      forceToAxis: true,
      releaseOnEdges: true,
    },
    autoplay: motionQuery.matches
      ? false
      : {
          delay: 5000,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        },
    pagination: {
      el: ".shop-promo-pagination",
      clickable: true,
    },
    keyboard: {
      enabled: true,
    },
    a11y: {
      prevSlideMessage: "Попередній банер",
      nextSlideMessage: "Наступний банер",
      paginationBulletMessage: "Перейти до банеру {{index}}",
    },
  });
})();
