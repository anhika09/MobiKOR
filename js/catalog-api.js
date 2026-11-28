// ==========================================================================
// MobiKOR — читання каталогу з Supabase (REST, без сторонніх бібліотек).
// Ключ нижче — ПУБЛІЧНИЙ (publishable). 
// ==========================================================================
(function () {
  var SUPABASE_URL = 'https://fnpadvsfnznakhamphhd.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_EUzPCYUjpVOZbX1zJfg95w_Po_ltslA';
  var IMAGE_BUCKET = 'product-images';
  var TIMEOUT_MS = 8000;

  var SELECT = [
    'id_product', 'sku', 'name_product', 'brand', 'price', 'old_price', 'stock_qty',
    'popularity', 'badge', 'badge_tone', 'icon',
    'category(slug,name_category,icon,sort_order)',
    'product_image(file_path,alt,sort_order)'
  ].join(',');

  var request = null; // один запит на сторінку, спільний для магазину, каруселі й кошика

  function safeIcon(value) {
    return /^bi-[a-z0-9-]+$/.test(value || '') ? value : null;
  }

  function imageUrl(path) {
    return SUPABASE_URL + '/storage/v1/object/public/' + IMAGE_BUCKET + '/' +
      String(path).split('/').map(encodeURIComponent).join('/');
  }

  function normalize(row) {
    var category = row.category || {};
    var images = (row.product_image || []).slice().sort(function (a, b) { return a.sort_order - b.sort_order; });
    var stockQty = Number(row.stock_qty) || 0;
    return {
      id: String(row.id_product),
      sku: row.sku,
      name: row.name_product,
      brand: row.brand || '',
      price: Number(row.price) || 0,
      oldPrice: row.old_price != null ? Number(row.old_price) : null,
      stockQty: stockQty,
      inStock: stockQty > 0,
      popularity: Number(row.popularity) || 0,
      badge: row.badge || '',
      badgeTone: row.badge_tone === 'success' ? 'success' : 'accent',
      icon: safeIcon(row.icon) || safeIcon(category.icon) || 'bi-box',
      category: category.slug || '',
      categoryName: category.name_category || '',
      categorySort: Number(category.sort_order) || 0,
      image: images.length ? imageUrl(images[0].file_path) : null,
      imageAlt: images.length ? (images[0].alt || row.name_product) : ''
    };
  }

  function load() {
    if (request) return request;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    var url = SUPABASE_URL + '/rest/v1/product?select=' + encodeURIComponent(SELECT) +
      '&is_active=eq.true&order=popularity.desc,id_product.asc';

    request = fetch(url, {
      headers: { apikey: SUPABASE_KEY, Accept: 'application/json' },
      signal: controller ? controller.signal : undefined
    })
      .then(function (response) {
        if (!response.ok) throw new Error('Supabase HTTP ' + response.status);
        return response.json();
      })
      .then(function (rows) {
        if (!Array.isArray(rows)) throw new TypeError('Unexpected catalog response.');
        return rows.map(normalize);
      })
      .finally(function () { if (timer) clearTimeout(timer); });

    request.catch(function () { request = null; }); // дозволяємо повторну спробу
    return request;
  }

  // Будь-який текст із БД вставляємо в HTML лише через цю функцію.
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatPrice(value, unit) {
    return Number(value).toLocaleString('uk-UA') + ' ' + (unit || '₴');
  }

  window.MobiKORCatalog = { load: load, esc: esc, formatPrice: formatPrice };
})();
