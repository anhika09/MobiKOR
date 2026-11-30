// ==========================================================================
// MobiKOR — Swiper.js Carousels with Enhanced Swipe & Touch (Home Page)
// ==========================================================================

// 1. Swiper фото майстерні у розділі "Про нас"
(function () {
  var aboutEl = document.querySelector(".about-swiper");
  if (!aboutEl || typeof Swiper === "undefined") return;

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  var aboutSwiper = new Swiper(aboutEl, {
    loop: true,
    effect: "slide",
    speed: 600,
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
          delay: 4500,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        },
    navigation: {
      nextEl: "#about-photo-next",
      prevEl: "#about-photo-prev",
    },
    pagination: {
      el: ".about-swiper-pagination",
      clickable: true,
    },
    keyboard: {
      enabled: true,
    },
    a11y: {
      prevSlideMessage: "Попереднє фото",
      nextSlideMessage: "Наступне фото",
      paginationBulletMessage: "Перейти до слайду {{index}}",
    },
  });

  aboutEl.addEventListener("focusin", function () {
    if (aboutSwiper && aboutSwiper.autoplay && aboutSwiper.autoplay.running) {
      aboutSwiper.autoplay.stop();
    }
  });

  aboutEl.addEventListener("focusout", function () {
    if (
      aboutSwiper &&
      aboutSwiper.autoplay &&
      !aboutSwiper.autoplay.running &&
      !motionQuery.matches
    ) {
      aboutSwiper.autoplay.start();
    }
  });
})();

// 2. Swiper популярних товарів у розділі "Магазин" (Головна)
(function () {
  var productsEl = document.querySelector(".products-swiper");
  var statusEl = document.querySelector("#shop .carousel-status");
  if (!productsEl || typeof Swiper === "undefined") return;

  var productsSwiper = new Swiper(productsEl, {
    slidesPerView: 1.15,
    spaceBetween: 16,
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
    watchOverflow: true,
    mousewheel: {
      forceToAxis: true,
      releaseOnEdges: true,
    },
    navigation: {
      nextEl: "#shop-next",
      prevEl: "#shop-prev",
    },
    pagination: {
      el: ".products-swiper-pagination",
      clickable: true,
      dynamicBullets: true,
    },
    keyboard: {
      enabled: true,
    },
    breakpoints: {
      480: {
        slidesPerView: 1.5,
        spaceBetween: 16,
      },
      640: {
        slidesPerView: 2,
        spaceBetween: 20,
      },
      768: {
        slidesPerView: 3,
        spaceBetween: 20,
      },
      1024: {
        slidesPerView: 3,
        spaceBetween: 20,
      },
      1280: {
        slidesPerView: 4,
        spaceBetween: 24,
      },
    },
    on: {
      init: function (swiper) {
        if (statusEl) {
          statusEl.textContent = "Товар 1 із " + swiper.slides.length;
        }
      },
      slideChange: function (swiper) {
        if (statusEl) {
          statusEl.textContent =
            "Товар " + (swiper.activeIndex + 1) + " із " + swiper.slides.length;
        }
      },
    },
    a11y: {
      prevSlideMessage: "Попередній товар",
      nextSlideMessage: "Наступний товар",
    },
  });

  // Підміняємо статичні слайди на топ-6 товарів із БД.
  // Якщо БД недоступна — лишаються слайди з HTML, карусель працює як раніше.
  var catalog = window.MobiKORCatalog;
  var wrapper = productsEl.querySelector(".swiper-wrapper");
  if (!catalog || !wrapper) return;

  function renderSlide(p) {
    var esc = catalog.esc;
    var media = p.image
      ? '<img src="' +
        esc(p.image) +
        '" alt="' +
        esc(p.imageAlt) +
        '" loading="lazy" class="w-full h-full object-contain p-3 transition-transform duration-300 hover:scale-105">'
      : '<i class="bi ' + esc(p.icon) + '" aria-hidden="true"></i>';
    var stockLine = p.inStock
      ? '<p class="text-sm text-success mb-2">● В наявності</p>'
      : p.variants.length && catalog.allowPreorder
        ? '<p class="text-sm text-text-muted mb-2">○ Під замовлення</p>'
        : '<p class="text-sm text-text-muted mb-2">○ Очікується постачання</p>';
    return (
      '<div class="swiper-slide h-auto">' +
      '<article class="card-lift p-5 sm:p-6 rounded-card bg-surface border border-border flex flex-col justify-between h-full min-h-[380px] w-full">' +
      "<div>" +
      '<a href="' +
      esc(p.url) +
      '" class="product-media aspect-square rounded-xl bg-surface-raised flex items-center justify-center text-5xl text-accent-text mb-3.5 overflow-hidden" tabindex="-1" aria-hidden="true">' +
      media +
      "</a>" +
      '<span class="text-sm font-semibold text-text-muted">' +
      esc(p.brand) +
      "</span>" +
      '<h3 class="text-h3 font-semibold text-text mt-1 mb-1 leading-snug"><a href="' +
      esc(p.url) +
      '" class="text-text hover:text-accent-text no-underline transition-colors">' +
      esc(p.name) +
      "</a></h3>" +
      catalog.swatchesHtml(p.variants, "sm") +
      stockLine +
      "</div>" +
      "<div>" +
      '<p class="text-lg font-bold text-accent-text mb-3">' +
      esc(catalog.formatPrice(p.price, "грн")) +
      "</p>" +
      '<a href="' +
      esc(p.url) +
      '" class="button h-10 w-full rounded-control bg-surface-raised border border-border text-sm font-semibold text-text hover:border-accent-text transition-colors no-underline flex items-center justify-center">Переглянути товар</a>' +
      "</div>" +
      "</article>" +
      "</div>"
    );
  }

  catalog
    .load()
    .then(function (products) {
      var top = products.slice(0, 6); // уже відсортовано за популярністю
      if (!top.length) return;
      wrapper.innerHTML = top.map(renderSlide).join("");
      productsSwiper.update();
      productsSwiper.slideTo(0, 0);
      if (statusEl)
        statusEl.textContent = "Товар 1 із " + productsSwiper.slides.length;
    })
    .catch(function (error) {
      console.warn(
        "Каталог недоступний, показуємо статичні товари з HTML.",
        error,
      );
    });
})();
