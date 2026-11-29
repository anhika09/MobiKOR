// ==========================================================================
// MobiKOR — сторінка товару (product.html?slug=...)
// Дані: js/catalog-api.js → Supabase. Галерея: Swiper (thumbs) + GLightbox.
// Увесь текст із БД вставляється через esc() / textContent.
// ==========================================================================
(function () {
  var catalog = window.MobiKORCatalog;
  var statusBox = document.getElementById('product-status');
  var statusText = document.getElementById('product-status-text');
  var statusActions = document.getElementById('product-status-actions');
  var retryBtn = document.getElementById('product-retry');
  var view = document.getElementById('product-view');
  if (!statusBox || !view) return;
 
  var slug = new URLSearchParams(window.location.search).get('slug') || '';
  var motionReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
 
  function $(id) { return document.getElementById(id); }
 
  function showStatus(text, opts) {
    opts = opts || {};
    view.classList.add('hidden');
    statusBox.classList.remove('hidden');
    statusText.textContent = text;
    statusActions.hidden = !opts.actions;
    retryBtn.hidden = !opts.retry;
  }
 
  function setMeta(p) {
    document.title = p.name + ' — MobiKOR';
    var meta = document.querySelector('meta[name="description"]');
    if (meta && p.description) meta.setAttribute('content', p.description.slice(0, 160));
    $('crumb-name').textContent = p.name;
  }
 
  function renderInfo(p) {
    var esc = catalog.esc;
    $('product-brand').textContent = p.brand;
    $('product-name').textContent = p.name;
 
    var stock = $('product-stock');
    stock.textContent = p.inStock ? '● В наявності' : '○ Очікується постачання';
    stock.className = 'text-sm font-medium mb-5 ' + (p.inStock ? 'text-success' : 'text-text-muted');
 
    $('product-price').textContent = catalog.formatPrice(p.price);
    $('product-old-price').textContent = p.oldPrice ? catalog.formatPrice(p.oldPrice) : '';
 
    var badge = $('product-badge');
    if (p.badge) {
      badge.textContent = p.badge;
      badge.className = 'absolute top-3 left-3 z-10 px-2 py-0.5 rounded-md text-sm font-bold uppercase ' +
        (p.badgeTone === 'success' ? 'bg-success/20 text-success border border-success/30' : 'bg-accent text-white');
    }
 
    // Та сама кнопка, що й на картці: cart.js ловить її делегуванням
    $('product-buy').innerHTML = p.inStock
      ? '<button type="button" class="btn-add-to-cart button button--primary w-full py-3 text-base" data-id="' + esc(p.id) +
        '" data-name="' + esc(p.name) + '" data-price="' + esc(p.price) + '"><i class="bi bi-cart-plus" aria-hidden="true"></i> Додати в кошик</button>'
      : '<a href="index.html#contacts" class="button button--secondary w-full py-3 text-base no-underline"><i class="bi bi-bell" aria-hidden="true"></i> Повідомити про надходження</a>';
 
    if (p.description) $('product-description').textContent = p.description;
    else $('product-desc-block').classList.add('hidden');
 
    if (p.specs.length) {
      $('product-specs').innerHTML = p.specs.map(function (s) {
        return '<div class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm">' +
          '<dt class="text-text-muted">' + esc(s.name) + '</dt>' +
          '<dd class="m-0 text-text font-medium">' + esc(s.value) + '</dd></div>';
      }).join('');
    } else {
      $('product-specs-block').classList.add('hidden');
    }
  }
 
  function renderGallery(p) {
    var esc = catalog.esc;
    var slides = $('product-slides');
    var thumbs = $('product-thumbs');
    var thumbsWrap = $('product-thumbs-wrap');
    var arrows = document.querySelectorAll('.product-gallery-prev, .product-gallery-next');
 
    if (!p.images.length) {
      slides.innerHTML = '<div class="swiper-slide"><div class="aspect-square flex items-center justify-center text-8xl text-accent-text">' +
        '<i class="bi ' + esc(p.icon) + '" aria-hidden="true"></i></div></div>';
      thumbsWrap.classList.add('hidden');
      arrows.forEach(function (a) { a.classList.add('hidden'); });
      return;
    }
 
    slides.innerHTML = p.images.map(function (img, i) {
      return '<div class="swiper-slide">' +
        '<a href="' + esc(img.url) + '" class="product-zoom glightbox block aspect-square overflow-hidden cursor-zoom-in" data-gallery="product" data-title="' + esc(p.name) + '" aria-label="Відкрити фото ' + (i + 1) + ' на весь екран">' +
        '<img src="' + esc(img.url) + '" alt="' + esc(img.alt) + '" class="w-full h-full object-contain p-4 select-none" ' + (i ? 'loading="lazy" ' : '') + 'draggable="false">' +
        '</a></div>';
    }).join('');
 
    if (p.images.length > 1) {
      thumbs.innerHTML = p.images.map(function (img) {
        return '<div class="swiper-slide !w-20 sm:!w-24 cursor-pointer">' +
          '<div class="aspect-square rounded-xl border border-border bg-surface-raised overflow-hidden">' +
          '<img src="' + esc(img.url) + '" alt="" loading="lazy" class="w-full h-full object-contain p-1.5"></div></div>';
      }).join('');
    } else {
      thumbsWrap.classList.add('hidden');
      arrows.forEach(function (a) { a.classList.add('hidden'); });
    }
    $('product-zoom-hint').classList.remove('hidden');
 
    if (typeof Swiper !== 'undefined') {
      var thumbsSwiper = p.images.length > 1 ? new Swiper('.product-thumbs-swiper', {
        slidesPerView: 'auto',
        spaceBetween: 10,
        watchSlidesProgress: true,
        freeMode: true
      }) : null;
      new Swiper('.product-main-swiper', {
        speed: motionReduced ? 0 : 400,
        spaceBetween: 10,
        keyboard: { enabled: true },
        navigation: { nextEl: '.product-gallery-next', prevEl: '.product-gallery-prev' },
        thumbs: thumbsSwiper ? { swiper: thumbsSwiper } : undefined,
        a11y: { prevSlideMessage: 'Попереднє фото', nextSlideMessage: 'Наступне фото' }
      });
    }
 
    if (typeof GLightbox !== 'undefined') {
      GLightbox({ selector: '.glightbox', touchNavigation: true, loop: true, zoomable: true });
    }
 
    // Збільшення при наведенні (лише миша, і не при «зменшеному русі»)
    if (finePointer && !motionReduced) {
      document.querySelectorAll('.product-zoom').forEach(function (link) {
        var img = link.querySelector('img');
        img.style.transition = 'transform .2s ease-out';
        link.addEventListener('mousemove', function (e) {
          var r = link.getBoundingClientRect();
          img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%';
          img.style.transform = 'scale(1.8)';
        });
        link.addEventListener('mouseleave', function () { img.style.transform = ''; });
      });
    }
  }
 
  function load() {
    if (!catalog) {
      showStatus('Не вдалося завантажити товар. Оновіть сторінку.', { actions: true });
      return;
    }
    if (!slug) {
      showStatus('Товар не вказано. Оберіть його в каталозі.', { actions: true });
      return;
    }
    showStatus('Завантажуємо товар…');
    catalog.loadBySlug(slug)
      .then(function (p) {
        if (!p) {
          showStatus('Товар не знайдено або його знято з продажу.', { actions: true });
          return;
        }
        setMeta(p);
        renderInfo(p);
        statusBox.classList.add('hidden');
        view.classList.remove('hidden');
        renderGallery(p); // після показу, щоб Swiper правильно виміряв ширину
      })
      .catch(function (error) {
        console.error('Товар не завантажено.', error);
        showStatus('Не вдалося завантажити товар. Перевірте з’єднання з інтернетом.', { actions: true, retry: true });
      });
  }
 
  retryBtn.addEventListener('click', load);
  load();
})();
 