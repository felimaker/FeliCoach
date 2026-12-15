// ============================================================================
// FeliCoach Meta Pixel (Facebook Pixel) & Event Telemetry Engine
// Inyecta automáticamente fbevents.js (y GA4 opcional) en toda ruta pública
// y rastrea: PageView, ViewContent, Contact (WhatsApp), Lead, InitiateCheckout,
// ScrollDepth (25/50/75/100%), SectionView, EngagedSession e Instagram Hub.
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';
import { logAudit } from './lmsService.js';

const LS_TRACKING_KEY = 'fc_tracking_config_v1';
const SKIP_TRACKING_REGEX = /\/(admin\.html|classroom\.html|flow-admin\.html|propuestas)/i;
export const DEFAULT_META_PIXEL_ID = '3088689691474214';

let booted = false;
let activePixelId = '';
const initializedPixels = new Set();
let activeGa4Id = '';
const eventBuffer = [];

export function sanitizeMetaPixelId(raw) {
  const digits = String(raw || '').replace(/\D/g, '').trim();
  return /^\d{8,20}$/.test(digits) ? digits : '';
}

export function sanitizeGa4Id(raw) {
  const clean = String(raw || '').trim().toUpperCase();
  return /^G-[A-Z0-9]{6,16}$/.test(clean) ? clean : '';
}

export function getCachedTrackingConfig() {
  const envPixel = sanitizeMetaPixelId(import.meta.env?.VITE_META_PIXEL_ID) || DEFAULT_META_PIXEL_ID;
  const envGa4 = sanitizeGa4Id(import.meta.env?.VITE_GA4_MEASUREMENT_ID);
  try {
    const raw = localStorage.getItem(LS_TRACKING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        meta_pixel_id: sanitizeMetaPixelId(parsed.meta_pixel_id) || envPixel,
        ga4_measurement_id: sanitizeGa4Id(parsed.ga4_measurement_id) || envGa4,
        tracking_enabled: parsed.tracking_enabled !== false
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    meta_pixel_id: envPixel,
    ga4_measurement_id: envGa4,
    tracking_enabled: true
  };
}

function writeCachedTrackingConfig(cfg) {
  try {
    localStorage.setItem(
      LS_TRACKING_KEY,
      JSON.stringify({
        meta_pixel_id: sanitizeMetaPixelId(cfg?.meta_pixel_id),
        ga4_measurement_id: sanitizeGa4Id(cfg?.ga4_measurement_id),
        tracking_enabled: cfg?.tracking_enabled !== false
      })
    );
  } catch {
    // ignore
  }
}

export async function fetchTrackingConfig() {
  const cached = getCachedTrackingConfig();
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (!error && data) {
      const merged = {
        meta_pixel_id: sanitizeMetaPixelId(data.meta_pixel_id) || cached.meta_pixel_id,
        ga4_measurement_id: sanitizeGa4Id(data.ga4_measurement_id) || cached.ga4_measurement_id,
        tracking_enabled: data.tracking_enabled !== false
      };
      writeCachedTrackingConfig(merged);
      return merged;
    }
  } catch {
    // Fallback si migración 011 aún no se ejecuta
  }
  return cached;
}

export async function saveTrackingConfig(input, actor) {
  const clean = {
    id: 'default',
    meta_pixel_id: sanitizeMetaPixelId(input?.meta_pixel_id),
    ga4_measurement_id: sanitizeGa4Id(input?.ga4_measurement_id),
    tracking_enabled: input?.tracking_enabled !== false,
    updated_at: new Date().toISOString()
  };
  writeCachedTrackingConfig(clean);

  const { error } = await supabase
    .from('site_settings')
    .upsert(clean, { onConflict: 'id' });

  if (error) {
    throw new Error(
      error.message?.includes('meta_pixel_id')
        ? 'Ejecuta primero la migración SQL 011_felicoach_meta_pixel.sql en Supabase para guardar en nube.'
        : error.message
    );
  }

  await logAudit(
    actor,
    'update_tracking_pixels',
    'site_settings',
    'default',
    `Meta Pixel=${clean.meta_pixel_id || 'off'} · GA4=${clean.ga4_measurement_id || 'off'} · Activo=${clean.tracking_enabled}`
  );
  return clean;
}

function injectMetaPixelScript(pixelId) {
  if (!pixelId || typeof window === 'undefined') return;
  activePixelId = pixelId;

  // Evitar doble init / doble PageView si el bloque oficial de Meta en <head> ya lo disparó
  const headInitMap = (window.__FC_HEAD_PIXELS__ && typeof window.__FC_HEAD_PIXELS__ === 'object')
    ? window.__FC_HEAD_PIXELS__
    : {};
  const alreadyInHead = Boolean(headInitMap[pixelId]);

  if (!window.fbq) {
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  }

  if (!alreadyInHead && !initializedPixels.has(pixelId)) {
    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
  }
  initializedPixels.add(pixelId);

  // Reproducir eventos disparados antes de que cargara el pixelId
  while (eventBuffer.length > 0) {
    const item = eventBuffer.shift();
    if (!item) continue;
    window.fbq(item.method, item.name, item.params || {});
  }
}

function injectGa4Script(ga4Id) {
  if (!ga4Id || typeof window === 'undefined' || activeGa4Id === ga4Id) return;
  activeGa4Id = ga4Id;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
  }
  if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${ga4Id}"]`)) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${ga4Id}`;
    document.head.appendChild(s);
  }
  window.gtag('config', ga4Id, {
    page_path: window.location.pathname,
    page_title: document.title
  });
}

