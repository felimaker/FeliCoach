// ============================================================================
// FeliCoach Store Service — Tienda Pública tipo Shopify (100% configurable en Admin)
// Sincroniza con Supabase (store_products, store_settings, store_orders) + fallback local
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';

const LS_PRODUCTS = 'fc_store_products_v1';
const LS_SETTINGS = 'fc_store_settings_v1';
const LS_ORDERS = 'fc_store_orders_v1';

export const SEED_STORE_SETTINGS = {
  id: 'default',
  store_name: 'FeliCoach Store',
  store_tagline: 'Libros publicados',
  currency: 'USD',
  whatsapp_number: '12145368516',
  shipping_note: 'Envíos físicos a EE. UU. y Colombia · Acceso digital inmediato por correo.',
  payment_instructions: 'Pago seguro vía enlace de checkout, Stripe, Zelle o coordinación directa por WhatsApp.',
  is_store_open: true
};

export const SEED_STORE_PRODUCTS = [
  {
    id: 'prod-book-emerge',
    slug: 'libro-emerge-hacia-tu-grandeza',
    title: 'Emerge Hacia Tu Grandeza',
    subtitle: 'Un Manual para Transformar tu Realidad · 12 Capítulos + Introducción',
    description:
      '“Las conversaciones más importantes que tienes con tus padres no son las que compartieron en voz alta, sino las que aún resuenan en tu interior.” Un manual práctico para romper paradigmas, sanar tu legado y expandir tu impacto.',
    category: 'libros',
    badge: 'Libro Publicado #1',
    format_label: 'Físico · Digital · Audiolibro (ES / EN)',
    price_amount: 24.99,
    compare_at_price: 32.0,
    currency: 'USD',
    stock: 120,
    cover_url: '/images/portfolio/offer/Emerge_Hacia_tu_Grandeza_Carlos_Molano.jpg',
    checkout_url: '',
    external_url: 'https://www.amazon.com/s?k=Emerge+Hacia+tu+Grandeza+Carlos+Molano',
    is_active: true,
    is_featured: true,
    sort_order: 1,
    variants: [
      { id: 'fisico', label: 'Tapa Blanda (Físico)', price_amount: 24.99 },
      { id: 'digital', label: 'E-Book Digital (PDF / Kindle)', price_amount: 14.99 },
      { id: 'audio', label: 'Audiolibro Completo', price_amount: 19.99 }
    ]
  },
  {
    id: 'prod-book-soltar',
    slug: 'libro-cuando-soltar-lo-cambia-todo',
    title: 'Cuando Soltar Lo Cambia Todo',
    subtitle: 'Libera el peso, encuentra tu poder, transforma tu vida · 12 Capítulos + Bonus',
    description:
      'Aprende a soltar el control, apagar el ruido externo y sincronizar tus pensamientos con una paz firme que multiplica tu claridad, liderazgo y resultados.',
    category: 'libros',
    badge: 'Libro Publicado #2',
    format_label: 'Físico · Digital · Audiolibro',
    price_amount: 24.99,
    compare_at_price: 29.99,
    currency: 'USD',
    stock: 95,
    cover_url: '/images/portfolio/offer/Cuando_Soltar_Lo_Cambia_Todo_Carlos_Molano.jpg',
    checkout_url: '',
    external_url: 'https://www.amazon.com/s?k=Cuando+Soltar+Lo+Cambia+Todo+Carlos+Molano',
    is_active: true,
    is_featured: true,
    sort_order: 2,
    variants: [
      { id: 'fisico', label: 'Tapa Blanda (Físico)', price_amount: 24.99 },
      { id: 'digital', label: 'E-Book Digital (PDF / Kindle)', price_amount: 14.99 },
      { id: 'audio', label: 'Audiolibro Completo', price_amount: 19.99 }
    ]
  }
];

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

function isUuid(v) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
}

export async function fetchStoreSettings() {
  const local = readLS(LS_SETTINGS, null);
  try {
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    if (!error && data) {
      writeLS(LS_SETTINGS, data);
      return data;
    }
  } catch {
    // fallback
  }
  return local || { ...SEED_STORE_SETTINGS };
}

export async function saveStoreSettings(settings) {
  const payload = {
    ...SEED_STORE_SETTINGS,
    ...(settings || {}),
    id: 'default',
    updated_at: new Date().toISOString()
  };
  writeLS(LS_SETTINGS, payload);
  try {
    const { data, error } = await supabase
      .from('store_settings')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();
    if (!error && data) return { ok: true, settings: data };
  } catch {
    // fallback
  }
  return { ok: true, settings: payload };
}

