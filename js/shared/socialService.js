// ============================================================================
// FeliCoach Social Service — Linktree (felicoach.com/instagram), Leads & Gmail SMTP
// Sincroniza con Supabase (social_profile, social_links, social_leads,
// admin_connections) + respaldo localStorage.
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';
import { logAudit, fetchAdminConnections, saveAdminConnection } from './lmsService.js';

const LS_PROFILE = 'fc_social_profile_v2';
const LS_LINKS = 'fc_social_links_v2';
const LS_LEADS = 'fc_social_leads_v1';

export const SEED_SOCIAL_PROFILE = {
  id: 'default',
  display_name: 'Carlos Molano',
  handle: '@felicoach',
  bio: 'Estructura empresarial, automatización con IA y liderazgo transformacional. Dallas–Fort Worth, TX · Cali, Colombia.',
  avatar_url: '/images/site/carlos_molano.jpg',
  whatsapp_number: '14695596166',
  whatsapp_message: 'Hola Carlos, vengo desde felicoach.com/instagram y quiero más información.',
  social_networks: [
    { id: 'instagram', label: 'Instagram', url: 'https://instagram.com/felicoach' },
    { id: 'facebook', label: 'Facebook', url: 'https://facebook.com/felicoach' },
    { id: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/felicoach' },
    { id: 'web', label: 'Web Oficial', url: 'https://felicoach.com' }
  ]
};

export const SEED_SOCIAL_LINKS = [
  {
    id: 'sl-pack-videos',
    slug: 'pack-videos',
    title: 'Quiero el pack para hacer videos',
    subtitle: 'Guiones con IA, flujo ágil de grabación y kit recomendado para crear videos de autoridad.',
    badge: 'Pack Videos',
    url: '/instagram/pack-videos.html',
    image_url: '',
    is_featured: false,
    sort_order: 1,
    is_active: true,
    click_count: 0
  },
  {
    id: 'sl-curso-ia',
    slug: 'curso-ia',
    title: 'Quiero el curso de IA',
    subtitle: 'FeliCoach AI Academy · Domina Inteligencia Artificial aplicada, automatizaciones y proyectos.',
    badge: 'Academia IA',
    url: '/instagram/curso-ia.html',
    image_url: '',
    is_featured: false,
    sort_order: 2,
    is_active: true,
    click_count: 0
  },
  {
    id: 'sl-comprar-libro',
    slug: 'comprar-libro',
    title: 'Quiero comprar un libro',
    subtitle: 'Emerge Hacia Tu Grandeza & Cuando Soltar Lo Cambia Todo (Físico, Digital y Audiolibro).',
    badge: 'Libros Oficiales',
    url: '/instagram/libros.html',
    image_url: '',
    is_featured: false,
    sort_order: 3,
    is_active: true,
    click_count: 0
  },
  {
    id: 'sl-entrenamiento',
    slug: 'entrenamiento',
    title: 'Quiero un entrenamiento',
    subtitle: 'Entrenamiento de Transformación · Liderazgo Transformacional (32h) y Mentoría Ejecutiva.',
    badge: 'Más Popular',
    url: '/instagram/entrenamientos.html',
    image_url: '',
    is_featured: true,
    sort_order: 4,
    is_active: true,
    click_count: 0
  },
  {
    id: 'sl-whatsapp',
    slug: 'whatsapp-directo',
    title: 'WhatsApp',
    subtitle: 'Atención directa vía WhatsApp para dudas, inscripciones o información.',
    badge: 'Directo',
    url: 'https://wa.me/14695596166?text=Hola%20Carlos%2C%20vengo%20desde%20felicoach.com%2Finstagram%20y%20quiero%20m%C3%A1s%20informaci%C3%B3n.',
    image_url: '',
    is_featured: false,
    sort_order: 5,
    is_active: true,
    click_count: 0
  }
];

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function writeLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

function isUuid(v) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
}

function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ----------------------------------------------------------------------------
// 1. Perfil Social (felicoach.com/instagram)
// ----------------------------------------------------------------------------
export async function fetchSocialProfile() {
  const local = readLS(LS_PROFILE, SEED_SOCIAL_PROFILE);
  try {
    const { data, error } = await supabase
      .from('social_profile')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    if (!error && data) {
      writeLS(LS_PROFILE, data);
      return data;
    }
  } catch {
    // fallback
  }
  return local;
}

