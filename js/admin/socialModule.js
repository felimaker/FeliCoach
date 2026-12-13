// ============================================================================
// FeliCoach Admin · Módulo Social (Linktree felicoach.com/instagram + SMTP Gmail + Leads)
// ============================================================================
import {
  SEED_SOCIAL_LINKS,
  SEED_SOCIAL_PROFILE,
  deleteSocialLink,
  fetchGmailSmtpConfig,
  fetchSocialLeads,
  fetchSocialLinks,
  fetchSocialProfile,
  saveGmailSmtpConfig,
  saveSocialLink,
  saveSocialProfile,
  sendTestGmailSmtp,
  updateSocialLeadStatus
} from '/js/shared/socialService.js';
import { uploadAcademyAsset } from '/js/shared/lmsService.js';
import {
  fetchTrackingConfig,
  saveTrackingConfig,
  sanitizeMetaPixelId,
  sanitizeGa4Id
} from '/js/shared/metaPixelEngine.js';
import { esc, formatDateShort, showToast } from '/js/shared/dialogUtils.js';

let activeTab = 'links'; // 'links' | 'profile' | 'smtp' | 'pixels' | 'leads'
let editingLink = null;
let cachedSmtp = null;
let cachedTracking = null;
let loadedOnce = false;

const URL_PRESETS = [
  { label: 'Landing Pack Videos', url: '/instagram/pack-videos.html' },
  { label: 'Landing Curso IA', url: '/instagram/curso-ia.html' },
  { label: 'Landing Libros', url: '/instagram/libros.html' },
  { label: 'Landing Entrenamiento', url: '/instagram/entrenamientos.html' },
  { label: 'WhatsApp Oficial', url: 'https://wa.me/14695596166?text=Hola%20Carlos%2C%20vengo%20desde%20felicoach.com%2Finstagram' }
];

const LEAD_STATUS_META = {
  new: { label: 'Nuevo', cls: 'bg-sky-500/15 text-sky-700 border-sky-300' },
  contacted: { label: 'Contactado', cls: 'bg-amber-500/15 text-amber-700 border-amber-300' },
  qualified: { label: 'Calificado', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-300' },
  archived: { label: 'Archivado', cls: 'bg-slate-500/15 text-slate-600 border-slate-300' }
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

async function uploadOrFallbackDataUrl(file, folder = 'logos') {
  try {
    const url = await uploadAcademyAsset(file, folder);
    if (url) return url;
  } catch {
    // fallback if bucket is not public yet
  }
  return readFileAsDataUrl(file);
}

function renderMobilePreview(profile, links) {
  const activeLinks = [...links]
    .filter((l) => l.is_active !== false)
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));

  const networks = Array.isArray(profile.social_networks) ? profile.social_networks : [];

  return `
    <div class="sticky top-6">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Vista Previa Móvil · /instagram</span>
        <a href="/instagram/index.html" target="_blank" rel="noopener" class="text-[11px] font-semibold text-vermilion hover:underline">Abrir Linktree ↗</a>
      </div>
      <div class="mx-auto w-[300px] rounded-[34px] border-[6px] border-obsidian bg-obsidian p-2 shadow-2xl">
        <div class="rounded-[26px] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white px-4 py-6 max-h-[560px] overflow-y-auto">
          <div class="flex flex-col items-center text-center">
            <img src="${esc(profile.avatar_url || '/images/profile/carlos-molano.png')}" alt="${esc(profile.display_name || 'FeliCoach')}"
              class="w-16 h-16 rounded-full object-cover border-2 border-vermilion/80 shadow-lg" />
            <p class="mt-2.5 text-sm font-bold tracking-tight">${esc(profile.display_name || 'Carlos Molano')}</p>
            <p class="text-[11px] text-orange-400 font-semibold">${esc(profile.handle || '@felicoach')}</p>
            <p class="mt-1.5 text-[11px] text-slate-300 leading-relaxed">${esc(profile.bio || '')}</p>
          </div>

          <div class="mt-5 space-y-2.5">
            ${activeLinks
      .map(
        (l) => `
              <div class="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 border ${l.is_featured
            ? 'bg-gradient-to-r from-orange-500/25 to-amber-500/10 border-orange-400/50'
            : 'bg-white/10 border-white/15'
          }">
                ${l.image_url
            ? `<img src="${esc(l.image_url)}" alt="${esc(l.title)}" class="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/20" />`
            : `<div class="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-xs font-bold shrink-0">★</div>`
          }
                <div class="min-w-0 flex-1 text-left">
                  ${l.badge ? `<span class="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-orange-500 text-white mb-0.5">${esc(l.badge)}</span>` : ''}
                  <p class="text-xs font-bold leading-snug truncate">${esc(l.title)}</p>
                  ${l.subtitle ? `<p class="text-[10px] text-slate-300 truncate">${esc(l.subtitle)}</p>` : ''}
                </div>
                <span class="text-xs text-slate-300">→</span>
              </div>
            `
      )
      .join('')}
          </div>

          ${networks.length
      ? `<div class="mt-5 pt-4 border-t border-white/10 flex flex-wrap justify-center gap-2">
                  ${networks
        .map(
          (n) => `<span class="text-[10px] px-2.5 py-1 rounded-full bg-white/10 text-slate-200 font-medium">${esc(n.label)}</span>`
        )
        .join('')}
                </div>`
      : ''
    }
          <p class="mt-4 text-center text-[10px] text-slate-400">${esc(profile.footer_text || 'felicoach.com/instagram')}</p>
        </div>
      </div>
    </div>
  `;
}