export async function fetchStoreProducts({ includeInactive = false } = {}) {
  let list = [];
  try {
    let q = supabase.from('store_products').select('*').order('sort_order', { ascending: true });
    if (!includeInactive) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (!error && Array.isArray(data) && data.length > 0) {
      list = data;
      writeLS(LS_PRODUCTS, list);
    }
  } catch {
    // fallback
  }

  if (list.length === 0) {
    const local = readLS(LS_PRODUCTS, null);
    list = Array.isArray(local) && local.length > 0 ? local : [...SEED_STORE_PRODUCTS];
  }

  return includeInactive ? list : list.filter((p) => p.is_active !== false);
}

export async function saveStoreProduct(product) {
  const slug =
    String(product.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || `prod-${Date.now()}`;

  const payload = {
    slug,
    title: String(product.title || '').trim(),
    subtitle: String(product.subtitle || '').trim(),
    description: String(product.description || '').trim(),
    category: String(product.category || 'general').trim().toLowerCase(),
    badge: String(product.badge || '').trim(),
    format_label: String(product.format_label || '').trim(),
    price_amount: Number(product.price_amount || 0),
    compare_at_price: product.compare_at_price ? Number(product.compare_at_price) : null,
    currency: String(product.currency || 'USD').trim().toUpperCase(),
    stock: Number.isFinite(Number(product.stock)) ? Number(product.stock) : 100,
    cover_url: String(product.cover_url || '').trim(),
    checkout_url: String(product.checkout_url || '').trim(),
    external_url: String(product.external_url || '').trim(),
    is_active: product.is_active !== false,
    is_featured: Boolean(product.is_featured),
    sort_order: Number(product.sort_order || 1),
    variants: Array.isArray(product.variants) ? product.variants : []
  };

  let saved = { ...payload, id: product.id || `local-${Date.now()}` };
  try {
    if (isUuid(product.id)) {
      const { data, error } = await supabase
        .from('store_products')
        .update(payload)
        .eq('id', product.id)
        .select()
        .single();
      if (!error && data) saved = data;
    } else {
      const { data, error } = await supabase
        .from('store_products')
        .upsert(payload, { onConflict: 'slug' })
        .select()
        .single();
      if (!error && data) saved = data;
    }
  } catch {
    // local fallback
  }

  const cur = readLS(LS_PRODUCTS, [...SEED_STORE_PRODUCTS]);
  const idx = cur.findIndex((p) => p.id === saved.id || p.slug === saved.slug);
  if (idx >= 0) cur[idx] = saved;
  else cur.push(saved);
  writeLS(LS_PRODUCTS, cur);
  return saved;
}

export async function deleteStoreProduct(productId) {
  try {
    if (isUuid(productId)) {
      await supabase.from('store_products').delete().eq('id', productId);
    }
  } catch {
    // ignore
  }
  const cur = readLS(LS_PRODUCTS, [...SEED_STORE_PRODUCTS]);
  writeLS(
    LS_PRODUCTS,
    cur.filter((p) => p.id !== productId)
  );
  return true;
}

export async function fetchStoreOrders() {
  try {
    const { data, error } = await supabase
      .from('store_orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      writeLS(LS_ORDERS, data);
      return data;
    }
  } catch {
    // fallback
  }
  return readLS(LS_ORDERS, []);
}

export async function createStoreOrder(order) {
  const orderCode = `FC-ORD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const payload = {
    order_code: orderCode,
    customer_name: String(order.customer_name || '').trim(),
    customer_email: String(order.customer_email || '').trim(),
    customer_phone: String(order.customer_phone || '').trim(),
    customer_city: String(order.customer_city || '').trim(),
    shipping_address: String(order.shipping_address || '').trim(),
    notes: String(order.notes || '').trim(),
    items: Array.isArray(order.items) ? order.items : [],
    total_amount: Number(order.total_amount || 0),
    currency: String(order.currency || 'USD'),
    payment_method: String(order.payment_method || 'checkout_link'),
    status: 'pending'
  };

  let saved = { ...payload, id: `ord-${Date.now()}`, created_at: new Date().toISOString() };
  try {
    const { data, error } = await supabase
      .from('store_orders')
      .insert(payload)
      .select()
      .single();
    if (!error && data) saved = data;
  } catch {
    // fallback
  }

  const cur = readLS(LS_ORDERS, []);
  cur.unshift(saved);
  writeLS(LS_ORDERS, cur);
  return saved;
}

export async function updateStoreOrderStatus(orderId, status) {
  try {
    if (isUuid(orderId)) {
      await supabase
        .from('store_orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId);
    }
  } catch {
    // ignore
  }
  const cur = readLS(LS_ORDERS, []);
  const idx = cur.findIndex((o) => o.id === orderId);
  if (idx >= 0) {
    cur[idx].status = status;
    writeLS(LS_ORDERS, cur);
  }
  return true;
}