export async function saveSocialProfile(payload, actor) {
  const current = readLS(LS_PROFILE, SEED_SOCIAL_PROFILE);
  const record = {
    ...current,
    ...payload,
    id: 'default',
    whatsapp_number: String(payload.whatsapp_number || '14695596166').replace(/\D/g, '') || '14695596166',
    social_networks: Array.isArray(payload.social_networks)
      ? payload.social_networks.filter((n) => n?.url && n?.label)
      : current.social_networks,
    updated_at: new Date().toISOString()
  };

  writeLS(LS_PROFILE, record);
  try {
    await supabase.from('social_profile').upsert(record, { onConflict: 'id' });
  } catch {
    // fallback local
  }
  await logAudit(actor, 'update_social_profile', 'social_profile', 'default', `Perfil social actualizado (${record.handle})`);
  return record;
}

// ----------------------------------------------------------------------------
// 2. Enlaces Linktree
// ----------------------------------------------------------------------------
function normalizeLegacySocialLinks(rows = []) {
  const hasOldPackFeatured = rows.some((r) => r.slug === 'pack-videos' && r.is_featured === true && r.badge === 'Popular');
  const hasOldEntrUnfeatured = rows.some((r) => r.slug === 'entrenamiento' && r.is_featured === false && r.badge === 'Ejecutivo');
  const shouldSwapFeatured = hasOldPackFeatured && hasOldEntrUnfeatured;

  return rows.map((item) => {
    const next = { ...item };
    if (next.url) {
      next.url = String(next.url)
        .replace(/^\/lp\//i, '/instagram/')
        .replace(/^https:\/\/felicoach\.com\/lp\//i, '/instagram/')
        .replace(/ig\.felicoach\.com/gi, 'felicoach.com/instagram')
        .replace(/ig\.felicoach\.com/gi, 'felicoach.com%2Finstagram');
      if (next.url.includes('wa.me/') && next.url.includes('felicoach.com/instagram')) {
        next.url = next.url.replace('felicoach.com/instagram', 'felicoach.com%2Finstagram');
      }
    }
    if (
      next.image_url &&
      (/\/images\/gallery\/Entrenamientos\//i.test(next.image_url) ||
        (next.slug === 'whatsapp-directo' && /carlos_molano\.jpg/i.test(next.image_url)) ||
        (next.slug === 'comprar-libro' && /Emerge_Hacia_tu_Grandeza_Carlos_Molano\.jpg/i.test(next.image_url)))
    ) {
      next.image_url = '';
    }
    if (next.slug === 'whatsapp-directo' && /Hablar por WhatsApp/i.test(next.title || '')) {
      next.title = 'WhatsApp';
    }
    if (next.subtitle && /469[-.\s]?559[-.\s]?6166/i.test(next.subtitle)) {
      next.subtitle = next.subtitle.replace(/\(\+?1?\s*469[-.\s]?559[-.\s]?6166\)\s*/g, '').replace(/\+?1?\s*469[-.\s]?559[-.\s]?6166/g, 'WhatsApp');
    }
    if (shouldSwapFeatured && next.slug === 'pack-videos') {
      next.is_featured = false;
      next.badge = 'Pack Videos';
    }
    if (shouldSwapFeatured && next.slug === 'entrenamiento') {
      next.is_featured = true;
      next.badge = 'Más Popular';
      if (!next.subtitle || /Liderazgo Transformacional, Talleres/i.test(next.subtitle)) {
        next.subtitle = 'Entrenamiento de Transformación y Liderazgo · Talleres Corporativos y Mentoría 1:1.';
      }
    }
    return next;
  });
}

export async function fetchSocialLinks({ includeInactive = false } = {}) {
  const local = normalizeLegacySocialLinks(readLS(LS_LINKS, SEED_SOCIAL_LINKS));
  try {
    let query = supabase.from('social_links').select('*').order('sort_order', { ascending: true });
    if (!includeInactive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      const normalized = normalizeLegacySocialLinks(data);
      if (includeInactive) writeLS(LS_LINKS, normalized);
      return normalized;
    }
  } catch {
    // fallback
  }
  const sorted = [...local].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  return includeInactive ? sorted : sorted.filter((l) => l.is_active !== false);
}

export async function saveSocialLink(linkInput, actor) {
  const list = readLS(LS_LINKS, SEED_SOCIAL_LINKS);
  const cleanTitle = String(linkInput.title || '').trim();
  const slug =
    String(linkInput.slug || cleanTitle)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `link-${Date.now()}`;

  const record = {
    id: linkInput.id || makeId('sl'),
    slug,
    title: cleanTitle,
    subtitle: String(linkInput.subtitle || '').trim(),
    badge: String(linkInput.badge || '').trim(),
    url: String(linkInput.url || '').trim(),
    image_url: String(linkInput.image_url || '').trim(),
    is_featured: Boolean(linkInput.is_featured),
    sort_order: Number(linkInput.sort_order || list.length + 1),
    is_active: linkInput.is_active !== false,
    click_count: Number(linkInput.click_count || 0),
    updated_at: new Date().toISOString()
  };

  try {
    const dbPayload = { ...record };
    if (!isUuid(dbPayload.id)) delete dbPayload.id;
    const { data, error } = await supabase
      .from('social_links')
      .upsert(dbPayload, { onConflict: 'slug' })
      .select('*')
      .maybeSingle();
    if (!error && data) {
      Object.assign(record, data);
    }
  } catch {
    // fallback local
  }

  const idx = list.findIndex((x) => x.id === record.id || x.slug === record.slug);
  if (idx >= 0) list[idx] = record;
  else list.push(record);
  list.sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  writeLS(LS_LINKS, list);

  await logAudit(actor, 'save_social_link', 'social_links', record.slug, `Enlace Linktree guardado: ${record.title}`);
  return record;
}

export async function deleteSocialLink(linkId, actor) {
  const list = readLS(LS_LINKS, SEED_SOCIAL_LINKS);
  const target = list.find((l) => l.id === linkId);
  const next = list.filter((l) => l.id !== linkId);
  writeLS(LS_LINKS, next);

  if (isUuid(linkId)) {
    try {
      await supabase.from('social_links').delete().eq('id', linkId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'delete_social_link', 'social_links', linkId, `Enlace eliminado: ${target?.title || linkId}`);
}

export async function trackSocialLinkClick(link) {
  if (!link) return;
  try {
    const list = readLS(LS_LINKS, SEED_SOCIAL_LINKS);
    const idx = list.findIndex((l) => l.id === link.id || l.slug === link.slug);
    if (idx >= 0) {
      list[idx].click_count = Number(list[idx].click_count || 0) + 1;
      writeLS(LS_LINKS, list);
    }
    if (isUuid(link.id)) {
      await supabase.rpc('increment_social_link_click', { p_link_id: link.id });
    }
  } catch {
    // non-blocking
  }
}

// ----------------------------------------------------------------------------
// 3. Configuración SMTP Gmail (en admin_connections) + Envío de Contacto
// ----------------------------------------------------------------------------
export async function fetchGmailSmtpConfig() {
  const conns = await fetchAdminConnections();
  const gmail =
    conns.find((c) => c.category === 'smtp' && c.provider === 'gmail') ||
    conns.find((c) => c.category === 'smtp');

  const pub = gmail?.public_config || {};
  return {
    id: gmail?.id || null,
    name: gmail?.name || 'Gmail SMTP · FeliCoach Contacto',
    smtpHost: pub.smtpHost || 'smtp.gmail.com',
    smtpPort: String(pub.smtpPort || '465'),
    gmailUser: pub.gmailUser || pub.senderEmail || 'felicoach@gmail.com',
    senderName: pub.senderName || 'Carlos Molano',
    recipientEmail: pub.recipientEmail || pub.replyTo || 'felicoach@gmail.com',
    relayWebhookUrl: pub.relayWebhookUrl || '',
    hasAppPassword: Boolean(gmail?.secret_config?.apiKey || gmail?.secret_config?.appPassword),
    is_active: gmail?.is_active !== false
  };
}

export async function saveGmailSmtpConfig(cfg, actor) {
  const conns = await fetchAdminConnections();
  const existing = conns.find((c) => c.category === 'smtp' && c.provider === 'gmail');

  const appPassword = String(cfg.appPassword || '').trim();
  const secret_config = appPassword
    ? { apiKey: appPassword, appPassword }
    : existing?.secret_config || {};

  return saveAdminConnection(
    {
      id: existing?.id || cfg.id || undefined,
      category: 'smtp',
      provider: 'gmail',
      name: cfg.name || 'Gmail SMTP · FeliCoach Contacto',
      public_config: {
        smtpHost: String(cfg.smtpHost || 'smtp.gmail.com').trim(),
        smtpPort: String(cfg.smtpPort || '465').trim(),
        gmailUser: String(cfg.gmailUser || '').trim(),
        senderEmail: String(cfg.gmailUser || '').trim(),
        senderName: String(cfg.senderName || 'Carlos Molano').trim(),
        recipientEmail: String(cfg.recipientEmail || cfg.gmailUser || '').trim(),
        replyTo: String(cfg.recipientEmail || cfg.gmailUser || '').trim(),
        relayWebhookUrl: String(cfg.relayWebhookUrl || '').trim()
      },
      secret_config,
      is_active: cfg.is_active !== false,
      is_default: true
    },
    actor
  );
}

export async function fetchSocialLeads() {
  const local = readLS(LS_LEADS, []);
  try {
    const { data, error } = await supabase
      .from('social_leads')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      writeLS(LS_LEADS, data);
      return data;
    }
  } catch {
    // fallback
  }
  return local;
}

export async function updateSocialLeadStatus(leadId, status, actor) {
  const list = readLS(LS_LEADS, []);
  const target = list.find((l) => l.id === leadId);
  if (target) {
    target.status = status;
    target.updated_at = new Date().toISOString();
    writeLS(LS_LEADS, list);
  }
  if (isUuid(leadId)) {
    try {
      await supabase.from('social_leads').update({ status }).eq('id', leadId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'update_social_lead', 'social_leads', leadId, `Lead marcado como ${status}`);
}

export async function submitSocialLeadAndEmail(leadInput) {
  const nowIso = new Date().toISOString();
  const lead = {
    id: makeId('lead'),
    source_page: String(leadInput.source_page || 'landing').trim(),
    interest: String(leadInput.interest || '').trim(),
    full_name: String(leadInput.full_name || '').trim(),
    email: String(leadInput.email || '').trim().toLowerCase(),
    phone: String(leadInput.phone || '').trim(),
    city_company: String(leadInput.city_company || '').trim(),
    message: String(leadInput.message || '').trim(),
    status: 'new',
    email_sent: false,
    email_provider: '',
    email_error: '',
    created_at: nowIso
  };

  if (!lead.full_name || !lead.email || !lead.email.includes('@')) {
    throw new Error('Por favor ingresa tu nombre completo y un correo válido.');
  }

  // 1. Respaldo en localStorage + Supabase social_leads
  try {
    const dbPayload = {
      source_page: lead.source_page,
      interest: lead.interest,
      full_name: lead.full_name,
      email: lead.email,
      phone: lead.phone,
      city_company: lead.city_company,
      message: lead.message,
      status: 'new'
    };
    const { data, error } = await supabase.from('social_leads').insert(dbPayload).select('id').maybeSingle();
    if (!error && data?.id) lead.id = data.id;
  } catch {
    // fallback local
  }

  const list = readLS(LS_LEADS, []);
  list.unshift(lead);
  writeLS(LS_LEADS, list);

  // 2. Despacho vía endpoint Serverless SMTP Gmail (/api/send-contact)
  let emailResult = { ok: false, provider: 'stored_only', message: 'Lead registrado en consola Admin.' };
  try {
    const resp = await fetch('/api/send-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadId: isUuid(lead.id) ? lead.id : null,
        source_page: lead.source_page,
        interest: lead.interest,
        full_name: lead.full_name,
        email: lead.email,
        phone: lead.phone,
        city_company: lead.city_company,
        message: lead.message
      })
    });
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await resp.json();
      if (resp.ok && data.ok) {
        emailResult = { ok: true, provider: data.provider || 'gmail_smtp', message: data.message || 'Correo enviado.' };
        lead.email_sent = true;
        lead.email_provider = emailResult.provider;
      } else {
        emailResult = { ok: false, provider: 'fallback_stored', message: data.error || data.message || 'Guardado en Admin.' };
      }
    }
  } catch {
    // En desarrollo Vite puro sin Vercel Dev, el endpoint /api/send-contact no está montado; el lead queda almacenado
  }

  const updatedList = readLS(LS_LEADS, []);
  const idx = updatedList.findIndex((x) => x.id === lead.id);
  if (idx >= 0) {
    updatedList[idx] = lead;
    writeLS(LS_LEADS, updatedList);
  }

  return { lead, emailResult };
}

export async function sendTestGmailSmtp(toEmail) {
  const resp = await fetch('/api/send-contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      isTest: true,
      source_page: 'admin_smtp_test',
      interest: 'Prueba de Conexión Gmail SMTP',
      full_name: 'FeliCoach Admin Master',
      email: toEmail || 'felicoach@gmail.com',
      phone: '+1 469-559-6166',
      city_company: 'FeliCoach Studio',
      message: 'Correo de prueba enviado desde Admin → Social (Conexión SMTP Gmail).'
    })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'No se pudo enviar el correo de prueba (verifica Vercel / App Password Gmail).');
  }
  return data;
}
