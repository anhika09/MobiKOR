// ---------- 8. Інтерактивний Кошик (Cart Slide-over) ----------
(function () {
  var openBtn = document.getElementById('cart-open-btn');
  var closeBtn = document.getElementById('cart-close-btn');
  var drawer = document.getElementById('cart-drawer');
  var panel = document.getElementById('cart-drawer-panel');
  var container = document.getElementById('cart-items-container');
  var totalEl = document.getElementById('cart-total-price');
  var badge = document.getElementById('cart-badge');
  var closeTimer = null;
  var previousOverflow = '';
 
  function readCart() {
    try {
      var stored = localStorage.getItem('mobikor-cart');
      if (!stored) return [];
      var parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) throw new TypeError('Stored cart is not an array.');
      return parsed.filter(function (item) {
        return item && (typeof item.id === 'string' || typeof item.id === 'number') &&
          typeof item.name === 'string' && Number.isFinite(item.price) &&
          Number.isInteger(item.quantity) && item.quantity > 0;
      });
    } catch (error) {
      console.error('Cart data could not be loaded.', error);
      return [];
    }
  }
 
  var cart = readCart();
 
  function saveCart() {
    try {
      localStorage.setItem('mobikor-cart', JSON.stringify(cart));
    } catch (error) {
      console.warn('Cart data could not be saved.', error);
    }
  }
 
  // Кнопка «Оформити замовлення» в кошику.
  // Якщо в розмітці кошика вже є кнопка оформлення (з layout.js) — використовуємо її,
  // а не додаємо другу. Нову кнопку створюємо лише коли такої немає.
  var checkoutBtn = null;
  function findExistingCheckout() {
    var scope = panel || drawer;
    if (!scope) return null;
    var candidates = scope.querySelectorAll('a, button');
    for (var i = 0; i < candidates.length; i++) {
      if (/оформ/i.test(candidates[i].textContent || '')) return candidates[i];
    }
    return null;
  }
  function ensureCheckoutButton() {
    if (checkoutBtn) return;
    var existing = findExistingCheckout();
    if (existing) {
      // Копія без старих обробників (стара кнопка могла показувати alert або нічого не робити)
      var fresh = existing.cloneNode(true);
      existing.replaceWith(fresh);
      fresh.id = 'cart-checkout-btn';
      if (fresh.tagName === 'A') {
        fresh.setAttribute('href', 'checkout.html');
      } else {
        fresh.type = 'button';
        fresh.addEventListener('click', function () { window.location.href = 'checkout.html'; });
      }
      checkoutBtn = fresh;
      return;
    }
    if (!totalEl || !totalEl.parentElement) return;
    checkoutBtn = document.createElement('a');
    checkoutBtn.id = 'cart-checkout-btn';
    checkoutBtn.href = 'checkout.html';
    checkoutBtn.className = 'button button--primary w-full mt-3 py-2.5 no-underline flex items-center justify-center gap-2';
    checkoutBtn.innerHTML = '<i class="bi bi-bag-check" aria-hidden="true"></i> Оформити замовлення';
    totalEl.parentElement.insertAdjacentElement('afterend', checkoutBtn);
  }
 
  function updateCartUI() {
    ensureCheckoutButton();
    if (checkoutBtn) checkoutBtn.classList.toggle('hidden', cart.length === 0);
    var quantityTotal = cart.reduce(function (sum, item) { return sum + item.quantity; }, 0);
    if (badge) {
      badge.textContent = String(quantityTotal);
      badge.setAttribute('aria-label', 'Кошик, товарів: ' + quantityTotal);
    }
    if (!container) return;
 
    if (cart.length === 0) {
      var emptyMessage = document.createElement('p');
      emptyMessage.className = 'text-sm text-text-muted text-center py-8';
      emptyMessage.textContent = 'Кошик порожній. Оберіть потрібні товари з каталогу.';
      container.replaceChildren(emptyMessage);
      if (totalEl) totalEl.textContent = '0 ₴';
      return;
    }
 
    var total = 0;
    var rows = cart.map(function (item) {
      total += item.price * item.quantity;
      var row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-3 rounded-control border border-border bg-surface-raised p-3';
 
      var productInfo = document.createElement('div');
      productInfo.className = 'min-w-0 flex-1';
      var name = document.createElement('h3');
      name.className = 'truncate text-sm font-bold text-text';
      name.textContent = item.name;
      var price = document.createElement('p');
      price.className = 'm-0 text-sm font-bold text-accent-text';
      price.textContent = item.price.toLocaleString('uk-UA') + ' ₴';
      productInfo.append(name, price);
      if (item.preorder) {
        var preorderNote = document.createElement('p');
        preorderNote.className = 'm-0 text-xs text-text-muted';
        preorderNote.textContent = (window.MobiKORCatalog && window.MobiKORCatalog.preorderNote) || 'Під замовлення';
        productInfo.appendChild(preorderNote);
      }
 
      var controls = document.createElement('div');
      controls.className = 'flex items-center gap-1';
      [['decrease', '−', 'Зменшити кількість'], ['increase', '+', 'Збільшити кількість']].forEach(function (control) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'button button--secondary button--sm';
        button.setAttribute('data-cart-action', control[0]);
        button.setAttribute('data-id', String(item.id));
        button.setAttribute('aria-label', control[2] + ': ' + item.name);
        button.textContent = control[1];
        controls.appendChild(button);
        if (control[0] === 'decrease') {
          var count = document.createElement('span');
          count.className = 'min-w-8 text-center text-sm font-semibold text-text';
          count.textContent = String(item.quantity);
          controls.appendChild(count);
        }
      });
 
      var removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'button button--secondary button--sm';
      removeButton.setAttribute('data-cart-action', 'remove');
      removeButton.setAttribute('data-id', String(item.id));
      removeButton.setAttribute('aria-label', 'Видалити з кошика: ' + item.name);
      var removeIcon = document.createElement('i');
      removeIcon.className = 'bi bi-trash';
      removeIcon.setAttribute('aria-hidden', 'true');
      removeButton.appendChild(removeIcon);
 
      row.append(productInfo, controls, removeButton);
      return row;
    });
 
    container.replaceChildren.apply(container, rows);
    if (totalEl) totalEl.textContent = total.toLocaleString('uk-UA') + ' ₴';
  }
 
  function openCart() {
    if (!drawer) return;
    if (closeTimer) window.clearTimeout(closeTimer);
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    window.requestAnimationFrame(function () { drawer.classList.add('is-open'); });
    if (closeBtn) closeBtn.focus();
  }
 
  function closeCart() {
    if (!drawer || drawer.classList.contains('hidden')) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = previousOverflow;
    closeTimer = window.setTimeout(function () {
      drawer.classList.add('hidden');
      closeTimer = null;
    }, 300);
    if (openBtn) openBtn.focus();
  }
 
  window.closeCartDrawer = closeCart;
 
  if (openBtn) openBtn.addEventListener('click', openCart);
  if (closeBtn) closeBtn.addEventListener('click', closeCart);
  if (drawer) {
    drawer.addEventListener('click', function (event) {
      if (event.target === drawer) closeCart();
    });
 
    document.addEventListener('keydown', function (event) {
      if (!drawer.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        closeCart();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
 
      var focusable = Array.from(panel.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }
 
  if (container) {
    container.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-cart-action]');
      if (!button) return;
      var id = button.getAttribute('data-id');
      var item = cart.find(function (entry) { return String(entry.id) === id; });
      if (!item) return;
 
      var action = button.getAttribute('data-cart-action');
      if (action === 'increase') item.quantity += 1;
      else if (action === 'decrease') {
        item.quantity -= 1;
        if (item.quantity <= 0) cart = cart.filter(function (entry) { return entry !== item; });
      } else if (action === 'remove') cart = cart.filter(function (entry) { return entry !== item; });
      saveCart();
      updateCartUI();
    });
  }
 
  // Делегування: кнопки «В кошик» тепер з'являються після завантаження каталогу з БД
  document.addEventListener('click', function (event) {
    var btn = event.target.closest && event.target.closest('.btn-add-to-cart');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var name = btn.getAttribute('data-name');
    var price = parseFloat(btn.getAttribute('data-price')) || 0;
    var preorder = btn.getAttribute('data-preorder') === '1';
    // id = «товар» або «товар:колір», тож кожен колір — окремий рядок кошика
    var existing = cart.find(function (item) { return String(item.id) === id; });
    if (existing) existing.quantity += 1;
    else cart.push({ id: id, name: name, price: price, quantity: 1, preorder: preorder });
    saveCart();
    updateCartUI();
    openCart();
  });
 
  // Ціни й назви в кошику беремо з БД, а не з localStorage:
  // так підміна ціни в DevTools не змінює суму, а зняті з продажу товари зникають.
  // (Остаточно суму перераховуватиме сервер під час оформлення замовлення.)
  function syncWithCatalog() {
    if (!cart.length || !window.MobiKORCatalog) return Promise.resolve();
    return window.MobiKORCatalog.load()
      .then(function (products) {
        var byId = {};
        products.forEach(function (p) { byId[p.id] = p; });
        var allowPreorder = window.MobiKORCatalog.allowPreorder;
        cart = cart.filter(function (item) {
          var parts = String(item.id).split(':');
          var p = byId[parts[0]];
          if (!p) return false;                           // товар знято з продажу
          item.price = p.price;
          if (parts.length === 2) {
            var v = p.variants.find(function (x) { return x.id === parts[1]; });
            if (!v) return false;                         // колір прибрали
            if (!v.inStock && !allowPreorder) return false;
            item.name = p.name + ' — ' + v.name;
            item.preorder = !v.inStock;                   // колір закінчився → під замовлення
            return true;
          }
          if (p.variants.length) return false;            // старий рядок без кольору
          item.name = p.name;
          item.preorder = false;
          return p.inStock;
        });
        saveCart();
        updateCartUI();
      })
      .catch(function (error) {
        console.warn('Ціни в кошику не вдалося звірити з каталогом.', error);
      });
  }
 
  updateCartUI();
  var ready = syncWithCatalog();
 
  // Для checkout.html: актуальний (звірений з БД) вміст кошика та очищення після замовлення
  window.MobiKORCart = {
    ready: ready,
    items: function () { return cart.map(function (item) { return Object.assign({}, item); }); },
    clear: function () {
      cart = [];
      saveCart();
      updateCartUI();
    }
  };
})();
 