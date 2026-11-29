// ==========================================================================
// MobiKOR — читання каталогу з Supabase (REST, без сторонніх бібліотек).
// Ключ нижче — ПУБЛІЧНИЙ (publishable). Він безпечний у браузері лише тому,
// що на таблицях увімкнено RLS: анонімний відвідувач може тільки читати
// активні товари. Секретний ключ (service_role / secret) сюди НІКОЛИ не кладемо.
// ==========================================================================
(function () {
  var SUPABASE_URL = 'https://fnpadvsfnznakhamphhd.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_EUzPCYUjpVOZbX1zJfg95w_Po_ltslA';
  var IMAGE_BUCKET = 'product-images';
  var TIMEOUT_MS = 8000;
 
  var SELECT = [
    'id_product', 'sku', 'slug', 'name_product', 'brand', 'price', 'old_price', 'stock_qty',
    'popularity', 'badge', 'badge_tone', 'icon',
    'category(slug,name_category,icon,sort_order)',
    'product_image(file_path,alt,sort_order)'
  ].join(',');
 
  var DETAIL_SELECT = SELECT + ',description,specs';
 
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
      slug: row.slug || '',
      url: 'product.html?slug=' + encodeURIComponent(row.slug || ''),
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
      imageAlt: images.length ? (images[0].alt || row.name_product) : '',
      images: images.map(function (img) {
        return { url: imageUrl(img.file_path), alt: img.alt || row.name_product };
      }),
      description: row.description || '',
      specs: Array.isArray(row.specs) ? row.specs.filter(function (s) {
        return s && typeof s.name === 'string' && s.value != null && String(s.value) !== '';
      }).map(function (s) { return { name: s.name, value: String(s.value) }; }) : []
    };
  }
 
  function query(params) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    return fetch(SUPABASE_URL + '/rest/v1/product?' + params, {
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
  }
 
  // Увесь каталог (магазин, карусель на головній, звірка кошика)
  function load() {
    if (request) return request;
    request = query('select=' + encodeURIComponent(SELECT) +
      '&is_active=eq.true&order=popularity.desc,id_product.asc');
    request.catch(function () { request = null; }); // дозволяємо повторну спробу
    return request;
  }
 
  // Один товар для сторінки product.html; null, якщо такого немає або його знято з продажу
  function loadBySlug(slug) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug || '')) return Promise.resolve(null);
    return query('select=' + encodeURIComponent(DETAIL_SELECT) +
      '&is_active=eq.true&slug=eq.' + encodeURIComponent(slug) + '&limit=1')
      .then(function (items) { return items[0] || null; });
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
 
  window.MobiKORCatalog = { load: load, loadBySlug: loadBySlug, esc: esc, formatPrice: formatPrice };
})();
 