function renderLinkEditorCard(link, totalCount) {
  const isNew = !link.id;
  return `
    <form id="social-link-editor-form" class="shadcn-card p-5 mb-5 border-2 border-vermilion/40 bg-card shadow-lg space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-vermilion">${isNew ? 'Nuevo Botón / Enlace' : 'Editando Enlace Linktree'}</p>
          <h4 class="text-base font-bold text-foreground">${isNew ? 'Agregar tarjeta a felicoach.com/instagram' : esc(link.title)}</h4>
        </div>
        <button type="button" id="btn-cancel-link-edit" class="shadcn-btn shadcn-btn-outline h-8 px-3 text-xs">Cancelar</button>
      </div>

      <input type="hidden" name="id" value="${esc(link.id || '')}" />
      <input type="hidden" name="slug" value="${esc(link.slug || '')}" />

      <div class="grid sm:grid-cols-2 gap-3">
        <div class="sm:col-span-2">
          <label class="block text-xs font-semibold mb-1">Título del botón *</label>
          <input name="title" required value="${esc(link.title || '')}" placeholder="Ej: Quiero el pack para hacer videos" class="shadcn-input w-full" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Subtítulo descriptivo</label>
          <input name="subtitle" value="${esc(link.subtitle || '')}" placeholder="Ej: Guiones, presets y flujo con IA" class="shadcn-input w-full" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Etiqueta / Badge</label>
          <input name="badge" value="${esc(link.badge || '')}" placeholder="Ej: Nuevo · Pack Pro" class="shadcn-input w-full" />
        </div>
        <div class="sm:col-span-2">
          <label class="block text-xs font-semibold mb-1">URL de destino *</label>
          <input name="url" required value="${esc(link.url || '')}" placeholder="/instagram/pack-videos.html o https://..." class="shadcn-input w-full" />
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            ${URL_PRESETS.map(
    (p) => `<button type="button" data-url-preset="${esc(p.url)}" class="text-[11px] px-2 py-0.5 rounded-md border border-border bg-muted/60 hover:bg-muted text-foreground">${esc(p.label)}</button>`
  ).join('')}
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">URL de imagen miniatura</label>
          <input name="image_url" id="social-link-image-url" value="${esc(link.image_url || '')}" placeholder="/images/..." class="shadcn-input w-full" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">O subir imagen desde equipo</label>
          <input type="file" id="social-link-image-file" accept="image/*" class="block w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-obsidian file:text-white file:text-xs file:font-semibold" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Posición / Orden</label>
          <input type="number" name="sort_order" min="1" value="${Number(link.sort_order || totalCount + 1)}" class="shadcn-input w-full" />
        </div>
        <div class="flex items-end gap-5 pb-1.5">
          <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" name="is_featured" ${link.is_featured ? 'checked' : ''} class="rounded" /> Destacar tarjeta
          </label>
          <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" name="is_active" ${link.is_active !== false ? 'checked' : ''} class="rounded" /> Visible públicamente
          </label>
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-2 border-t border-border">
        <button type="submit" class="shadcn-btn shadcn-btn-primary h-9 px-5 text-xs font-bold">Guardar Enlace</button>
      </div>
    </form>
  `;
}

