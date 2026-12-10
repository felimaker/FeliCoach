// ============================================================================
// FeliCoach Storefront Widget — Zona de Compras tipo Shopify
// 100% alimentada y configurada desde el Panel Administrador Master
// ============================================================================
import {
  fetchStoreProducts,
  fetchStoreSettings,
  createStoreOrder
} from './storeService.js';
import { esc, safeUrl, showToast } from './dialogUtils.js';

const LS_CART = 'fc_store_cart_v1';

function readCart() {
  try {
    const raw = localStorage.getItem(LS_CART);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeCart(cart) {
  try {
    localStorage.setItem(LS_CART, JSON.stringify(cart));
  } catch {
    // ignore
  }
}

function formatMoney(amount, currency = 'USD') {
  const num = Number(amount || 0);
  return `${currency} $${num.toFixed(2)}`;
}

export async function mountStorefront(containerId = 'fc-storefront-root') {
  const root = document.getElementById(containerId);
  if (!root) return;

  const [settings, products] = await Promise.all([
    fetchStoreSettings(),
    fetchStoreProducts({ includeInactive: false })
  ]);

  let activeCategory = 'all';
  let searchQuery = '';
  let cartOpen = false;
  let lastOrder = null;
  let cart = readCart();

  const selectedVariantByProduct = {};
  products.forEach((p) => {
    if (Array.isArray(p.variants) && p.variants.length > 0) {
      selectedVariantByProduct[p.id] = p.variants[0];
    }
  });

  const getCartCount = () => cart.reduce((acc, item) => acc + Number(item.qty || 1), 0);
  const getCartTotal = () =>
    cart.reduce((acc, item) => acc + Number(item.unit_price || 0) * Number(item.qty || 1), 0);

  const addToCart = (product) => {
    const variant = selectedVariantByProduct[product.id] || null;
    const key = `${product.id}::${variant ? variant.id : 'default'}`;
    const unitPrice = variant ? Number(variant.price_amount || product.price_amount) : Number(product.price_amount || 0);
    const existing = cart.find((c) => c.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({
        key,
        product_id: product.id,
        slug: product.slug,
        title: product.title,
        variant_label: variant ? variant.label : product.format_label || 'Estándar',
        unit_price: unitPrice,
        currency: product.currency || settings.currency || 'USD',
        cover_url: product.cover_url || '',
        checkout_url: product.checkout_url || '',
        qty: 1
      });
    }
    writeCart(cart);
    cartOpen = true;
    lastOrder = null;
    showToast(`Agregado al carrito: ${product.title}`, 'success');
    render();
  };

  const render = () => {
    if (settings.is_store_open === false) {
      root.innerHTML = `
        <div class="shadcn-card p-8 text-center">
          <span class="text-xs font-bold uppercase tracking-widest text-vermilion">${esc(settings.store_name)}</span>
          <h3 class="font-display font-bold text-2xl text-obsidian mt-2">Tienda en Mantenimiento Temporal</h3>
          <p class="text-sm text-obsidian/70 mt-2">Vuelve pronto o escríbenos por WhatsApp para adquirir los libros oficiales.</p>
        </div>
      `;
      return;
    }

    const categories = ['all', ...Array.from(new Set(products.map((p) => String(p.category || 'general').toLowerCase())))];
    const filtered = products.filter((p) => {
      const catOk = activeCategory === 'all' || String(p.category || '').toLowerCase() === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const qOk =
        !q ||
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.subtitle || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    const totalQty = getCartCount();
    const totalAmt = getCartTotal();
    const cur = settings.currency || 'USD';

    root.innerHTML = `
      <div class="space-y-6">
        <!-- Header Store tipo Shopify -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-white border border-obsidian/10 shadow-sm">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">${esc(settings.store_name)} · Compra Directa</span>
            <h3 class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian mt-0.5">${esc(settings.store_tagline)}</h3>
            <p class="text-xs text-obsidian/60 mt-1">${esc(settings.shipping_note)}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <input id="fcStoreSearch" type="search" value="${esc(searchQuery)}" placeholder="Buscar libro o producto..." class="px-4 py-2.5 rounded-full border border-obsidian/15 bg-alabaster text-xs w-52 focus:outline-none focus:border-obsidian" />
            <button id="fcOpenCartBtn" type="button" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex items-center gap-2 cursor-pointer">
              <span>🛒 Carrito</span>
              <span class="px-2 py-0.5 rounded-full bg-vermilion text-white text-[11px] font-extrabold">${totalQty}</span>
            </button>
          </div>
        </div>

        <!-- Filtros de Categoría -->
        <div class="flex flex-wrap items-center gap-2">
          ${categories
            .map(
              (cat) => `
            <button type="button" data-store-cat="${esc(cat)}" class="px-4 py-1.5 rounded-full text-xs font-bold capitalize transition-all cursor-pointer ${
              activeCategory === cat
                ? 'bg-obsidian text-white shadow-sm'
                : 'bg-white border border-obsidian/15 text-obsidian/75 hover:border-obsidian/40'
            }">${cat === 'all' ? 'Todo el Catálogo' : esc(cat)}</button>
          `
            )
            .join('')}
        </div>

        <!-- Grid de Productos -->
        ${
          filtered.length === 0
            ? `<div class="shadcn-card p-10 text-center text-sm text-obsidian/65">No hay productos disponibles en esta categoría.</div>`
            : `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                ${filtered
                  .map((p) => {
                    const selVar = selectedVariantByProduct[p.id];
                    const activePrice = selVar ? Number(selVar.price_amount || p.price_amount) : Number(p.price_amount || 0);
                    const hasDiscount = p.compare_at_price && Number(p.compare_at_price) > activePrice;
                    return `
                      <article class="shadcn-card overflow-hidden flex flex-col justify-between bg-white border border-obsidian/10 hover:border-obsidian/30 transition-all" data-store-product="${esc(p.slug)}">
                        <div>
                          <div class="relative aspect-[4/3] bg-alabaster overflow-hidden border-b border-obsidian/10">
                            ${
                              safeUrl(p.cover_url)
                                ? `<img src="${esc(safeUrl(p.cover_url))}" alt="${esc(p.title)}" class="w-full h-full object-cover object-center" loading="lazy" />`
                                : `<div class="w-full h-full flex items-center justify-center text-xs font-bold text-obsidian/40">${esc(p.title)}</div>`
                            }
                            ${
                              p.badge
                                ? `<span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-obsidian text-white text-[10px] font-bold uppercase tracking-wider shadow">${esc(p.badge)}</span>`
                                : ''
                            }
                            <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/95 text-obsidian text-[10px] font-bold border border-obsidian/10">
                              ${Number(p.stock) > 0 ? `Stock: ${p.stock}` : 'Agotado'}
                            </span>
                          </div>

                          <div class="p-5 space-y-3">
                            <div>
                              <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">${esc(p.category || 'producto')}</span>
                              <h4 class="font-display font-bold text-lg text-obsidian mt-0.5">${esc(p.title)}</h4>
                              ${p.subtitle ? `<p class="text-xs font-medium text-obsidian/65 mt-0.5">${esc(p.subtitle)}</p>` : ''}
                            </div>
                            <p class="text-xs text-obsidian/75 leading-relaxed">${esc(p.description || '')}</p>

                            ${
                              Array.isArray(p.variants) && p.variants.length > 0
                                ? `<div>
                                    <label class="block text-[10px] font-bold uppercase tracking-wider text-obsidian/60 mb-1">Formato / Variante</label>
                                    <select data-var-select="${esc(p.id)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster text-xs font-semibold">
                                      ${p.variants
                                        .map(
                                          (v) =>
                                            `<option value="${esc(v.id)}" ${selVar?.id === v.id ? 'selected' : ''}>${esc(v.label)} — ${formatMoney(v.price_amount, p.currency || cur)}</option>`
                                        )
                                        .join('')}
                                    </select>
                                  </div>`
                                : `<p class="text-[11px] font-semibold text-obsidian/60">${esc(p.format_label || '')}</p>`
                            }
                          </div>
                        </div>

                        <div class="p-5 pt-0 space-y-3">
                          <div class="flex items-baseline justify-between border-t border-obsidian/10 pt-3">
                            <div class="flex items-baseline gap-2">
                              <strong class="font-display text-xl font-extrabold text-obsidian">${formatMoney(activePrice, p.currency || cur)}</strong>
                              ${
                                hasDiscount
                                  ? `<span class="text-xs text-obsidian/45 line-through">${formatMoney(p.compare_at_price, p.currency || cur)}</span>`
                                  : ''
                              }
                            </div>
                            ${
                              safeUrl(p.external_url)
                                ? `<a href="${esc(safeUrl(p.external_url))}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-vermilion hover:underline">Ver en Amazon ↗</a>`
                                : ''
                            }
                          </div>
                          <button type="button" data-add-cart="${esc(p.id)}" ${Number(p.stock) <= 0 ? 'disabled' : ''} class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs cursor-pointer disabled:opacity-50">
                            ${Number(p.stock) > 0 ? 'Agregar al Carrito →' : 'Sin Stock'}
                          </button>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>

      <!-- Drawer Lateral del Carrito (Shopify-style) -->
      ${
        cartOpen
          ? `
        <div id="fcStoreCartOverlay" class="fixed inset-0 z-50 bg-obsidian/60 backdrop-blur-sm flex justify-end">
          <aside id="fcStoreCartDrawer" class="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden">
            <div class="p-5 border-b border-obsidian/10 flex items-center justify-between bg-obsidian text-white">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-widest text-champagne-light">Checkout Directo</span>
                <h4 class="font-display font-bold text-lg">Tu Carrito (${totalQty})</h4>
              </div>
              <button id="fcCloseCartBtn" type="button" class="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">Cerrar ✕</button>
            </div>

            <div class="flex-1 overflow-y-auto p-5 space-y-4">
              ${
                lastOrder
                  ? `
                    <div class="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                      <span class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-700 text-white font-bold">Pedido Registrado ✓</span>
                      <h5 class="font-display font-bold text-base text-emerald-950">Orden ${esc(lastOrder.order_code)}</h5>
                      <p class="text-emerald-900">Gracias, <strong>${esc(lastOrder.customer_name)}</strong>. Total: <strong>${formatMoney(lastOrder.total_amount, lastOrder.currency)}</strong>.</p>
                      <p class="text-emerald-800">${esc(settings.payment_instructions)}</p>
                      <div class="pt-2 flex flex-wrap gap-2">
                        ${
                          settings.whatsapp_number
                            ? `<a href="https://wa.me/${esc(settings.whatsapp_number)}?text=${encodeURIComponent(`Hola Carlos, realicé el pedido ${lastOrder.order_code} por ${formatMoney(lastOrder.total_amount, lastOrder.currency)} en FeliCoach Store.`)}" target="_blank" rel="noopener" class="shadcn-btn bg-emerald-700 text-white rounded-full text-xs">Confirmar Pago por WhatsApp →</a>`
                            : ''
                        }
                      </div>
                    </div>
                  `
                  : ''
              }

              ${
                cart.length === 0
                  ? `<div class="py-12 text-center text-sm text-obsidian/60">Tu carrito está vacío. Agrega un libro o producto del catálogo.</div>`
                  : `
                    <div class="space-y-3">
                      ${cart
                        .map(
                          (item, idx) => `
                        <div class="p-3 rounded-2xl border border-obsidian/10 bg-alabaster/60 flex items-center gap-3">
                          ${
                            item.cover_url
                              ? `<img src="${esc(item.cover_url)}" alt="${esc(item.title)}" class="w-14 h-16 object-cover rounded-xl shrink-0 border border-obsidian/10" />`
                              : ''
                          }
                          <div class="flex-1 min-w-0">
                            <strong class="block font-display text-xs text-obsidian truncate">${esc(item.title)}</strong>
                            <span class="block text-[11px] text-obsidian/60">${esc(item.variant_label)}</span>
                            <span class="block text-xs font-bold text-obsidian mt-1">${formatMoney(item.unit_price * item.qty, item.currency)}</span>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button" data-cart-dec="${idx}" class="w-7 h-7 rounded-full border border-obsidian/20 bg-white font-bold text-xs cursor-pointer">-</button>
                            <span class="text-xs font-bold w-5 text-center">${item.qty}</span>
                            <button type="button" data-cart-inc="${idx}" class="w-7 h-7 rounded-full border border-obsidian/20 bg-white font-bold text-xs cursor-pointer">+</button>
                          </div>
                        </div>
                      `
                        )
                        .join('')}
                    </div>

                    <form id="fcStoreCheckoutForm" class="space-y-3 pt-3 border-t border-obsidian/10 text-xs">
                      <h5 class="font-display font-bold text-sm text-obsidian">Datos de Envío y Facturación</h5>
                      <input name="customer_name" type="text" required placeholder="Nombre completo *" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster" />
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input name="customer_email" type="email" required placeholder="Correo electrónico *" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster" />
                        <input name="customer_phone" type="tel" required placeholder="WhatsApp / Teléfono *" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster" />
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input name="customer_city" type="text" required placeholder="Ciudad / País *" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster" />
                        <select name="payment_method" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster font-semibold">
                          <option value="checkout_link">Pago Online / Enlace</option>
                          <option value="zelle">Zelle / Transferencia</option>
                          <option value="whatsapp">Coordinar por WhatsApp</option>
                        </select>
                      </div>
                      <input name="shipping_address" type="text" placeholder="Dirección física (si incluye libro impreso)" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster" />
                      <button type="submit" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full w-full text-xs cursor-pointer">
                        Finalizar Pedido (${formatMoney(totalAmt, cur)}) →
                      </button>
                    </form>
                  `
              }
            </div>

            <div class="p-4 border-t border-obsidian/10 bg-alabaster flex items-center justify-between text-xs">
              <span class="text-obsidian/65">Subtotal</span>
              <strong class="font-display text-base text-obsidian">${formatMoney(totalAmt, cur)}</strong>
            </div>
          </aside>
        </div>
      `
          : ''
      }
    `;

    root.querySelector('#fcStoreSearch')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      render();
      const inp = root.querySelector('#fcStoreSearch');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });

    root.querySelectorAll('[data-store-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.storeCat || 'all';
        render();
      });
    });

    root.querySelectorAll('[data-var-select]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const pid = sel.dataset.varSelect;
        const prod = products.find((p) => p.id === pid);
        const v = prod?.variants?.find((x) => x.id === sel.value);
        if (v) selectedVariantByProduct[pid] = v;
        render();
      });
    });

    root.querySelectorAll('[data-add-cart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = products.find((p) => p.id === btn.dataset.addCart);
        if (prod) addToCart(prod);
      });
    });

    root.querySelector('#fcOpenCartBtn')?.addEventListener('click', () => {
      cartOpen = true;
      render();
    });

    root.querySelector('#fcCloseCartBtn')?.addEventListener('click', () => {
      cartOpen = false;
      render();
    });

    root.querySelectorAll('[data-cart-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cartInc);
        if (cart[idx]) {
          cart[idx].qty += 1;
          writeCart(cart);
          render();
        }
      });
    });

    root.querySelectorAll('[data-cart-dec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cartDec);
        if (cart[idx]) {
          cart[idx].qty -= 1;
          if (cart[idx].qty <= 0) cart.splice(idx, 1);
          writeCart(cart);
          render();
        }
      });
    });

    root.querySelector('#fcStoreCheckoutForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const order = await createStoreOrder({
        customer_name: fd.get('customer_name'),
        customer_email: fd.get('customer_email'),
        customer_phone: fd.get('customer_phone'),
        customer_city: fd.get('customer_city'),
        shipping_address: fd.get('shipping_address'),
        payment_method: fd.get('payment_method'),
        items: cart,
        total_amount: getCartTotal(),
        currency: cur
      });
      lastOrder = order;
      const firstCheckoutUrl = safeUrl(cart.find((i) => i.checkout_url)?.checkout_url);
      cart = [];
      writeCart(cart);
      showToast(`Pedido ${order.order_code} registrado ✓`, 'success');
      render();
      if (firstCheckoutUrl) {
        window.open(firstCheckoutUrl, '_blank', 'noopener,noreferrer');
      }
    });
  };

  render();
}