export function trackMetaEvent(eventName, params = {}, { standard = false } = {}) {
  if (typeof window === 'undefined') return;
  if (SKIP_TRACKING_REGEX.test(window.location.pathname || '')) return;

  const payload = {
    page_path: window.location.pathname,
    page_title: document.title,
    ...params
  };

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: eventName, ...payload });

  if (typeof window.gtag === 'function' && activeGa4Id) {
    window.gtag('event', eventName, payload);
  }

  const method = standard ? 'track' : 'trackCustom';
  if (typeof window.fbq === 'function' && activePixelId) {
    window.fbq(method, eventName, payload);
  } else {
    if (eventBuffer.length < 40) {
      eventBuffer.push({ method, name: eventName, params: payload });
    }
  }
}

function bindGlobalTelemetryListeners() {
  if (typeof document === 'undefined' || document.documentElement.dataset.fcTelemetryBound) return;
  document.documentElement.dataset.fcTelemetryBound = '1';

  const path = window.location.pathname || '/';

  // Unificar window.trackFeliEvent con eventos estándar Meta Pixel
  window.trackFeliEvent = function (eventName, params = {}) {
    trackMetaEvent(eventName, params, { standard: false });
    if (eventName === 'lead_whatsapp_conversion' || eventName === 'cta_click') {
      trackMetaEvent('Contact', { content_name: params.bottleneck || params.location || 'FeliCoach', ...params }, { standard: true });
    } else if (eventName === 'open_ecosystem_drawer') {
      trackMetaEvent('ViewContent', { content_name: params.title || params.category || 'Ecosistema', content_category: params.category || 'program' }, { standard: true });
    }
  };

  // Disparar ViewContent automático en rutas públicas clave (Home, /instagram/*, tienda, taller, cursos)
  if (path === '/' || path === '/en/' || path === '/en/index.html' || /\/instagram\/|\/taller\.html|\/tienda\.html|\/cursos\//i.test(path)) {
    trackMetaEvent(
      'ViewContent',
      {
        content_name: document.title,
        content_category: path.includes('/instagram')
          ? 'instagram_funnel'
          : (path === '/' || path.startsWith('/en'))
            ? 'main_landing'
            : 'academy_program'
      },
      { standard: true }
    );
  }

  // Captura delegada de clics relevantes: WhatsApp, Linktree /instagram, Portal/Registro y Checkout
  document.addEventListener(
    'click',
    (e) => {
      const link = e.target?.closest?.('a, button');
      if (!link) return;

      const href = link.getAttribute('href') || '';
      const text = (link.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);

      if (/wa\.me|api\.whatsapp\.com/i.test(href)) {
        trackMetaEvent('Contact', { content_name: text || 'WhatsApp', destination: 'WhatsApp', source_path: path }, { standard: true });
        trackMetaEvent('WhatsAppClick', { label: text || 'WhatsApp', href, source_path: path });
        return;
      }

      if (link.hasAttribute('data-ig-link-id')) {
        const title = (link.querySelector('h2')?.textContent || text).trim();
        trackMetaEvent('ViewContent', { content_name: title, content_category: 'instagram_linktree', destination: href }, { standard: true });
        trackMetaEvent('InstagramHubClick', { link_id: link.getAttribute('data-ig-link-id'), title, destination: href });
        return;
      }

      if (/mode=signup|taller\.html/i.test(href)) {
        trackMetaEvent('Lead', { content_name: text || 'Registro Programa', destination: href }, { standard: true });
        return;
      }

      if (/stripe|paypal|hotmart|wompi|checkout/i.test(href) || link.id === 'fcStoreCheckoutBtn') {
        trackMetaEvent('InitiateCheckout', { content_name: text || 'Checkout', destination: href }, { standard: true });
      }
    },
    { passive: true }
  );

  // Profundidad de Scroll (25%, 50%, 75%, 100%)
  const reachedScroll = new Set();
  const onScroll = () => {
    const doc = document.documentElement;
    const total = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.round((window.scrollY / total) * 100));
    [25, 50, 75, 100].forEach((mark) => {
      if (pct >= mark && !reachedScroll.has(mark)) {
        reachedScroll.add(mark);
        trackMetaEvent('ScrollDepth', { percent: mark, source_path: path });
      }
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  // Secciones vistas por el visitante (<section id="...">)
  if ('IntersectionObserver' in window) {
    const seenSections = new Set();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id || entry.target.getAttribute('aria-label') || '';
          if (!id || seenSections.has(id)) return;
          seenSections.add(id);
          trackMetaEvent('SectionView', { section_id: id, source_path: path });
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.35 }
    );
    document.querySelectorAll('section[id], #igLinksStack').forEach((sec) => io.observe(sec));
  }

  // Sesiones comprometidas (15s y 45s de permanencia visible)
  setTimeout(() => {
    if (document.visibilityState === 'visible') {
      trackMetaEvent('EngagedSession', { seconds: 15, source_path: path });
    }
  }, 15000);
  setTimeout(() => {
    if (document.visibilityState === 'visible') {
      trackMetaEvent('EngagedSession', { seconds: 45, source_path: path });
    }
  }, 45000);
}

export async function initMetaPixelTracking() {
  if (typeof window === 'undefined') return;
  if (SKIP_TRACKING_REGEX.test(window.location.pathname || '')) return;

  if (!booted) {
    booted = true;
    bindGlobalTelemetryListeners();
  }

  const cached = getCachedTrackingConfig();
  if (cached.tracking_enabled) {
    if (cached.meta_pixel_id) injectMetaPixelScript(cached.meta_pixel_id);
    if (cached.ga4_measurement_id) injectGa4Script(cached.ga4_measurement_id);
  }

  const remote = await fetchTrackingConfig();
  if (remote.tracking_enabled) {
    if (remote.meta_pixel_id) injectMetaPixelScript(remote.meta_pixel_id);
    if (remote.ga4_measurement_id) injectGa4Script(remote.ga4_measurement_id);
  }
}