function renderLinksTab(profile, links) {
  const sorted = [...links].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const totalClicks = sorted.reduce((acc, l) => acc + Number(l.click_count || 0), 0);

  return `
    <div class="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
      <div>
        <div class="grid grid-cols-3 gap-3 mb-4">
          <div class="shadcn-card p-3.5">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Enlaces Totales</p>
            <p class="text-2xl font-bold mt-0.5">${sorted.length}</p>
          </div>
          <div class="shadcn-card p-3.5">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Activos</p>
            <p class="text-2xl font-bold mt-0.5 text-emerald-600">${sorted.filter((l) => l.is_active !== false).length}</p>
          </div>
          <div class="shadcn-card p-3.5">
            <p class="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Clics Totales</p>
            <p class="text-2xl font-bold mt-0.5 text-vermilion">${totalClicks}</p>
          </div>
        </div>

        ${editingLink ? renderLinkEditorCard(editingLink, sorted.length) : ''}

        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-bold uppercase tracking-wider text-muted-foreground">Botones en felicoach.com/instagram (Orden de aparición)</h3>
          <button type="button" id="btn-new-social-link" class="shadcn-btn shadcn-btn-primary h-9 px-4 text-xs font-bold">+ Nuevo Enlace</button>
        </div>

        <div class="space-y-3">
          ${sorted
      .map(
        (l, idx) => `
            <div class="shadcn-card p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${l.is_active === false ? 'opacity-60' : ''}">
              <div class="flex items-center gap-3 flex-1 min-w-0">
                <span class="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-xs font-bold shrink-0">#${idx + 1}</span>
                ${l.image_url
            ? `<img src="${esc(l.image_url)}" alt="${esc(l.title)}" class="w-12 h-12 rounded-xl object-cover border border-border shrink-0" />`
            : `<div class="w-12 h-12 rounded-xl bg-muted flex items-center justify-center text-sm font-bold shrink-0">🔗</div>`
          }
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <p class="font-bold text-sm text-foreground truncate">${esc(l.title)}</p>
                    ${l.badge ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-vermilion/15 text-vermilion">${esc(l.badge)}</span>` : ''}
                    ${l.is_featured ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700">Destacado</span>` : ''}
                    ${l.is_active === false ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">Oculto</span>` : ''}
                  </div>
                  <p class="text-xs text-muted-foreground truncate">${esc(l.subtitle || 'Sin subtítulo')}</p>
                  <p class="text-[11px] font-mono text-sky-700 truncate mt-0.5">${esc(l.url)} · <strong>${Number(l.click_count || 0)} clics</strong></p>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-move-link="${esc(l.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Subir" class="shadcn-btn shadcn-btn-outline h-8 px-2 text-xs disabled:opacity-30">↑</button>
                <button type="button" data-move-link="${esc(l.id)}" data-dir="1" ${idx === sorted.length - 1 ? 'disabled' : ''} title="Bajar" class="shadcn-btn shadcn-btn-outline h-8 px-2 text-xs disabled:opacity-30">↓</button>
                <button type="button" data-toggle-link="${esc(l.id)}" class="shadcn-btn shadcn-btn-outline h-8 px-2.5 text-xs">${l.is_active === false ? 'Activar' : 'Ocultar'}</button>
                <button type="button" data-edit-link="${esc(l.id)}" class="shadcn-btn shadcn-btn-outline h-8 px-2.5 text-xs">Editar</button>
                <button type="button" data-delete-link="${esc(l.id)}" class="shadcn-btn shadcn-btn-outline h-8 px-2.5 text-xs text-rose-600 border-rose-200 hover:bg-rose-50">Eliminar</button>
              </div>
            </div>
          `
      )
      .join('')}
        </div>
      </div>
      ${renderMobilePreview(profile, sorted)}
    </div>
  `;
}

function renderProfileTab(profile, links) {
  const networks = Array.isArray(profile.social_networks) ? profile.social_networks : [];
  return `
    <div class="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
      <form id="social-profile-form" class="shadcn-card p-6 space-y-5">
        <div>
          <h3 class="text-base font-bold">Identidad Pública de felicoach.com/instagram</h3>
          <p class="text-xs text-muted-foreground mt-0.5">Personaliza el perfil, avatar, WhatsApp y redes sociales que ven tus seguidores desde Instagram.</p>
        </div>

        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1">Nombre público</label>
            <input name="display_name" required value="${esc(profile.display_name || '')}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Handle / Usuario</label>
            <input name="handle" required value="${esc(profile.handle || '@felicoach')}" class="shadcn-input w-full" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">Biografía corta</label>
            <textarea name="bio" rows="2" class="shadcn-input w-full py-2">${esc(profile.bio || '')}</textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Avatar (URL)</label>
            <input name="avatar_url" id="social-profile-avatar-url" value="${esc(profile.avatar_url || '')}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Subir nuevo avatar</label>
            <input type="file" id="social-profile-avatar-file" accept="image/*" class="block w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-obsidian file:text-white file:text-xs file:font-semibold" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">WhatsApp Oficial (solo dígitos con código país)</label>
            <input name="whatsapp_number" value="${esc(profile.whatsapp_number || '14695596166')}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Pie de página Linktree</label>
            <input name="footer_text" value="${esc(profile.footer_text || '')}" class="shadcn-input w-full" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">Mensaje prellenado de WhatsApp</label>
            <input name="whatsapp_prefill" value="${esc(profile.whatsapp_prefill || '')}" class="shadcn-input w-full" />
          </div>
        </div>

        <div class="pt-4 border-t border-border">
          <div class="flex items-center justify-between mb-2">
            <h4 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">Conexiones & Redes Sociales</h4>
            <button type="button" id="btn-add-network-row" class="shadcn-btn shadcn-btn-outline h-8 px-3 text-xs">+ Agregar Red</button>
          </div>
          <div id="social-networks-rows" class="space-y-2">
            ${networks
      .map(
        (n, i) => `
              <div class="grid grid-cols-[120px_130px_1fr_auto] gap-2 items-center network-row" data-row-idx="${i}">
                <input name="net_icon" value="${esc(n.icon || 'globe')}" placeholder="instagram/youtube" class="shadcn-input text-xs" />
                <input name="net_label" value="${esc(n.label || '')}" placeholder="Etiqueta" class="shadcn-input text-xs" />
                <input name="net_url" value="${esc(n.url || '')}" placeholder="https://..." class="shadcn-input text-xs" />
                <button type="button" class="btn-remove-net shadcn-btn shadcn-btn-outline h-9 px-2.5 text-xs text-rose-600">✕</button>
              </div>
            `
      )
      .join('')}
          </div>
        </div>

        <div class="flex justify-end pt-3 border-t border-border">
          <button type="submit" class="shadcn-btn shadcn-btn-primary h-10 px-6 text-xs font-bold">Guardar Perfil & Redes</button>
        </div>
      </form>
      ${renderMobilePreview(profile, links)}
    </div>
  `;
}

function renderSmtpTab(smtp) {
  return `
    <div class="grid lg:grid-cols-[1.2fr_0.8fr] gap-6 items-start">
      <form id="social-smtp-form" class="shadcn-card p-6 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-base font-bold">Conexión SMTP Gmail para Formularios de Contacto</h3>
            <p class="text-xs text-muted-foreground mt-0.5">Todos los formularios de tus Landing Pages (/instagram/*.html) guardan el lead aquí y abren WhatsApp.</p>
          </div>
          <span class="text-xs font-bold px-2.5 py-1 rounded-full ${smtp.hasAppPassword ? 'bg-emerald-500/15 text-emerald-700' : 'bg-amber-500/15 text-amber-700'
    }">${smtp.hasAppPassword ? 'App Password Guardado' : 'Pendiente App Password'}</span>
        </div>

        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1">Servidor SMTP</label>
            <input name="smtpHost" value="${esc(smtp.smtpHost || 'smtp.gmail.com')}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Puerto SMTP</label>
            <select name="smtpPort" class="shadcn-input w-full">
              <option value="465" ${String(smtp.smtpPort) === '465' ? 'selected' : ''}>465 (SSL/TLS recomendado)</option>
              <option value="587" ${String(smtp.smtpPort) === '587' ? 'selected' : ''}>587 (STARTTLS)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Cuenta Gmail remitente *</label>
            <input name="gmailUser" type="email" required value="${esc(smtp.gmailUser || 'felicoach@gmail.com')}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">App Password de Google (16 caracteres)</label>
            <input name="appPassword" type="password" placeholder="${smtp.hasAppPassword ? '•••••••••••• (dejar vacío para conservar)' : 'xxxx xxxx xxxx xxxx'}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Nombre del remitente</label>
            <input name="senderName" value="${esc(smtp.senderName || 'Carlos Molano')}" class="shadcn-input w-full" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Correo receptor de leads</label>
            <input name="recipientEmail" type="email" required value="${esc(smtp.recipientEmail || 'felicoach@gmail.com')}" class="shadcn-input w-full" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold mb-1">Webhook secundario opcional (Zapier / Make / n8n)</label>
            <input name="relayWebhookUrl" value="${esc(smtp.relayWebhookUrl || '')}" placeholder="https://hook..." class="shadcn-input w-full" />
          </div>
          <div class="sm:col-span-2">
            <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" name="is_active" ${smtp.is_active !== false ? 'checked' : ''} class="rounded" /> Envío SMTP automático habilitado
            </label>
          </div>
        </div>

        <div class="flex flex-wrap justify-between gap-2 pt-3 border-t border-border">
          <button type="button" id="btn-test-smtp-gmail" class="shadcn-btn shadcn-btn-outline h-10 px-4 text-xs font-bold">Enviar Correo de Prueba ✉️</button>
          <button type="submit" class="shadcn-btn shadcn-btn-primary h-10 px-6 text-xs font-bold">Guardar Conexión Gmail SMTP</button>
        </div>
      </form>

      <div class="shadcn-card p-5 space-y-3 bg-muted/40">
        <p class="text-xs font-bold uppercase tracking-widest text-vermilion">Guía Rápida Gmail SMTP</p>
        <ol class="text-xs text-muted-foreground space-y-2 list-decimal pl-4 leading-relaxed">
          <li>En tu cuenta Google (<strong>felicoach@gmail.com</strong>), activa la <strong>Verificación en 2 pasos</strong>.</li>
          <li>Ve a <em>Seguridad → Contraseñas de aplicaciones</em>, crea una clave para <strong>"FeliCoach Web"</strong> y pégala aquí arriba.</li>
          <li>La clave queda cifrada en <code>public.admin_connections</code> (solo accesible para Admin y la función Serverless <code>/api/send-contact</code>).</li>
          <li>En <strong>Vercel → Environment Variables</strong>, asegúrate de tener <code>SUPABASE_SERVICE_ROLE_KEY</code> para que el endpoint lea la configuración SMTP de forma segura.</li>
        </ol>
      </div>
    </div>
  `;
}

function renderLeadsTab(leads, query) {
  const q = String(query || '').trim().toLowerCase();
  const filtered = q
    ? leads.filter((l) =>
      [l.full_name, l.email, l.phone, l.interest, l.city_company, l.source_page, l.message]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
    : leads;

  return `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-base font-bold">Leads y Consultas Recibidas (${filtered.length})</h3>
          <p class="text-xs text-muted-foreground">Registrados automáticamente desde tus landing pages y Linktree.</p>
        </div>
        <button type="button" id="btn-refresh-social-leads" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">Actualizar Leads</button>
      </div>

      ${filtered.length === 0
      ? `<div class="shadcn-card p-10 text-center text-sm text-muted-foreground">No hay leads registrados todavía. Cuando alguien complete el formulario de cualquier landing (/instagram/*.html), aparecerá aquí inmediatamente.</div>`
      : `<div class="space-y-3">
              ${filtered
        .map((lead) => {
          const st = LEAD_STATUS_META[lead.status] || LEAD_STATUS_META.new;
          const cleanPhone = String(lead.phone || '').replace(/\D/g, '');
          const waHref = cleanPhone
            ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
              `Hola ${lead.full_name}, soy Carlos Molano de FeliCoach. Recibí tu consulta sobre "${lead.interest}".`
            )}`
            : '';
          return `
                    <div class="shadcn-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div class="space-y-1 min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="font-bold text-sm">${esc(lead.full_name)}</span>
                          <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full border ${st.cls}">${st.label}</span>
                          <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${lead.email_sent ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-200 text-slate-700'
            }">${lead.email_sent ? 'Gmail Enviado ✓' : 'Guardado en CRM'}</span>
                          <span class="text-[11px] text-muted-foreground">${formatDateShort(lead.created_at)}</span>
                        </div>
                        <p class="text-xs font-semibold text-vermilion">${esc(lead.interest || 'Consulta General')} · <span class="text-muted-foreground font-normal">${esc(lead.source_page || '')}</span></p>
                        <p class="text-xs text-foreground">${esc(lead.email)} ${lead.phone ? `· 📱 ${esc(lead.phone)}` : ''} ${lead.city_company ? `· 🏢 ${esc(lead.city_company)}` : ''}</p>
                        ${lead.message ? `<p class="text-xs text-muted-foreground bg-muted/50 rounded-lg p-2.5 mt-1">${esc(lead.message)}</p>` : ''}
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        ${waHref
              ? `<a href="${esc(waHref)}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-8 px-3 text-xs text-emerald-700 border-emerald-300">WhatsApp ↗</a>`
              : ''
            }
                        <select data-lead-status="${esc(lead.id)}" class="shadcn-input h-8 text-xs py-0">
                          <option value="new" ${lead.status === 'new' ? 'selected' : ''}>Nuevo</option>
                          <option value="contacted" ${lead.status === 'contacted' ? 'selected' : ''}>Contactado</option>
                          <option value="qualified" ${lead.status === 'qualified' ? 'selected' : ''}>Calificado</option>
                          <option value="archived" ${lead.status === 'archived' ? 'selected' : ''}>Archivado</option>
                        </select>
                      </div>
                    </div>
                  `;
        })
        .join('')}
            </div>`
    }
    </div>
  `;
}

function renderPixelsTab(cfg = {}) {
  const pixelId = sanitizeMetaPixelId(cfg.meta_pixel_id);
  const ga4Id = sanitizeGa4Id(cfg.ga4_measurement_id);
  const enabled = cfg.tracking_enabled !== false;

  return `
    <div class="grid lg:grid-cols-2 gap-6 items-start">
      <form id="social-tracking-form" class="shadcn-card p-6 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="text-base font-bold">Meta Pixel (Facebook / Instagram Ads) &amp; GA4</h3>
            <p class="text-xs text-muted-foreground mt-0.5">Se inyecta automáticamente en todo el sitio público (Home, /en/, /instagram/*, /tienda.html, /taller.html, /portal.html) sin tocar código.</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${
            pixelId && enabled ? 'bg-emerald-500/15 text-emerald-700' : 'bg-amber-500/15 text-amber-700'
          }">${pixelId && enabled ? 'Píxel Activo' : 'Sin ID Activo'}</span>
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Meta Pixel ID (Identificador del conjunto de datos — 15 a 16 dígitos)</label>
          <input type="text" name="meta_pixel_id" inputmode="numeric" value="${esc(pixelId)}" placeholder="Ej: 123456789012345" class="shadcn-input w-full font-mono" />
          <p class="text-[11px] text-muted-foreground mt-1">Lo obtienes en Meta Business Suite → Administrador de eventos → Orígenes de datos → Configuración.</p>
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Google Analytics 4 Measurement ID (Opcional)</label>
          <input type="text" name="ga4_measurement_id" value="${esc(ga4Id)}" placeholder="Ej: G-XXXXXXXXXX" class="shadcn-input w-full font-mono uppercase" />
        </div>

        <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" name="tracking_enabled" ${enabled ? 'checked' : ''} class="rounded" />
          Activar rastreo de eventos en páginas públicas (excluye Admin y Aula privada)
        </label>

        <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
          <a href="/instagram/" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-4 text-xs font-semibold">Probar en /instagram ↗</a>
          <button type="submit" class="shadcn-btn shadcn-btn-primary h-9 px-5 text-xs font-bold">Guardar Píxeles</button>
        </div>
      </form>

      <div class="shadcn-card p-6 space-y-4">
        <div>
          <h4 class="text-sm font-bold">Eventos Conectados Automáticamente</h4>
          <p class="text-xs text-muted-foreground mt-0.5">Todo visitante en cualquier landing pública envía telemetría a Meta Ads Manager:</p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div class="p-3 rounded-xl bg-muted/40 border border-border">
            <strong class="block font-mono text-vermilion">PageView</strong>
            <span class="text-muted-foreground">Cada visita a cualquier ruta pública.</span>
          </div>
          <div class="p-3 rounded-xl bg-muted/40 border border-border">
            <strong class="block font-mono text-vermilion">ViewContent</strong>
            <span class="text-muted-foreground">Landings /instagram/*, cursos, talleres, tienda y drawers.</span>
          </div>
          <div class="p-3 rounded-xl bg-muted/40 border border-border">
            <strong class="block font-mono text-emerald-700">Contact + WhatsAppClick</strong>
            <span class="text-muted-foreground">Cada clic en botones hacia WhatsApp con su origen.</span>
          </div>
          <div class="p-3 rounded-xl bg-muted/40 border border-border">
            <strong class="block font-mono text-emerald-700">Lead &amp; InitiateCheckout</strong>
            <span class="text-muted-foreground">Registros a programas y botones de pago/tienda.</span>
          </div>
          <div class="p-3 rounded-xl bg-muted/40 border border-border">
            <strong class="block font-mono text-sky-700">ScrollDepth + SectionView</strong>
            <span class="text-muted-foreground">Profundidad 25/50/75/100% y secciones realmente vistas.</span>
          </div>
          <div class="p-3 rounded-xl bg-muted/40 border border-border">
            <strong class="block font-mono text-sky-700">EngagedSession</strong>
            <span class="text-muted-foreground">Sesiones reales de 15s y 45s sin rebote.</span>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-300/60 text-xs space-y-1">
          <strong class="text-amber-900">Importante en Producción:</strong>
          <p class="text-amber-900/80">1) Ejecuta <code>011_felicoach_meta_pixel.sql</code> en Supabase SQL Editor. 2) Verifica el dominio <code>felicoach.com</code> en Meta Business Suite usando registro TXT en Cloudflare DNS.</p>
        </div>
      </div>
    </div>
  `;
}

export async function renderSocialModule(host, ctx) {
  if (!loadedOnce || !cachedSmtp || !cachedTracking) {
    loadedOnce = true;
    const [freshProfile, freshLinks, freshLeads, freshSmtp, freshTracking] = await Promise.all([
      fetchSocialProfile().catch(() => ctx.socialProfile || SEED_SOCIAL_PROFILE),
      fetchSocialLinks({ includeInactive: true }).catch(() => ctx.socialLinks || SEED_SOCIAL_LINKS),
      fetchSocialLeads().catch(() => ctx.socialLeads || []),
      fetchGmailSmtpConfig().catch(() => ({})),
      fetchTrackingConfig().catch(() => ({}))
    ]);
    ctx.socialProfile = freshProfile;
    ctx.socialLinks = freshLinks;
    ctx.socialLeads = freshLeads;
    cachedSmtp = freshSmtp;
    cachedTracking = freshTracking;
  }

  const socialProfile = ctx.socialProfile || SEED_SOCIAL_PROFILE;
  const socialLinks = ctx.socialLinks || SEED_SOCIAL_LINKS;
  const socialLeads = ctx.socialLeads || [];

  host.innerHTML = `
    <div class="space-y-5">
      <div class="shadcn-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo Social & Embudo IG</p>
          <h2 class="text-xl font-bold tracking-tight mt-0.5">felicoach.com/instagram · Linktree, Landing Pages SEO & SMTP Gmail</h2>
          <p class="text-xs text-muted-foreground mt-1">Administra tus botones públicos para Instagram, imágenes, redes sociales, Gmail SMTP y leads capturados.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a href="/instagram/index.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3.5 text-xs font-semibold">Ver /instagram ↗</a>
          <a href="/instagram/pack-videos.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">LP Videos</a>
          <a href="/instagram/curso-ia.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">LP IA</a>
          <a href="/instagram/libros.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">LP Libros</a>
          <a href="/instagram/entrenamientos.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">LP Entrenamientos</a>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 border-b border-border pb-3">
        ${[
      { id: 'links', label: `Linktree (${socialLinks.length})` },
      { id: 'profile', label: 'Perfil & Conexiones' },
      { id: 'pixels', label: 'Píxeles / Meta' },
      { id: 'smtp', label: 'SMTP Gmail' },
      { id: 'leads', label: `Leads (${socialLeads.length})` }
    ]
      .map(
        (t) => `
          <button type="button" data-social-tab="${t.id}" class="shadcn-btn h-9 px-4 text-xs font-bold ${activeTab === t.id ? 'shadcn-btn-primary' : 'shadcn-btn-outline'
          }">${t.label}</button>
        `
      )
      .join('')}
      </div>

      <div id="social-tab-content">
        ${activeTab === 'links'
      ? renderLinksTab(socialProfile, socialLinks)
      : activeTab === 'profile'
        ? renderProfileTab(socialProfile, socialLinks)
        : activeTab === 'pixels'
          ? renderPixelsTab(cachedTracking || {})
          : activeTab === 'smtp'
            ? renderSmtpTab(cachedSmtp || {})
            : renderLeadsTab(socialLeads, ctx.searchQuery)
    }
      </div>
    </div>
  `;

  // Tab switcher
  host.querySelectorAll('[data-social-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.socialTab;
      renderSocialModule(host, ctx);
    });
  });

  // Links tab bindings
  host.querySelector('#btn-new-social-link')?.addEventListener('click', () => {
    editingLink = {
      title: '',
      subtitle: '',
      badge: '',
      url: '/instagram/',
      image_url: '',
      sort_order: socialLinks.length + 1,
      is_featured: false,
      is_active: true
    };
    renderSocialModule(host, ctx);
  });

  host.querySelector('#btn-cancel-link-edit')?.addEventListener('click', () => {
    editingLink = null;
    renderSocialModule(host, ctx);
  });

  host.querySelectorAll('[data-url-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = host.querySelector('#social-link-editor-form input[name="url"]');
      if (inp) inp.value = btn.dataset.urlPreset;
    });
  });

  host.querySelector('#social-link-image-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadOrFallbackDataUrl(file, 'logos');
      const target = host.querySelector('#social-link-image-url');
      if (target) target.value = url;
      showToast('Imagen cargada en el enlace.', 'success');
    } catch (err) {
      showToast(err.message || 'No se pudo cargar la imagen.', 'error');
    }
  });

  host.querySelector('#social-link-editor-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await saveSocialLink(
        {
          id: fd.get('id') || undefined,
          slug: fd.get('slug') || undefined,
          title: fd.get('title'),
          subtitle: fd.get('subtitle'),
          badge: fd.get('badge'),
          url: fd.get('url'),
          image_url: fd.get('image_url'),
          sort_order: Number(fd.get('sort_order') || 1),
          is_featured: fd.get('is_featured') === 'on',
          is_active: fd.get('is_active') === 'on'
        },
        ctx.profile
      );
      editingLink = null;
      ctx.socialLinks = await fetchSocialLinks({ includeInactive: true });
      showToast('Enlace de Linktree guardado.', 'success');
      renderSocialModule(host, ctx);
    } catch (err) {
      showToast(err.message || 'Error guardando enlace.', 'error');
    }
  });

  host.querySelectorAll('[data-edit-link]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = socialLinks.find((l) => l.id === btn.dataset.editLink);
      if (target) {
        editingLink = { ...target };
        renderSocialModule(host, ctx);
      }
    });
  });

  host.querySelectorAll('[data-toggle-link]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = socialLinks.find((l) => l.id === btn.dataset.toggleLink);
      if (!target) return;
      await saveSocialLink({ ...target, is_active: target.is_active === false }, ctx.profile);
      ctx.socialLinks = await fetchSocialLinks({ includeInactive: true });
      showToast('Visibilidad actualizada.', 'success');
      renderSocialModule(host, ctx);
    });
  });

  host.querySelectorAll('[data-delete-link]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este enlace de felicoach.com/instagram?')) return;
      await deleteSocialLink(btn.dataset.deleteLink, ctx.profile);
      ctx.socialLinks = await fetchSocialLinks({ includeInactive: true });
      showToast('Enlace eliminado.', 'success');
      renderSocialModule(host, ctx);
    });
  });

  host.querySelectorAll('[data-move-link]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const dir = Number(btn.dataset.dir || 0);
      const sorted = [...socialLinks].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
      const idx = sorted.findIndex((l) => l.id === btn.dataset.moveLink);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
      const a = sorted[idx];
      const b = sorted[swapIdx];
      await Promise.all([
        saveSocialLink({ ...a, sort_order: swapIdx + 1 }, ctx.profile),
        saveSocialLink({ ...b, sort_order: idx + 1 }, ctx.profile)
      ]);
      ctx.socialLinks = await fetchSocialLinks({ includeInactive: true });
      renderSocialModule(host, ctx);
    });
  });

  // Profile tab bindings
  host.querySelector('#social-profile-avatar-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await uploadOrFallbackDataUrl(file, 'logos');
    const target = host.querySelector('#social-profile-avatar-url');
    if (target) target.value = url;
    showToast('Avatar cargado.', 'success');
  });

  host.querySelector('#btn-add-network-row')?.addEventListener('click', () => {
    const container = host.querySelector('#social-networks-rows');
    if (!container) return;
    const row = document.createElement('div');
    row.className = 'grid grid-cols-[120px_130px_1fr_auto] gap-2 items-center network-row';
    row.innerHTML = `
      <input name="net_icon" value="globe" placeholder="instagram/youtube" class="shadcn-input text-xs" />
      <input name="net_label" value="" placeholder="Etiqueta" class="shadcn-input text-xs" />
      <input name="net_url" value="" placeholder="https://..." class="shadcn-input text-xs" />
      <button type="button" class="btn-remove-net shadcn-btn shadcn-btn-outline h-9 px-2.5 text-xs text-rose-600">✕</button>
    `;
    container.appendChild(row);
    row.querySelector('.btn-remove-net')?.addEventListener('click', () => row.remove());
  });

  host.querySelectorAll('.btn-remove-net').forEach((btn) => {
    btn.addEventListener('click', () => btn.closest('.network-row')?.remove());
  });

  host.querySelector('#social-profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const networks = Array.from(form.querySelectorAll('.network-row'))
      .map((row) => ({
        icon: row.querySelector('[name="net_icon"]')?.value.trim() || 'globe',
        label: row.querySelector('[name="net_label"]')?.value.trim() || '',
        url: row.querySelector('[name="net_url"]')?.value.trim() || ''
      }))
      .filter((n) => n.label && n.url);

    ctx.socialProfile = await saveSocialProfile(
      {
        display_name: fd.get('display_name'),
        handle: fd.get('handle'),
        bio: fd.get('bio'),
        avatar_url: fd.get('avatar_url'),
        whatsapp_number: fd.get('whatsapp_number'),
        whatsapp_prefill: fd.get('whatsapp_prefill'),
        footer_text: fd.get('footer_text'),
        social_networks: networks
      },
      ctx.profile
    );
    showToast('Perfil y conexiones sociales guardadas.', 'success');
    renderSocialModule(host, ctx);
  });

  // Pixels / Meta tab binding
  host.querySelector('#social-tracking-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rawPixel = String(fd.get('meta_pixel_id') || '').trim();
    const cleanPixel = sanitizeMetaPixelId(rawPixel);
    if (rawPixel && !cleanPixel) {
      showToast('El Meta Pixel ID debe contener entre 8 y 20 dígitos numéricos.', 'error');
      return;
    }
    try {
      cachedTracking = await saveTrackingConfig(
        {
          meta_pixel_id: cleanPixel,
          ga4_measurement_id: String(fd.get('ga4_measurement_id') || '').trim(),
          tracking_enabled: fd.get('tracking_enabled') === 'on'
        },
        ctx.profile
      );
      showToast('Configuración de Meta Pixel y analítica guardada.', 'success');
      renderSocialModule(host, ctx);
    } catch (err) {
      showToast(err.message || 'No se pudo guardar la configuración de píxeles.', 'error');
    }
  });

  // SMTP tab bindings
  host.querySelector('#social-smtp-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await saveGmailSmtpConfig(
        {
          id: cachedSmtp?.id,
          smtpHost: fd.get('smtpHost'),
          smtpPort: fd.get('smtpPort'),
          gmailUser: fd.get('gmailUser'),
          appPassword: fd.get('appPassword'),
          senderName: fd.get('senderName'),
          recipientEmail: fd.get('recipientEmail'),
          relayWebhookUrl: fd.get('relayWebhookUrl'),
          is_active: fd.get('is_active') === 'on'
        },
        ctx.profile
      );
      cachedSmtp = await fetchGmailSmtpConfig();
      showToast('Configuración Gmail SMTP guardada.', 'success');
      renderSocialModule(host, ctx);
    } catch (err) {
      showToast(err.message || 'No se pudo guardar SMTP.', 'error');
    }
  });

  host.querySelector('#btn-test-smtp-gmail')?.addEventListener('click', async () => {
    const toEmail = host.querySelector('#social-smtp-form input[name="recipientEmail"]')?.value || 'felicoach@gmail.com';
    try {
      showToast('Enviando correo de prueba vía /api/send-contact...', 'info');
      const res = await sendTestGmailSmtp(toEmail);
      showToast(res.message || 'Correo de prueba enviado correctamente.', 'success');
    } catch (err) {
      showToast(err.message || 'No se pudo enviar correo de prueba.', 'error');
    }
  });

  // Leads tab bindings
  host.querySelector('#btn-refresh-social-leads')?.addEventListener('click', async () => {
    ctx.socialLeads = await fetchSocialLeads();
    renderSocialModule(host, ctx);
  });

  host.querySelectorAll('[data-lead-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await updateSocialLeadStatus(sel.dataset.leadStatus, sel.value, ctx.profile);
      ctx.socialLeads = await fetchSocialLeads();
      showToast('Estado del lead actualizado.', 'success');
      renderSocialModule(host, ctx);
    });
  });
}
