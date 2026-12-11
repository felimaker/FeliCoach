// ============================================================================
// FeliCoach Enterprise LMS — Controlador del Panel Administrador Master (admin.html)
// 7 Módulos Completos + Modales Nativos <dialog> + 100% Mobile Responsive
// ============================================================================
import {
  getCurrentSession,
  onAuthChange,
  signInWithGoogle,
  signInWithEmail,
  signOutUser,
  getUserProfile,
  isAdminUser,
  inspectOAuthCallback,
  cleanOAuthUrlParams,
  consumeOAuthRedirectTarget,
  PROFILE_FIELD_LABELS
} from '/js/portal/authService.js';
import { getAdminUrl } from '/js/portal/config.js';
import {
  AVAILABLE_CONTENT_FOLDERS,
  CERTIFICATE_DESIGNS,
  CERTIFICATE_LAYOUTS,
  CERTIFICATE_SECTION_ORDERS
} from '/js/shared/lmsSeedData.js';
import {
  getAcademyProductionStats,
  AI_ACADEMY_ECOSYSTEM,
  AI_NEXTGEN_METRICS,
  AI_NEXTGEN_PILLARS
} from '/js/shared/aiAcademyData.js';
import { openQrDialogForProgram, getProgramRegistrationUrl } from '/js/shared/qrHelper.js';
import {
  fetchStoreProducts,
  saveStoreProduct,
  deleteStoreProduct,
  fetchStoreSettings,
  saveStoreSettings,
  fetchStoreOrders,
  updateStoreOrderStatus
} from '/js/shared/storeService.js';
import { fetchBillingDocuments } from '/js/shared/billingDocsService.js';
import { renderDocumentsModule } from './documentsModule.js';
import { initGlobalTheme, fetchSiteTheme } from '/js/shared/themeEngine.js';
import {
  fetchSocialLeads,
  fetchSocialLinks,
  fetchSocialProfile
} from '/js/shared/socialService.js';
import { renderSocialModule } from './socialModule.js';
import { renderThemeModule } from './themeModule.js';
import { renderOverviewModule } from './overviewModule.js';
import {
  openCourseDetailWorkspace,
  renderProgramsWorkspaceModule,
  resetCourseDetailWorkspace
} from './programsModule.js';
import {
  fetchPrograms,
  saveProgram,
  deleteProgram,
  isProgramInActivePeriod,
  fetchAccessRequests,
  reviewAccessRequest,
  adminGrantDirectAccess,
  fetchCertificateRequests,
  buildCertificateRenderPayload,
  approveAndSignCertificate,
  rejectCertificateRequest,
  fetchChangeRequests,
  resolveChangeRequest,
  fetchAllies,
  saveAlly,
  deleteAlly,
  fetchSigners,
  saveSigner,
  deleteSigner,
  fetchCertificateTemplates,
  saveCertificateTemplate,
  fetchAdminConnections,
  saveAdminConnection,
  deleteAdminConnection,
  testAdminConnection,
  fetchAllProfiles,
  adminUpdateUserProfile,
  fetchAuditLogs,
  uploadAcademyAsset,
  fetchProgramOrders,
  updateOrderStatus,
  generateProgramFromJson,
  fetchWorkshopParticipantLogs
} from '/js/shared/lmsService.js';
import {
  renderMultiDesignCertificate,
  generateCertificatePdfBlob,
  downloadCanvasAsPdf,
  downloadCanvasAsPng,
  printCanvasAsPdf,
  createSignaturePad
} from '/js/shared/certificateEngine.js';
import {
  esc,
  openModal,
  closeModal,
  formatDateShort,
  toDateInputValue,
  showToast
} from '/js/shared/dialogUtils.js';
import {
  mountThreeHeroCanvas,
  animateListEntrance,
  animateSwitchToggle,
  animateModalOpen,
  initAllLottieBadges,
  initAnimeScrollCounters
} from '/js/shared/disruptiveMotion.js';

const state = {
  session: null,
  profile: null,
  activeModule: 'overview',
  searchQuery: '',
  programs: [],
  accessRequests: [],
  certRequests: [],
  changeRequests: [],
  allies: [],
  signers: [],
  templates: [],
  connections: [],
  users: [],
  auditLogs: [],
  orders: [],
  billingDocuments: [],
  workshopLogs: [],
  socialProfile: null,
  socialLinks: [],
  socialLeads: [],
  siteTheme: null,
  selectedCrmUserId: null,
  billingStatusFilter: 'all',
  selectedAccessReq: null,
  selectedCertReq: null,
  activeStudioProgramId: null,
  activeGenProgramId: null,
  sigPad: null,
  editingConn: null
};

async function loadAllAdminData() {
  const [
    programs,
    accessReqs,
    certReqs,
    changeReqs,
    allies,
    signers,
    templates,
    connections,
    users,
    auditLogs,
    orders,
    storeProducts,
    storeSettings,
    storeOrders,
    billingDocuments,
    socialProfile,
    socialLinks,
    socialLeads,
    siteTheme,
    workshopLogs
  ] = await Promise.all([
    fetchPrograms({ includeHidden: true }),
    fetchAccessRequests(),
    fetchCertificateRequests(),
    fetchChangeRequests(),
    fetchAllies(),
    fetchSigners(),
    fetchCertificateTemplates(),
    fetchAdminConnections(),
    fetchAllProfiles(),
    fetchAuditLogs(),
    fetchProgramOrders(),
    fetchStoreProducts({ includeInactive: true }),
    fetchStoreSettings(),
    fetchStoreOrders(),
    fetchBillingDocuments(),
    fetchSocialProfile().catch(() => null),
    fetchSocialLinks({ includeInactive: true }).catch(() => []),
    fetchSocialLeads().catch(() => []),
    fetchSiteTheme().catch(() => null),
    fetchWorkshopParticipantLogs().catch(() => [])
  ]);

  state.programs = programs;
  state.accessRequests = accessReqs;
  state.certRequests = certReqs;
  state.changeRequests = changeReqs;
  state.allies = allies;
  state.signers = signers;
  state.templates = templates;
  state.connections = connections;
  state.users = users;
  state.auditLogs = auditLogs;
  state.orders = orders;
  state.storeProducts = storeProducts;
  state.storeSettings = storeSettings;
  state.storeOrders = storeOrders;
  state.billingDocuments = billingDocuments;
  state.socialProfile = socialProfile;
  state.socialLinks = socialLinks;
  state.socialLeads = socialLeads;
  state.siteTheme = siteTheme;
  state.workshopLogs = workshopLogs;

  if (!state.activeStudioProgramId && programs.length > 0) {
    state.activeStudioProgramId = programs[0].id;
  }
  if (!state.activeGenProgramId && programs.length > 0) {
    state.activeGenProgramId = programs[0].id;
  }

  renderKpisAndBadges();
}

function matchesAdminSearch(...fields) {
  const q = (state.searchQuery || '').trim().toLowerCase();
  if (!q) return true;
  return fields.filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
}

function syncAdminMui(overrides = {}) {
  const pendingAccess = state.accessRequests.filter((r) => r.status === 'pending').length;
  const pendingCerts = state.certRequests.filter((c) => c.status === 'pending').length;
  const detail = {
    loggedIn: Boolean(state.session?.user && isAdminUser(state.profile, state.session.user)),
    identity: state.profile
      ? `Master: ${state.profile.full_name || state.profile.email}`
      : 'Sesión no iniciada',
    activeModule: state.activeModule,
    pendingAccess,
    pendingCerts,
    searchQuery: state.searchQuery,
    ...overrides
  };
  window.__fcAdminLastMuiState = detail;
  window.dispatchEvent(new CustomEvent('fc-admin-mui-sync', { detail }));
}

function renderKpisAndBadges() {
  const activeCount = state.programs.filter((p) => isProgramInActivePeriod(p)).length;
  const pendingAccess = state.accessRequests.filter((r) => r.status === 'pending').length;
  const pendingCerts = state.certRequests.filter((c) => c.status === 'pending').length;
  const signedCerts = state.certRequests.filter((c) => c.status === 'approved_signed').length;

  syncAdminMui({ pendingAccess, pendingCerts });

  const grid = document.getElementById('adminKpiGrid');
  if (!grid) return;
  grid.innerHTML = `
    <div class="shadcn-card p-4 sm:p-5 hover:-translate-y-1 transition-all duration-300">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider text-obsidian/55">Activos en Periodo</span>
        <span class="w-8 h-8 rounded-xl bg-obsidian/5 text-obsidian flex items-center justify-center font-bold text-xs">●</span>
      </div>
      <div class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian mt-2">
        <span data-anime-count="${activeCount}">${activeCount}</span> <span class="text-xs font-normal text-obsidian/50">/ ${state.programs.length} total</span>
      </div>
    </div>
    <div class="shadcn-card p-4 sm:p-5 hover:-translate-y-1 transition-all duration-300 border-l-4 border-l-vermilion">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider text-vermilion">Accesos por Aprobar</span>
        <span class="w-8 h-8 rounded-xl bg-vermilion/10 text-vermilion flex items-center justify-center font-bold text-xs">!</span>
      </div>
      <div class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian mt-2" data-anime-count="${pendingAccess}">${pendingAccess}</div>
    </div>
    <div class="shadcn-card p-4 sm:p-5 hover:-translate-y-1 transition-all duration-300 border-l-4 border-l-champagne">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider text-amber-700">Certificados por Firmar</span>
        <span class="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">★</span>
      </div>
      <div class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian mt-2" data-anime-count="${pendingCerts}">${pendingCerts}</div>
    </div>
    <div class="shadcn-card p-4 sm:p-5 hover:-translate-y-1 transition-all duration-300 border-l-4 border-l-emerald-600">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Certificados Firmados</span>
        <span class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">✓</span>
      </div>
      <div class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian mt-2" data-anime-count="${signedCerts}">${signedCerts}</div>
    </div>
  `;
  initAnimeScrollCounters('#adminKpiGrid [data-anime-count]');
  animateListEntrance('#adminKpiGrid');
}

function setModule(mod) {
  state.activeModule = mod;
  if (mod === 'programs') resetCourseDetailWorkspace();
  syncAdminMui({ activeModule: mod });
  renderActiveModule();
}

// ============================================================================
// MÓDULO 1: CURSOS Y TALLERES (Periodos, Visibilidad, Aliados, ¿Certificable?)
// ============================================================================
function openProgramModal(program = null) {
  const form = document.getElementById('programForm');
  form.reset();

  const presetSelect = document.getElementById('progFolderPreset');
  presetSelect.innerHTML = `
    <option value="">— Seleccionar carpeta física o escribir ruta manual —</option>
    ${AVAILABLE_CONTENT_FOLDERS.map(
      (f) => `<option value="${esc(f.slug)}">${esc(f.folder_label)} (${esc(f.title)})</option>`
    ).join('')}
  `;

  const selectedAllies = program?.ally_ids?.length
    ? program.ally_ids
    : state.allies.slice(0, 1).map((a) => a.id);
  document.getElementById('progAlliesChecks').innerHTML = state.allies
    .map(
      (a) => `
      <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 text-xs cursor-pointer">
        <input type="checkbox" name="ally_check" value="${esc(a.id)}" ${
          selectedAllies.includes(a.id) || selectedAllies.includes(a.slug) ? 'checked' : ''
        } class="accent-obsidian" />
        <span>${esc(a.name)}</span>
      </label>
    `
    )
    .join('');

  const selectedSigners = program?.signer_ids?.length
    ? program.signer_ids
    : state.signers.slice(0, 1).map((s) => s.id);
  document.getElementById('progSignersChecks').innerHTML = state.signers
    .map(
      (s) => `
      <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 text-xs cursor-pointer">
        <input type="checkbox" name="signer_check" value="${esc(s.id)}" ${
          selectedSigners.includes(s.id) || selectedSigners.includes(s.slug) ? 'checked' : ''
        } class="accent-obsidian" />
        <span>${esc(s.full_name)}</span>
      </label>
    `
    )
    .join('');

  if (program) {
    form.elements.id.value = program.id;
    if (form.elements.delivery_mode) {
      form.elements.delivery_mode.value = program.delivery_mode || (program.kind === 'course' ? 'virtual_course' : 'select_workshop');
    }
    form.elements.kind.value = program.kind || 'workshop';
    form.elements.client_name.value = program.client_name || '';
    form.elements.version_folder.value = program.version_folder || '';
    form.elements.access_code.value = program.access_code || '';
    form.elements.title.value = program.title || '';
    form.elements.description.value = program.description || '';
    form.elements.content_path.value = program.content_path || '';
    form.elements.presentation_path.value = program.presentation_path || '';
    if (form.elements.cover_url) form.elements.cover_url.value = program.cover_url || '';
    if (form.elements.max_capacity) form.elements.max_capacity.value = program.max_capacity ?? '';
    if (form.elements.is_flagship) form.elements.is_flagship.checked = Boolean(program.is_flagship);
    form.elements.start_date.value = toDateInputValue(program.start_date);
    form.elements.end_date.value = toDateInputValue(program.end_date);
    form.elements.duration_hours.value = program.duration_hours || 8;
    form.elements.status.value = program.status || 'active';
    form.elements.is_public.checked = program.is_public !== false;
    if (form.elements.registration_open) form.elements.registration_open.checked = Boolean(program.registration_open);
    form.elements.has_certificate.checked = program.has_certificate !== false;
    if (form.elements.show_public_qr) form.elements.show_public_qr.checked = program.show_public_qr !== false;
  } else {
    const today = new Date();
    const nextWeek = new Date(Date.now() + 7 * 86400000);
    form.elements.start_date.value = toDateInputValue(today.toISOString());
    form.elements.end_date.value = toDateInputValue(nextWeek.toISOString());
  }

  const modeSelect = document.getElementById('progDeliveryMode');
  if (modeSelect) {
    modeSelect.onchange = () => {
      form.elements.kind.value = modeSelect.value === 'virtual_course' ? 'course' : 'workshop';
    };
  }

  presetSelect.onchange = () => {
    const found = AVAILABLE_CONTENT_FOLDERS.find((f) => f.slug === presetSelect.value);
    if (!found) return;
    if (form.elements.delivery_mode && found.delivery_mode) {
      form.elements.delivery_mode.value = found.delivery_mode;
    }
    form.elements.kind.value = found.kind;
    form.elements.client_name.value = found.client_name;
    form.elements.version_folder.value = found.version_folder;
    form.elements.title.value = found.title;
    form.elements.content_path.value = found.content_path;
    form.elements.presentation_path.value = found.presentation_path || '';
    form.elements.duration_hours.value = found.duration_hours || 8;
  };

  openModal(document.getElementById('programDialog'));
}

function renderProgramsModule(host) {
  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 1 · Carpetas /cursos y /talleres</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Cursos y Talleres por Periodo</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Configura visibilidad pública durante las fechas, aliados con logo y habilitación de certificado.</p>
      </div>
      <button id="btnNewProgram" type="button" class="px-5 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors shrink-0 cursor-pointer">
        + Nuevo Curso / Taller
      </button>
    </section>

    <div class="space-y-4">
      ${state.programs
        .filter((p) => matchesAdminSearch(p.title, p.client_name, p.version_folder, p.access_code, p.description))
        .map((p) => {
          const activeNow = isProgramInActivePeriod(p);
          const approvedCount = state.accessRequests.filter(
            (r) => (r.program_id === p.id || r.program_slug === p.slug) && r.status === 'approved'
          ).length;
          const allyNames = state.allies
            .filter((a) => (p.ally_ids || []).includes(a.id) || (p.ally_ids || []).includes(a.slug))
            .map((a) => a.name)
            .join(', ');

          return `
            <article class="bg-white rounded-3xl border ${activeNow ? 'border-emerald-500/40' : 'border-obsidian/10'} p-5 sm:p-6 shadow-sm space-y-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      p.kind === 'workshop' ? 'bg-sky-100 text-sky-900' : 'bg-champagne/40 text-obsidian'
                    }">${p.kind === 'workshop' ? 'Taller (/talleres)' : 'Curso (/cursos)'}</span>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      activeNow ? 'bg-emerald-100 text-emerald-900' : 'bg-obsidian/10 text-obsidian/65'
                    }">${activeNow ? '● Activo en Periodo' : 'Fuera de fecha / Borrador'}</span>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-alabaster text-obsidian/75">
                      ${p.is_public ? 'Público en panel' : 'Privado (solo código/lista)'}
                    </span>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-alabaster text-obsidian/75">
                      ${p.has_certificate ? `Con Certificado (${p.cert_grace_days ?? 7}d post)` : 'Sin Certificado'}
                    </span>
                  </div>
                  <h2 class="font-display font-bold text-lg text-obsidian mt-2">${esc(p.title)}</h2>
                  <p class="text-xs text-obsidian/70 mt-1">${esc(p.description)}</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${activeNow ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-obsidian/15 bg-alabaster text-obsidian/70'} text-xs font-bold cursor-pointer select-none transition-colors">
                    <input type="checkbox" data-toggle-active="${esc(p.id)}" ${activeNow ? 'checked' : ''} class="sr-only" />
                    <span data-switch-track="${esc(p.id)}" class="relative inline-block w-8 h-4 rounded-full" style="background-color:${activeNow ? '#059669' : 'rgba(9, 9, 11, 0.25)'}">
                      <span data-switch-thumb="${esc(p.id)}" class="absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-sm" style="transform:translateX(${activeNow ? '16px' : '0px'})"></span>
                    </span>
                    <span data-switch-label="${esc(p.id)}">${activeNow ? 'Activo' : 'Inactivo'}</span>
                  </label>
                  <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${p.show_public_qr !== false ? 'border-sky-300 bg-sky-50 text-sky-900' : 'border-obsidian/15 bg-alabaster text-obsidian/65'} text-xs font-bold cursor-pointer select-none transition-colors" title="Activar/Desactivar Landing Pública con QR">
                    <input type="checkbox" data-toggle-public-qr="${esc(p.id)}" ${p.show_public_qr !== false ? 'checked' : ''} class="sr-only" />
                    <span data-qr-track="${esc(p.id)}" class="relative inline-block w-7 h-4 rounded-full" style="background-color:${p.show_public_qr !== false ? '#0284C7' : 'rgba(9, 9, 11, 0.25)'}">
                      <span data-qr-thumb="${esc(p.id)}" class="absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-sm" style="transform:translateX(${p.show_public_qr !== false ? '12px' : '0px'})"></span>
                    </span>
                    <span data-qr-label="${esc(p.id)}">${p.show_public_qr !== false ? 'URL Pública ON' : 'URL Pública OFF'}</span>
                  </label>
                  <button type="button" data-qr-prog="${esc(p.id)}" class="px-3.5 py-2 rounded-full bg-champagne/25 hover:bg-champagne/40 text-obsidian text-xs font-bold cursor-pointer">
                    QR &amp; Link Registro
                  </button>
                  <button type="button" data-edit-prog="${esc(p.id)}" class="px-3.5 py-2 rounded-full border border-obsidian/20 hover:border-obsidian text-xs font-bold cursor-pointer">
                    Configurar
                  </button>
                  <button type="button" data-del-prog="${esc(p.id)}" class="px-3 py-2 rounded-full text-red-700 hover:bg-red-50 text-xs font-bold cursor-pointer">
                    Eliminar
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-alabaster/70 text-xs">
                <div><span class="text-obsidian/50 block">Cliente / Carpeta</span><strong>${esc(p.client_name)} · ${esc(p.version_folder)}</strong></div>
                <div><span class="text-obsidian/50 block">Fechas Activas</span><strong>${formatDateShort(p.start_date)} → ${formatDateShort(p.end_date)}</strong></div>
                <div><span class="text-obsidian/50 block">Aliados en Certificado</span><strong>${esc(allyNames || 'FeliCoach')}</strong></div>
                <div><span class="text-obsidian/50 block">Inscritos Aprobados</span><strong>${approvedCount} participante(s) · Cód: ${esc(p.access_code || '—')}</strong></div>
              </div>

              <div class="flex flex-wrap items-center gap-2 pt-1">
                ${
                    p.content_path
                      ? `<a href="${esc(p.kind === 'workshop' && p.content_path.includes('starmedica/09-DICIEMBRE') ? '/talleres/starmedica/09-DICIEMBRE/flow-admin.html' : p.content_path)}" class="px-4 py-2 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors">Abrir Aula / Flow Facilitador →</a>`
                      : ''
                }
                ${
                  activeNow && p.show_public_qr !== false
                    ? `<a href="/taller.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener" class="px-4 py-2 rounded-full bg-sky-50 border border-sky-200 hover:border-sky-400 text-sky-900 text-xs font-bold">Landing Pública + QR ↗</a>`
                    : ''
                }
                ${
                  p.presentation_path
                    ? `<a href="${esc(p.presentation_path)}" class="px-4 py-2 rounded-full border border-obsidian/15 hover:border-obsidian text-xs font-bold">Abrir Presentación Ejecutiva</a>`
                    : ''
                }
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  document.getElementById('btnNewProgram')?.addEventListener('click', () => openProgramModal(null));

  host.querySelectorAll('[data-toggle-active]').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const pid = chk.dataset.toggleActive;
      const prog = state.programs.find((p) => p.id === pid);
      if (!prog) return;
      const thumb = host.querySelector(`[data-switch-thumb="${pid}"]`);
      const track = host.querySelector(`[data-switch-track="${pid}"]`);
      const lbl = host.querySelector(`[data-switch-label="${pid}"]`);

      if (!chk.checked) {
        animateSwitchToggle(thumb, track, false);
        if (lbl) lbl.textContent = 'Inactivo';
        const oneMinAgo = new Date(Date.now() - 60 * 1000).toISOString();
        const updated = {
          ...prog,
          status: 'completed',
          end_date: oneMinAgo,
          enrollment_end: oneMinAgo
        };
        const idx = state.programs.findIndex((p) => p.id === pid);
        if (idx >= 0) state.programs[idx] = updated;
        await saveProgram(updated, state.profile);
        showToast('Curso/Taller desactivado (1 min antes) ✓');
        setTimeout(() => {
          renderKpisAndBadges();
          renderProgramsModule(host);
        }, 260);
        return;
      }

      // Al activar, abrir modal animado con Motion.dev para escoger duración (1 día, 2 días, 1 semana...)
      chk.checked = false;
      state.activatingProgram = prog;
      const titleEl = document.getElementById('activatePeriodTitle');
      if (titleEl) titleEl.textContent = `Activar: ${prog.title}`;
      const customInp = document.getElementById('activateCustomEnd');
      if (customInp) {
        const plus7 = new Date(Date.now() + 7 * 86400000);
        customInp.value = toDateTimeLocal(plus7.toISOString());
      }
      const dlg = document.getElementById('activatePeriodDialog');
      openModal(dlg);
      animateModalOpen(dlg);
    });
  });

  host.querySelectorAll('[data-toggle-public-qr]').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const pid = chk.dataset.togglePublicQr;
      const prog = state.programs.find((p) => p.id === pid);
      if (!prog) return;
      const enabled = chk.checked;
      const thumb = host.querySelector(`[data-qr-thumb="${pid}"]`);
      const track = host.querySelector(`[data-qr-track="${pid}"]`);
      const lbl = host.querySelector(`[data-qr-label="${pid}"]`);
      animateSwitchToggle(thumb, track, enabled);
      if (lbl) lbl.textContent = enabled ? 'URL Pública ON' : 'URL Pública OFF';
      const updated = { ...prog, show_public_qr: enabled };
      const idx = state.programs.findIndex((p) => p.id === pid);
      if (idx >= 0) state.programs[idx] = updated;
      await saveProgram(updated, state.profile);
      showToast(enabled ? 'Landing Pública + QR activada ✓' : 'Landing Pública desactivada ✓');
      setTimeout(() => renderProgramsModule(host), 220);
    });
  });

  host.querySelectorAll('[data-qr-prog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prog = state.programs.find((p) => p.id === btn.dataset.qrProg);
      if (prog) openQrDialogForProgram(prog);
    });
  });
  host.querySelectorAll('[data-edit-prog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prog = state.programs.find((p) => p.id === btn.dataset.editProg);
      if (prog) openProgramModal(prog);
    });
  });
  host.querySelectorAll('[data-del-prog]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteProgram(btn.dataset.delProg, state.profile);
      showToast('Programa eliminado.');
      await loadAllAdminData();
      renderActiveModule();
    });
  });
}

// ============================================================================
// MÓDULO 2: RECEPCIÓN Y CONTROL DE SOLICITUDES DE ACCESO A CURSOS/TALLERES
// ============================================================================
function openReviewAccessModal(req) {
  state.selectedAccessReq = req;
  const prof = req.profiles || req.applicant_profile || {};
  const prog = req.programs || state.programs.find((p) => p.id === req.program_id) || {};

  document.getElementById('reviewAccessApplicantCard').innerHTML = `
    <p class="text-sm font-bold text-obsidian">${esc(prof.full_name || req.applicant_name || 'Participante')}</p>
    <p><strong>Email:</strong> ${esc(prof.email || req.invited_email || '—')} · <strong>Tel:</strong> ${esc(prof.phone || '—')}</p>
    <p><strong>Documento:</strong> ${esc(prof.document_id || '—')} · <strong>Ciudad:</strong> ${esc(prof.city || '—')}</p>
    <p><strong>Profesión / Empresa:</strong> ${esc(prof.profession || '—')} ${prof.company ? `(${esc(prof.company)})` : ''}</p>
    <p class="pt-1 border-t border-obsidian/10"><strong>Solicita acceso a:</strong> ${esc(prog.title || req.program_slug)} (${esc(prog.version_folder || '')})</p>
    ${req.request_note ? `<p class="text-vermilion font-medium">Nota del usuario: "${esc(req.request_note)}"</p>` : ''}
  `;
  document.getElementById('revAccessMode').value = req.access_mode || 'participant';
  document.getElementById('revAccessNote').value = req.admin_note || '';
  openModal(document.getElementById('reviewAccessDialog'));
}

function renderAccessModule(host) {
  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 2 · Lista Maestra de Acceso</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Recepción de Solicitudes a Cursos y Talleres</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Aprueba quién puede ingresar a cada curso o taller activo y define su modo de acceso.</p>
      </div>
      <button id="btnOpenGrantAccess" type="button" class="px-5 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors shrink-0 cursor-pointer">
        + Dar Acceso Directo
      </button>
    </section>

    <section class="bg-white rounded-3xl border border-obsidian/10 p-4 sm:p-6 shadow-sm">
      ${
        state.accessRequests.length === 0
          ? `<div class="py-10 text-center text-sm text-obsidian/60">No hay solicitudes de acceso registradas todavía. Puedes pre-autorizar participantes con "+ Dar Acceso Directo".</div>`
          : `
        <div tabindex="0" role="region" aria-label="Solicitudes de acceso a cursos" class="fc-table-region">
          <table class="fc-table">
            <thead class="bg-alabaster">
              <tr>
                <th>Participante</th>
                <th>Curso / Taller</th>
                <th>Nivel</th>
                <th>Estado</th>
                <th>Acción Master</th>
              </tr>
            </thead>
            <tbody>
              ${state.accessRequests
                .filter((r) => {
                  const prof = r.profiles || r.applicant_profile || {};
                  const prog = r.programs || state.programs.find((p) => p.id === r.program_id) || {};
                  return matchesAdminSearch(prof.full_name, prof.email, r.applicant_name, r.invited_email, prog.title, prog.client_name);
                })
                .map((r) => {
                  const prof = r.profiles || r.applicant_profile || {};
                  const prog = r.programs || state.programs.find((p) => p.id === r.program_id) || {};
                  const stBadge =
                    r.status === 'approved'
                      ? '<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">Aprobado ✓</span>'
                      : r.status === 'pending'
                        ? '<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">Pendiente</span>'
                        : '<span class="px-2.5 py-1 rounded-full bg-red-100 text-red-900 text-xs font-bold">Rechazado</span>';

                  return `
                    <tr>
                      <td data-label="Participante">
                        <div>
                          <strong class="block text-obsidian">${esc(prof.full_name || r.applicant_name)}</strong>
                          <span class="text-xs text-obsidian/60">${esc(prof.email || r.invited_email)}</span>
                        </div>
                      </td>
                      <td data-label="Programa">
                        <div>
                          <span class="font-semibold block">${esc(prog.title || r.program_slug)}</span>
                          <span class="text-xs text-obsidian/55">${esc(prog.client_name || '')} · ${esc(prog.version_folder || '')}</span>
                        </div>
                      </td>
                      <td data-label="Nivel"><span class="text-xs font-semibold">${r.access_mode === 'facilitator' ? 'Facilitador' : 'Participante'}</span></td>
                      <td data-label="Estado">${stBadge}</td>
                      <td data-label="Acción">
                        <button type="button" data-review-acc="${esc(r.id)}" class="px-3.5 py-1.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-bold text-xs cursor-pointer">
                          Gestionar Acceso
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </section>
  `;

  document.getElementById('btnOpenGrantAccess')?.addEventListener('click', () => {
    const sel = document.getElementById('grantProgSelect');
    sel.innerHTML = state.programs
      .map((p) => `<option value="${esc(p.id)}">${esc(p.client_name)} · ${esc(p.version_folder)} — ${esc(p.title)}</option>`)
      .join('');
    openModal(document.getElementById('grantAccessDialog'));
  });

  host.querySelectorAll('[data-review-acc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const req = state.accessRequests.find((r) => r.id === btn.dataset.reviewAcc);
      if (req) openReviewAccessModal(req);
    });
  });
}

// ============================================================================
// MÓDULO 3: SOLICITUDES DE CERTIFICADO (FIRMA DIGITAL) Y CAMBIOS
// ============================================================================
async function openSignCertificateModal(certReq) {
  state.selectedCertReq = certReq;
  document.getElementById('signRecipientName').value = certReq.recipient_name || '';
  document.getElementById('signRecipientDoc').value = certReq.recipient_document || '';
  document.getElementById('signHours').value = certReq.hours || 8;
  document.getElementById('signAdminNote').value = certReq.admin_note || '';

  const designSel = document.getElementById('signDesignSelect');
  designSel.innerHTML = CERTIFICATE_DESIGNS.map(
    (d) => `<option value="${esc(d.key)}">${esc(d.name)}</option>`
  ).join('');

  const layoutSel = document.getElementById('signLayoutSelect');
  layoutSel.innerHTML = CERTIFICATE_LAYOUTS.map(
    (l) => `<option value="${esc(l.key)}">${esc(l.name)}</option>`
  ).join('');

  const orderSel = document.getElementById('signOrderSelect');
  orderSel.innerHTML = CERTIFICATE_SECTION_ORDERS.map(
    (o) => `<option value="${esc(o.key)}">${esc(o.name)}</option>`
  ).join('');

  const prog = state.programs.find((p) => p.id === certReq.program_id || p.slug === certReq.program_slug);
  const progCfg = prog?.certificate_config || {};
  designSel.value = progCfg.design_key || certReq.design_key || 'editorial';
  layoutSel.value = progCfg.layout_mode || 'centered';
  orderSel.value = progCfg.section_order || 'standard';

  const defaultAllies = prog?.ally_ids?.length ? prog.ally_ids : state.allies.slice(0, 1).map((a) => a.id);
  const defaultSigners = prog?.signer_ids?.length ? prog.signer_ids : state.signers.slice(0, 1).map((s) => s.id);

  document.getElementById('signAlliesChecks').innerHTML = state.allies
    .map(
      (a) => `
      <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
        <input type="checkbox" name="sign_ally" value="${esc(a.id)}" ${
          defaultAllies.includes(a.id) || defaultAllies.includes(a.slug) ? 'checked' : ''
        } class="accent-obsidian" />
        <span>${esc(a.name)}</span>
      </label>
    `
    )
    .join('');

  document.getElementById('signSignersChecks').innerHTML = state.signers
    .map(
      (s) => `
      <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
        <input type="checkbox" name="sign_signer" value="${esc(s.id)}" ${
          defaultSigners.includes(s.id) || defaultSigners.includes(s.slug) ? 'checked' : ''
        } class="accent-obsidian" />
        <span>${esc(s.full_name)}</span>
      </label>
    `
    )
    .join('');

  const smtpConns = state.connections.filter((c) => c.category === 'smtp');
  const mailSel = document.getElementById('signMailConnSelect');
  mailSel.innerHTML = smtpConns.length
    ? smtpConns.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')
    : `<option value="">Sin conexión SMTP configurada</option>`;
  if (progCfg.mail_connection_id) mailSel.value = progCfg.mail_connection_id;

  openModal(document.getElementById('signCertDialog'));
  await refreshSignModalPreview();

  ['signRecipientName', 'signRecipientDoc', 'signHours', 'signDesignSelect', 'signLayoutSelect', 'signOrderSelect'].forEach((id) => {
    document.getElementById(id).oninput = refreshSignModalPreview;
  });
  document.querySelectorAll('[name="sign_ally"], [name="sign_signer"]').forEach((cb) => {
    cb.onchange = refreshSignModalPreview;
  });
}

function collectSignModalOverrides() {
  const allyIds = Array.from(document.querySelectorAll('[name="sign_ally"]:checked')).map((el) => el.value);
  const signerIds = Array.from(document.querySelectorAll('[name="sign_signer"]:checked')).map((el) => el.value);
  return {
    recipient_name: document.getElementById('signRecipientName').value.trim(),
    recipient_document: document.getElementById('signRecipientDoc').value.trim(),
    hours: Number(document.getElementById('signHours').value || 8),
    design_key: document.getElementById('signDesignSelect').value,
    layout_mode: document.getElementById('signLayoutSelect').value,
    section_order: document.getElementById('signOrderSelect').value,
    ally_ids: allyIds,
    signer_ids: signerIds
  };
}

async function refreshSignModalPreview() {
  if (!state.selectedCertReq) return;
  const payload = await buildCertificateRenderPayload(
    state.selectedCertReq,
    collectSignModalOverrides()
  );
  await renderMultiDesignCertificate(
    document.getElementById('adminSignPreviewCanvas'),
    payload
  );
}

function renderCertRequestsModule(host) {
  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm">
      <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 3 · Aprobación y Firma Digital</span>
      <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Solicitudes de Certificados (Ventana 7 Días) y Cambios</h1>
      <p class="text-xs text-obsidian/65 mt-0.5">Revisa los datos del participante, previsualiza el diseño con logos y firmas digitales, y habilita su descarga.</p>
    </section>

    <section class="bg-white rounded-3xl border border-obsidian/10 p-4 sm:p-6 shadow-sm space-y-4">
      <h2 class="font-display font-bold text-base text-obsidian">Bandeja de Certificados</h2>
      ${
        state.certRequests.length === 0
          ? `<div class="py-8 text-center text-sm text-obsidian/60">No hay solicitudes de certificado pendientes o emitidas aún.</div>`
          : `
        <div tabindex="0" role="region" aria-label="Solicitudes de certificados" class="fc-table-region">
          <table class="fc-table">
            <thead class="bg-alabaster">
              <tr>
                <th>Participante</th>
                <th>Programa</th>
                <th>Código / Estado</th>
                <th>Acción Master</th>
              </tr>
            </thead>
            <tbody>
              ${state.certRequests
                .filter((c) => matchesAdminSearch(c.recipient_name, c.recipient_document, c.program_title, c.certificate_code))
                .map((c) => {
                  const st =
                    c.status === 'approved_signed'
                      ? `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">Firmado ✓ (${esc(c.certificate_code)})</span>`
                      : c.status === 'pending'
                        ? '<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">Pendiente de Firma</span>'
                        : '<span class="px-2.5 py-1 rounded-full bg-red-100 text-red-900 text-xs font-bold">Devuelto</span>';
                  return `
                    <tr>
                      <td data-label="Participante">
                        <div>
                          <strong class="block">${esc(c.recipient_name)}</strong>
                          <span class="text-xs text-obsidian/60">ID: ${esc(c.recipient_document || '—')} · ${esc(c.recipient_profession || '')}</span>
                        </div>
                      </td>
                      <td data-label="Programa">
                        <div>
                          <span class="font-semibold block">${esc(c.program_title)}</span>
                          <span class="text-xs text-obsidian/55">${c.hours} horas · Diseño: ${esc(c.design_key)}</span>
                        </div>
                      </td>
                      <td data-label="Estado">${st}</td>
                      <td data-label="Acción">
                        <button type="button" data-open-sign="${esc(c.id)}" class="px-3.5 py-1.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-bold text-xs cursor-pointer">
                          ${c.status === 'approved_signed' ? 'Ver / Re-firmar' : 'Revisar y Firmar →'}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </section>

    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm space-y-3">
      <h2 class="font-display font-bold text-base text-obsidian">Solicitudes de Cambio o Prórroga</h2>
      ${
        state.changeRequests.length === 0
          ? `<p class="text-xs text-obsidian/60">Sin solicitudes de cambio pendientes.</p>`
          : state.changeRequests
              .map(
                (chg) => `
            <div class="p-4 rounded-2xl bg-alabaster/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <span class="font-bold text-vermilion uppercase">${esc(chg.request_type)}</span>
                <strong class="block text-sm text-obsidian">${esc(chg.subject)}</strong>
                <p class="text-obsidian/70">${esc(chg.details)}</p>
                <span class="text-obsidian/50">Solicitante: ${esc(chg.profiles?.full_name || chg.applicant_name || '')} (${esc(chg.profiles?.email || chg.applicant_email || '')})</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                ${
                  chg.status === 'pending'
                    ? `
                  <button type="button" data-resolve-chg="${esc(chg.id)}" data-chg-status="approved" class="px-3.5 py-2 rounded-full bg-emerald-700 text-white font-bold cursor-pointer">Aprobar Cambio</button>
                  <button type="button" data-resolve-chg="${esc(chg.id)}" data-chg-status="rejected" class="px-3.5 py-2 rounded-full bg-red-100 text-red-900 font-bold cursor-pointer">Rechazar</button>
                `
                    : `<span class="px-3 py-1 rounded-full bg-white font-bold">${esc(chg.status.toUpperCase())}</span>`
                }
              </div>
            </div>
          `
              )
              .join('')
      }
    </section>
  `;

  host.querySelectorAll('[data-open-sign]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const req = state.certRequests.find((c) => c.id === btn.dataset.openSign);
      if (req) openSignCertificateModal(req);
    });
  });

  host.querySelectorAll('[data-resolve-chg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const status = btn.dataset.chgStatus;
      await resolveChangeRequest({
        requestId: btn.dataset.resolveChg,
        status,
        adminNote: status === 'approved' ? 'Solicitud aprobada por Dirección FeliCoach.' : 'No aprobada.',
        actor: state.profile
      });
      showToast('Solicitud de cambio actualizada ✓', 'success');
      await loadAllAdminData();
      renderActiveModule();
    });
  });
}

// ============================================================================
// MÓDULO 4: ESTUDIO CONFIGURADOR DE CERTIFICADOS POR CURSO / TALLER
// 10 Diseños, 4 Disposiciones, 3 Órdenes, >=1 Aliado y >=1 Firmante obligatorios
// ============================================================================
async function renderCertStudioModule(host) {
  const program =
    state.programs.find((p) => p.id === state.activeStudioProgramId) ||
    state.programs[0];
  if (!program) {
    host.innerHTML = `<div class="shadcn-card p-8 text-center text-sm">Crea primero un curso o taller en el Módulo 1.</div>`;
    return;
  }

  const cfg = program.certificate_config || {};
  const activeDesign = cfg.design_key || 'editorial';
  const activeLayout = cfg.layout_mode || 'centered';
  const activeOrder = cfg.section_order || 'standard';
  const activeKicker = cfg.header_kicker || 'CERTIFICADO EJECUTIVO DE APROBACIÓN';
  const activeLegend =
    cfg.academic_legend ||
    'Por haber participado y cumplido satisfactoriamente con los estándares ejecutivos, prácticos y metodológicos del programa.';
  const activeReqFields =
    cfg.required_profile_fields || ['full_name', 'document_id', 'phone', 'city', 'profession'];
  const activeMailId = cfg.mail_connection_id || '';
  const selectedAllies = program.ally_ids?.length
    ? program.ally_ids
    : state.allies.slice(0, 1).map((a) => a.id);
  const selectedSigners = program.signer_ids?.length
    ? program.signer_ids
    : state.signers.slice(0, 1).map((s) => s.id);

  const smtpConns = state.connections.filter((c) => c.category === 'smtp');
  const allFieldKeys = ['full_name', 'document_id', 'phone', 'city', 'profession', 'company'];

  host.innerHTML = `
    <section class="shadcn-card p-5 sm:p-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 4 · Configuración por Curso / Taller</span>
          <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Estudio de Certificados (10 Diseños + Disposición + Orden + PDF)</h1>
          <p class="text-xs text-obsidian/65 mt-0.5">Cada curso o taller guarda su propia configuración de diseño, disposición, orden, requisitos mínimos (mín. 1 Aliado y 1 Firmante obligatorios) y salida PDF.</p>
        </div>
        <div class="min-w-[260px]">
          <label for="studioProgramSelector" class="block text-[10px] font-bold uppercase tracking-wider text-obsidian/60 mb-1">Curso o Taller a Configurar:</label>
          <select id="studioProgramSelector" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/20 bg-alabaster text-xs font-bold">
            ${state.programs
              .map(
                (p) =>
                  `<option value="${esc(p.id)}" ${p.id === program.id ? 'selected' : ''}>${p.kind === 'workshop' ? 'Taller' : 'Curso'}: ${esc(p.client_name)} (${esc(p.version_folder)}) — ${esc(p.title)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
    </section>

    <section class="shadcn-card p-5 sm:p-6 space-y-5">
      <div>
        <h2 class="font-display font-bold text-base text-obsidian">1. Elige entre 10 Diseños Ejecutivos</h2>
        <p class="text-xs text-obsidian/60">Haz clic en cualquier diseño para previsualizarlo al instante sobre «${esc(program.title)}».</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        ${CERTIFICATE_DESIGNS.map(
          (d) => `
          <button type="button" data-pick-design="${esc(d.key)}" class="text-left p-3 rounded-2xl border transition-all cursor-pointer ${
            activeDesign === d.key
              ? 'border-vermilion bg-champagne/25 shadow-sm ring-2 ring-vermilion/20'
              : 'border-obsidian/10 hover:border-obsidian/35 bg-white'
          }">
            <div class="flex items-center gap-2">
              <span class="w-4 h-4 rounded-full border border-black/15 shrink-0" style="background:${d.bg};box-shadow:inset 0 0 0 3px ${d.accent}"></span>
              <strong class="text-[11px] font-bold text-obsidian leading-tight">${esc(d.name)}</strong>
            </div>
            <p class="text-[10px] text-obsidian/60 mt-1 line-clamp-2">${esc(d.subtitle)}</p>
          </button>
        `
        ).join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-7 space-y-3">
          <div class="rounded-2xl overflow-hidden border border-obsidian/15 bg-obsidian/5 shadow-inner">
            <canvas id="studioLiveCanvas" class="w-full h-auto block"></canvas>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="text-obsidian/60">Vista previa A4 Horizontal (2000×1414 px) · PDF real descargable</span>
            <button id="btnStudioDownloadPdf" type="button" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">
              Descargar PDF de Prueba (.pdf)
            </button>
          </div>
        </div>

        <form id="studioProgramConfigForm" class="lg:col-span-5 space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Disposición del Certificado</label>
              <select name="layout_mode" id="studioLayoutSelect" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster/50">
                ${CERTIFICATE_LAYOUTS.map((l) => `<option value="${esc(l.key)}" ${activeLayout === l.key ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Orden de Bloques</label>
              <select name="section_order" id="studioOrderSelect" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster/50">
                ${CERTIFICATE_SECTION_ORDERS.map((o) => `<option value="${esc(o.key)}" ${activeOrder === o.key ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Encabezado Superior</label>
            <input name="header_kicker" type="text" required value="${esc(activeKicker)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
          </div>
          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Leyenda Académica</label>
            <textarea name="academic_legend" rows="2" required class="w-full px-3 py-2 rounded-xl border border-obsidian/15">${esc(activeLegend)}</textarea>
          </div>

          <div class="p-3 rounded-2xl bg-alabaster/80 space-y-2 border border-obsidian/10">
            <span class="block font-bold text-obsidian">Aliados con Logo (Mín. 1 obligatorio) *</span>
            <div class="flex flex-wrap gap-1.5">
              ${state.allies
                .map(
                  (a) => `
                <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
                  <input type="checkbox" name="studio_ally" value="${esc(a.id)}" ${
                    selectedAllies.includes(a.id) || selectedAllies.includes(a.slug) ? 'checked' : ''
                  } class="accent-obsidian" />
                  <span>${esc(a.name)}</span>
                </label>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="p-3 rounded-2xl bg-alabaster/80 space-y-2 border border-obsidian/10">
            <span class="block font-bold text-obsidian">Firmantes Digitales (Mín. 1 obligatorio) *</span>
            <div class="flex flex-wrap gap-1.5">
              ${state.signers
                .map(
                  (s) => `
                <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
                  <input type="checkbox" name="studio_signer" value="${esc(s.id)}" ${
                    selectedSigners.includes(s.id) || selectedSigners.includes(s.slug) ? 'checked' : ''
                  } class="accent-obsidian" />
                  <span>${esc(s.full_name)}</span>
                </label>
              `
                )
                .join('')}
            </div>
          </div>

          <div>
            <span class="block font-semibold text-obsidian/75 mb-1">Requisitos mínimos en perfil del participante:</span>
            <div class="flex flex-wrap gap-1.5 p-2 rounded-xl bg-alabaster">
              ${allFieldKeys
                .map(
                  (fk) => `
                <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-obsidian/10 cursor-pointer">
                  <input type="checkbox" name="req_field" value="${fk}" ${
                    activeReqFields.includes(fk) ? 'checked' : ''
                  } class="accent-obsidian" />
                  <span>${esc(PROFILE_FIELD_LABELS[fk])}</span>
                </label>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Días post-curso</label>
              <input name="cert_grace_days" type="number" min="1" max="60" value="${program.cert_grace_days ?? 7}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
            </div>
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Correo de Despacho (SMTP)</label>
              <select name="mail_connection_id" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-alabaster/40">
                <option value="">— Sin correo —</option>
                ${smtpConns
                  .map(
                    (c) => `<option value="${esc(c.id)}" ${activeMailId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <button type="submit" class="w-full py-3 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
            Guardar Configuración de Certificado del Programa →
          </button>
        </form>
      </div>
    </section>

    <!-- Convenios y Aliados con Logo + Personas que Firman (Firmas Digitales) -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <section class="shadcn-card p-5 sm:p-6 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-display font-bold text-base text-obsidian">2. Convenios y Aliados con Logo</h2>
            <p class="text-xs text-obsidian/60">Mínimo 1 requerido por curso/taller certificable.</p>
          </div>
          <button id="btnAddAlly" type="button" class="px-3.5 py-2 rounded-full bg-obsidian text-alabaster font-bold text-xs cursor-pointer">+ Aliado</button>
        </div>
        <div class="space-y-2.5">
          ${state.allies
            .map(
              (a) => `
            <div class="p-3 rounded-2xl bg-alabaster/70 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <img src="${esc(a.logo_url)}" alt="${esc(a.name)}" class="w-16 h-10 object-contain rounded-lg bg-white p-1 border border-obsidian/10" />
                <div>
                  <strong class="text-xs block">${esc(a.name)}</strong>
                  <span class="text-[11px] text-obsidian/55">${esc(a.subtitle || '')}</span>
                </div>
              </div>
              <div class="flex gap-1.5">
                <button type="button" data-edit-ally="${esc(a.id)}" class="px-2.5 py-1 rounded-full border border-obsidian/15 text-[11px] font-bold cursor-pointer">Editar</button>
                <button type="button" data-del-ally="${esc(a.id)}" class="px-2 py-1 rounded-full text-red-700 text-[11px] font-bold cursor-pointer">✕</button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>

      <section class="shadcn-card p-5 sm:p-6 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-display font-bold text-base text-obsidian">3. Firmantes y Firmas Digitales</h2>
            <p class="text-xs text-obsidian/60">Mínimo 1 firmante requerido por curso/taller.</p>
          </div>
          <button id="btnAddSigner" type="button" class="px-3.5 py-2 rounded-full bg-obsidian text-alabaster font-bold text-xs cursor-pointer">+ Firmante</button>
        </div>
        <div class="space-y-2.5">
          ${state.signers
            .map(
              (s) => `
            <div class="p-3 rounded-2xl bg-alabaster/70 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <img src="${esc(s.signature_url)}" alt="Firma ${esc(s.full_name)}" class="w-20 h-10 object-contain rounded-lg bg-white p-1 border border-obsidian/10" />
                <div>
                  <strong class="text-xs block">${esc(s.full_name)}</strong>
                  <span class="text-[11px] text-obsidian/60">${esc(s.role_title)}</span>
                </div>
              </div>
              <div class="flex gap-1.5">
                <button type="button" data-edit-signer="${esc(s.id)}" class="px-2.5 py-1 rounded-full border border-obsidian/15 text-[11px] font-bold cursor-pointer">Editar</button>
                <button type="button" data-del-signer="${esc(s.id)}" class="px-2 py-1 rounded-full text-red-700 text-[11px] font-bold cursor-pointer">✕</button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    </div>
  `;

  const drawStudioCanvas = async () => {
    const formEl = document.getElementById('studioProgramConfigForm');
    const allyIds = formEl
      ? Array.from(formEl.querySelectorAll('[name="studio_ally"]:checked')).map((c) => c.value)
      : selectedAllies;
    const signerIds = formEl
      ? Array.from(formEl.querySelectorAll('[name="studio_signer"]:checked')).map((c) => c.value)
      : selectedSigners;

    const resolvedAllies = state.allies.filter((a) => allyIds.includes(a.id) || allyIds.includes(a.slug));
    const resolvedSigners = state.signers.filter((s) => signerIds.includes(s.id) || signerIds.includes(s.slug));

    await renderMultiDesignCertificate(document.getElementById('studioLiveCanvas'), {
      certificate_code: 'FC-2026-STUDIO',
      design_key: program.certificate_config?.design_key || activeDesign,
      layout_mode: document.getElementById('studioLayoutSelect')?.value || activeLayout,
      section_order: document.getElementById('studioOrderSelect')?.value || activeOrder,
      header_kicker: formEl?.elements.header_kicker?.value || activeKicker,
      academic_legend: formEl?.elements.academic_legend?.value || activeLegend,
      recipient_name: 'Dra. Carolina Mendoza Ríos',
      recipient_document: '1020458921',
      recipient_profession: 'Directora Médica',
      recipient_company: program.client_name || 'Starmedica',
      recipient_city: 'Bogotá',
      program_title: program.title,
      hours: program.duration_hours || 8,
      signed_at: new Date().toISOString(),
      allies: resolvedAllies.length ? resolvedAllies : state.allies.slice(0, 1),
      signers: resolvedSigners.length ? resolvedSigners : state.signers.slice(0, 1)
    });
  };
  await drawStudioCanvas();

  document.getElementById('studioProgramSelector')?.addEventListener('change', (e) => {
    state.activeStudioProgramId = e.target.value;
    renderCertStudioModule(host);
  });

  document.getElementById('btnStudioDownloadPdf')?.addEventListener('click', () => {
    downloadCanvasAsPdf(document.getElementById('studioLiveCanvas'), `Muestra-${program.version_folder || 'FELICOACH'}`);
  });

  host.querySelectorAll('[data-pick-design]').forEach((btn) => {
    btn.addEventListener('click', () => {
      program.certificate_config = { ...(program.certificate_config || {}), design_key: btn.dataset.pickDesign };
      renderCertStudioModule(host);
    });
  });

  ['studioLayoutSelect', 'studioOrderSelect'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', drawStudioCanvas);
  });
  host.querySelectorAll('[name="studio_ally"], [name="studio_signer"]').forEach((cb) => {
    cb.addEventListener('change', drawStudioCanvas);
  });

  document.getElementById('studioProgramConfigForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const allyIds = Array.from(e.currentTarget.querySelectorAll('[name="studio_ally"]:checked')).map((el) => el.value);
    const signerIds = Array.from(e.currentTarget.querySelectorAll('[name="studio_signer"]:checked')).map((el) => el.value);
    const reqFields = Array.from(e.currentTarget.querySelectorAll('[name="req_field"]:checked')).map((el) => el.value);

    if (allyIds.length < 1 || signerIds.length < 1) {
      showToast('Obligatorio: selecciona al menos 1 Aliado convenio y 1 Firmante digital.', 'error');
      return;
    }

    try {
      await saveProgram(
        {
          ...program,
          has_certificate: true,
          cert_grace_days: Number(fd.get('cert_grace_days') || 7),
          ally_ids: allyIds,
          signer_ids: signerIds,
          certificate_config: {
            ...(program.certificate_config || {}),
            design_key: program.certificate_config?.design_key || activeDesign,
            layout_mode: String(fd.get('layout_mode')),
            section_order: String(fd.get('section_order')),
            header_kicker: String(fd.get('header_kicker')),
            academic_legend: String(fd.get('academic_legend')),
            required_profile_fields: reqFields,
            mail_connection_id: fd.get('mail_connection_id') || null
          }
        },
        state.profile
      );
      showToast(`Certificado configurado para «${program.title}» ✓`, 'success');
      await loadAllAdminData();
      renderCertStudioModule(host);
    } catch (err) {
      showToast(err.message || 'Error al guardar configuración.', 'error');
    }
  });

  document.getElementById('btnAddAlly')?.addEventListener('click', () => openAllyModal(null));
  host.querySelectorAll('[data-edit-ally]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const a = state.allies.find((x) => x.id === btn.dataset.editAlly);
      if (a) openAllyModal(a);
    });
  });
  host.querySelectorAll('[data-del-ally]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteAlly(btn.dataset.delAlly, state.profile);
      await loadAllAdminData();
      renderCertStudioModule(host);
    });
  });

  document.getElementById('btnAddSigner')?.addEventListener('click', () => openSignerModal(null));
  host.querySelectorAll('[data-edit-signer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = state.signers.find((x) => x.id === btn.dataset.editSigner);
      if (s) openSignerModal(s);
    });
  });
  host.querySelectorAll('[data-del-signer]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteSigner(btn.dataset.delSigner, state.profile);
      await loadAllAdminData();
      renderCertStudioModule(host);
    });
  });
}

function openAllyModal(ally = null) {
  const form = document.getElementById('allyForm');
  form.reset();
  form.elements.id.value = ally?.id || '';
  form.elements.name.value = ally?.name || '';
  form.elements.subtitle.value = ally?.subtitle || '';
  form.elements.logo_url.value = ally?.logo_url || '';
  openModal(document.getElementById('allyDialog'));
}

function openSignerModal(signer = null) {
  const form = document.getElementById('signerForm');
  form.reset();
  form.elements.id.value = signer?.id || '';
  form.elements.full_name.value = signer?.full_name || '';
  form.elements.role_title.value = signer?.role_title || '';
  form.elements.institution.value = signer?.institution || 'FeliCoach Executive Academy';
  form.elements.signature_url.value = signer?.signature_url || '';
  openModal(document.getElementById('signerDialog'));
  if (!state.sigPad) {
    state.sigPad = createSignaturePad(document.getElementById('signaturePadCanvas'));
  } else {
    state.sigPad.clear();
  }
}

// ============================================================================
// MÓDULO 5: CONEXIONES ADMIN (SMTP Mail, Servicios de IA, Webhooks, WhatsApp)
// ============================================================================
function renderConnectionDynamicFields(category, pub = {}) {
  const box = document.getElementById('connDynamicFields');
  if (category === 'smtp') {
    box.innerHTML = `
      <div class="grid grid-cols-2 gap-2">
        <div><label class="block font-semibold mb-1">Nombre Remitente</label><input name="senderName" type="text" value="${esc(pub.senderName || 'FeliCoach Academy')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
        <div><label class="block font-semibold mb-1">Email Remitente</label><input name="senderEmail" type="email" value="${esc(pub.senderEmail || 'certificados@felicoach.com')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div><label class="block font-semibold mb-1">Host SMTP</label><input name="smtpHost" type="text" value="${esc(pub.smtpHost || 'smtp.felicoach.com')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
        <div><label class="block font-semibold mb-1">Puerto SMTP</label><input name="smtpPort" type="text" value="${esc(pub.smtpPort || '587')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
      </div>
      <div><label class="block font-semibold mb-1">Webhook Relay SMTP (opcional)</label><input name="relayWebhookUrl" type="url" value="${esc(pub.relayWebhookUrl || '')}" placeholder="https://..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
    `;
  } else if (category === 'ai') {
    box.innerHTML = `
      <div><label class="block font-semibold mb-1">Modelo de IA</label><input name="model" type="text" value="${esc(pub.model || 'gemini-2.5-flash')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
      <div><label class="block font-semibold mb-1">Instrucción Base del Sistema</label><textarea name="systemPrompt" rows="2" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white">${esc(pub.systemPrompt || 'Asistente ejecutivo FeliCoach.')}</textarea></div>
    `;
  } else {
    box.innerHTML = `
      <div><label class="block font-semibold mb-1">URL de Endpoint / Webhook / Enlace</label><input name="webhookUrl" type="text" value="${esc(pub.webhookUrl || '')}" placeholder="https://..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" /></div>
    `;
  }
}

function openConnectionModal(conn = null, defaultCategory = 'smtp') {
  state.editingConn = conn;
  const form = document.getElementById('connectionForm');
  form.reset();
  const cat = conn?.category || defaultCategory;
  form.elements.id.value = conn?.id || '';
  form.elements.category.value = cat;
  form.elements.provider.value = conn?.provider || (cat === 'ai' ? 'gemini' : cat === 'smtp' ? 'smtp' : 'n8n');
  form.elements.name.value = conn?.name || '';
  form.elements.is_active.checked = conn ? conn.is_active !== false : true;
  renderConnectionDynamicFields(cat, conn?.public_config || {});

  document.getElementById('connCategory').onchange = (e) => {
    renderConnectionDynamicFields(e.target.value, {});
  };
  openModal(document.getElementById('connectionDialog'));
}

function renderConnectionsModule(host) {
  const catLabels = {
    smtp: 'Sub-módulo Correo / SMTP & Despacho de Certificados',
    ai: 'Sub-módulo Servicios de Inteligencia Artificial (IA)',
    webhook: 'Sub-módulo Automatizaciones & Webhooks Aprobados',
    whatsapp: 'Sub-módulo Mensajería Corporativa WhatsApp'
  };

  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 5 · Integraciones Master</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Conexiones Admin (Mail SMTP, IA y Servicios)</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Los perfiles de correo creados aquí quedan disponibles para seleccionarse en el Estudio y Aprobación de Certificados.</p>
      </div>
      <button id="btnNewConn" type="button" class="px-5 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors shrink-0 cursor-pointer">
        + Nueva Conexión
      </button>
    </section>

    ${['smtp', 'ai', 'webhook']
      .map((cat) => {
        const items = state.connections.filter((c) =>
          cat === 'webhook' ? c.category === 'webhook' || c.category === 'whatsapp' : c.category === cat
        );
        return `
          <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-base text-obsidian">${catLabels[cat]}</h2>
              <button type="button" data-add-conn-cat="${cat}" class="text-xs font-bold text-vermilion hover:underline cursor-pointer">+ Agregar</button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${items
                .map(
                  (c) => `
                <article class="p-4 rounded-2xl border border-obsidian/10 bg-alabaster/60 flex flex-col justify-between gap-3">
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        c.is_active ? 'bg-emerald-100 text-emerald-900' : 'bg-obsidian/10 text-obsidian/60'
                      }">${c.is_active ? 'Activa' : 'Inactiva'} · ${esc(c.provider)}</span>
                      ${c.last_tested_at ? `<span class="text-[11px] text-obsidian/50">Probada ✓</span>` : ''}
                    </div>
                    <h3 class="font-display font-bold text-sm text-obsidian mt-2">${esc(c.name)}</h3>
                    <p class="text-xs text-obsidian/65 mt-1">
                      ${
                        c.category === 'smtp'
                          ? `${esc(c.public_config?.senderEmail || '')} (${esc(c.public_config?.smtpHost || c.provider)})`
                          : c.category === 'ai'
                            ? `Modelo: ${esc(c.public_config?.model || 'default')}`
                            : esc(c.public_config?.webhookUrl || 'Sin endpoint asignado')
                      }
                    </p>
                  </div>
                  <div class="flex flex-wrap gap-2 pt-2 border-t border-obsidian/10 text-xs">
                    <button type="button" data-test-conn="${esc(c.id)}" class="px-3 py-1.5 rounded-full bg-obsidian text-alabaster font-bold cursor-pointer">Probar</button>
                    <button type="button" data-edit-conn="${esc(c.id)}" class="px-3 py-1.5 rounded-full border border-obsidian/15 font-bold cursor-pointer">Configurar</button>
                    <button type="button" data-del-conn="${esc(c.id)}" class="px-2.5 py-1.5 rounded-full text-red-700 font-bold cursor-pointer">Eliminar</button>
                  </div>
                </article>
              `
                )
                .join('')}
            </div>
          </section>
        `;
      })
      .join('')}
  `;

  document.getElementById('btnNewConn')?.addEventListener('click', () => openConnectionModal(null, 'smtp'));
  host.querySelectorAll('[data-add-conn-cat]').forEach((btn) => {
    btn.addEventListener('click', () => openConnectionModal(null, btn.dataset.addConnCat));
  });
  host.querySelectorAll('[data-edit-conn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = state.connections.find((x) => x.id === btn.dataset.editConn);
      if (c) openConnectionModal(c);
    });
  });
  host.querySelectorAll('[data-test-conn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const c = state.connections.find((x) => x.id === btn.dataset.testConn);
      if (!c) return;
      const res = await testAdminConnection(c, state.profile);
      showToast(res.message, res.ok ? 'success' : 'error');
      await loadAllAdminData();
      renderConnectionsModule(host);
    });
  });
  host.querySelectorAll('[data-del-conn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteAdminConnection(btn.dataset.delConn, state.profile);
      await loadAllAdminData();
      renderConnectionsModule(host);
    });
  });
}

// ============================================================================
// MÓDULOS 6 Y 7: DIRECTORIO DE USUARIOS / ROLES Y BITÁCORA DE AUDITORÍA
// ============================================================================
function renderUsersModule(host) {
  const allUsers = state.users.length ? state.users : state.profile ? [state.profile] : [];
  const list = allUsers.filter((u) =>
    matchesAdminSearch(u.full_name, u.email, u.city, u.profession, u.company, u.document_id)
  );
  const crmUser = state.selectedCrmUserId ? allUsers.find((u) => u.id === state.selectedCrmUserId) : null;

  const crmPanelHtml = crmUser
    ? (() => {
        const uAccess = state.accessRequests.filter((r) => r.user_id === crmUser.id || (r.invited_email && r.invited_email.toLowerCase() === String(crmUser.email).toLowerCase()));
        const uCerts = state.certRequests.filter((c) => c.user_id === crmUser.id);
        const uOrders = state.orders.filter((o) => o.user_id === crmUser.id);
        const uLogs = state.workshopLogs.filter((l) => l.user_id === crmUser.id);
        const uLeads = state.socialLeads.filter((l) => l.email?.toLowerCase() === String(crmUser.email).toLowerCase());
        const cleanWa = String(crmUser.phone || '').replace(/\D/g, '');
        return `
          <section class="shadcn-card p-5 border-2 border-vermilion/40 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-obsidian/10 pb-3">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Ficha CRM 360° del Participante / Cliente</span>
                <h2 class="font-display font-bold text-lg text-obsidian mt-0.5">${esc(crmUser.full_name || 'Sin nombre')}</h2>
                <p class="text-xs text-obsidian/65">${esc(crmUser.email)} · ${esc(crmUser.phone || 'Sin teléfono')} · ${esc(crmUser.city || 'Sin ciudad')} ${crmUser.company ? `· ${esc(crmUser.company)}` : ''}</p>
              </div>
              <div class="flex flex-wrap gap-2">
                ${cleanWa ? `<a href="https://wa.me/${cleanWa}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline rounded-full text-xs text-emerald-700 border-emerald-300">WhatsApp ↗</a>` : ''}
                <button type="button" id="btnCloseCrmUser" class="shadcn-btn shadcn-btn-outline rounded-full text-xs cursor-pointer">Cerrar Ficha</button>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div class="p-3 rounded-2xl bg-alabaster"><span class="text-obsidian/55 block">Cursos / Talleres</span><strong class="text-lg">${uAccess.length}</strong></div>
              <div class="p-3 rounded-2xl bg-alabaster"><span class="text-obsidian/55 block">Ejercicios Taller</span><strong class="text-lg">${uLogs.reduce((a, b) => a + Number(b.exercises_completed_count || 0), 0)}</strong></div>
              <div class="p-3 rounded-2xl bg-alabaster"><span class="text-obsidian/55 block">Órdenes / Pagos</span><strong class="text-lg">${uOrders.length}</strong></div>
              <div class="p-3 rounded-2xl bg-alabaster"><span class="text-obsidian/55 block">Certificados</span><strong class="text-lg">${uCerts.length}</strong></div>
            </div>
            <div class="grid md:grid-cols-2 gap-4 text-xs">
              <div class="space-y-1.5">
                <strong class="block text-obsidian">Programas Inscritos</strong>
                ${
                  uAccess.length === 0
                    ? '<p class="text-obsidian/55">Sin programas aún.</p>'
                    : uAccess
                        .map((r) => {
                          const p = r.programs || state.programs.find((x) => x.id === r.program_id) || {};
                          return `<div class="p-2.5 rounded-xl bg-alabaster flex justify-between gap-2"><span>${esc(p.title || r.program_slug)}</span><strong class="text-vermilion">${esc(r.status)}</strong></div>`;
                        })
                        .join('')
                }
              </div>
              <div class="space-y-1.5">
                <strong class="block text-obsidian">Leads &amp; Certificados</strong>
                ${uCerts.map((c) => `<div class="p-2.5 rounded-xl bg-emerald-50 flex justify-between"><span>🎓 ${esc(c.program_title)}</span><strong>${esc(c.certificate_code || c.status)}</strong></div>`).join('')}
                ${uLeads.map((l) => `<div class="p-2.5 rounded-xl bg-sky-50 flex justify-between"><span>📩 Lead: ${esc(l.interest)}</span><strong>${esc(l.status)}</strong></div>`).join('')}
                ${uCerts.length === 0 && uLeads.length === 0 ? '<p class="text-obsidian/55">Sin certificados ni leads previos.</p>' : ''}
              </div>
            </div>
          </section>
        `;
      })()
    : '';

  host.innerHTML = `
    <section class="shadcn-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo CRM · Gobernanza 360°</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Directorio CRM de Usuarios y Roles (${list.length})</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Consulta el historial completo de cada participante (talleres, ejercicios, pagos, certificados) y asigna permisos Master.</p>
      </div>
    </section>

    ${crmPanelHtml}

    <section class="shadcn-card p-4 sm:p-6">
      <div tabindex="0" role="region" aria-label="Directorio de usuarios" class="fc-table-region">
        <table class="fc-table">
          <thead class="bg-alabaster">
            <tr>
              <th>Nombre y Correo</th>
              <th>Contacto</th>
              <th>Actividad CRM</th>
              <th>Rol</th>
              <th>Ficha 360°</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((u) => {
                const enrolledCount = state.accessRequests.filter((r) => r.user_id === u.id && r.status === 'approved').length;
                const certCount = state.certRequests.filter((c) => c.user_id === u.id && c.status === 'approved_signed').length;
                return `
                  <tr>
                    <td data-label="Usuario">
                      <div>
                        <strong class="block">${esc(u.full_name || 'Sin nombre')}</strong>
                        <span class="text-xs text-obsidian/60">${esc(u.email)} ${u.document_id ? `· ID: ${esc(u.document_id)}` : ''}</span>
                      </div>
                    </td>
                    <td data-label="Contacto"><span class="text-xs">${esc(u.phone || '—')} · ${esc(u.city || '—')}</span></td>
                    <td data-label="Actividad CRM"><span class="text-xs font-semibold">${enrolledCount} prog · ${certCount} cert</span></td>
                    <td data-label="Rol">
                      <select data-role-user="${esc(u.id)}" class="px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-alabaster text-xs font-bold">
                        <option value="student" ${u.role !== 'admin' ? 'selected' : ''}>Participante</option>
                        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin Master</option>
                      </select>
                    </td>
                    <td data-label="Ficha">
                      <button type="button" data-open-crm-user="${esc(u.id)}" class="px-3 py-1.5 rounded-full bg-obsidian hover:bg-vermilion text-white text-xs font-bold cursor-pointer">Ver 360° →</button>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  host.querySelector('#btnCloseCrmUser')?.addEventListener('click', () => {
    state.selectedCrmUserId = null;
    renderUsersModule(host);
  });

  host.querySelectorAll('[data-open-crm-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedCrmUserId = btn.dataset.openCrmUser;
      renderUsersModule(host);
    });
  });

  host.querySelectorAll('[data-role-user]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await adminUpdateUserProfile(sel.dataset.roleUser, { role: sel.value }, state.profile);
      showToast('Rol de usuario actualizado ✓', 'success');
      await loadAllAdminData();
    });
  });
}

function renderAuditModule(host) {
  const filtered = state.auditLogs.filter((log) =>
    matchesAdminSearch(log.summary, log.actor_email, log.action, log.entity_type, log.entity_id)
  );
  host.innerHTML = `
    <section class="shadcn-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 7 · Trazabilidad</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Bitácora de Auditoría y Verificador (${filtered.length})</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Registro cronológico de aprobaciones, firmas digitales y cambios administrativos.</p>
      </div>
      <a href="/verificar.html" target="_blank" rel="noopener" class="px-4 py-2.5 rounded-full bg-obsidian text-alabaster font-display font-bold text-xs shrink-0">
        Abrir Verificador Público →
      </a>
    </section>

    <section class="shadcn-card p-5 sm:p-6 space-y-2.5">
      ${
        filtered.length === 0
          ? `<p class="text-xs text-obsidian/60 py-6 text-center">No hay eventos registrados que coincidan con tu búsqueda.</p>`
          : filtered
              .map(
                (log) => `
            <div class="p-3.5 rounded-2xl bg-alabaster/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong class="text-obsidian">${esc(log.summary)}</strong>
                <span class="block text-obsidian/55">${esc(log.actor_email)} · Acción: ${esc(log.action)}</span>
              </div>
              <span class="text-obsidian/50 font-mono text-[11px]">${new Date(log.created_at).toLocaleString('es-CO')}</span>
            </div>
          `
              )
              .join('')
      }
    </section>
  `;
}

// ============================================================================
// MÓDULO GENERADOS: DESPLIEGUE PROGRAMADO POR HORA, CUESTIONARIOS Y JSON RÁPIDO
// ============================================================================
function toDateTimeLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function renderGeneratedModule(host) {
  const prog =
    state.programs.find((p) => p.id === state.activeGenProgramId) ||
    state.programs[0];
  if (!prog) {
    host.innerHTML = `<div class="shadcn-card p-8 text-center text-sm">No hay programas aún.</div>`;
    return;
  }

  const sessions = Array.isArray(prog.syllabus) ? prog.syllabus : [];
  const prodStats = getAcademyProductionStats(sessions);
  const hasMonths = sessions.some((s) => Number(s.month_number || 0) > 0);
  const monthFilter = Number(state.activeGenMonthFilter || 0);
  const visibleSessions = sessions
    .map((s, idx) => ({ s, origIdx: idx }))
    .filter(({ s }) => !hasMonths || monthFilter === 0 || Number(s.month_number) === monthFilter);
  const jsonTemplate = JSON.stringify(
    {
      slug: prog.slug,
      kind: prog.kind,
      client_name: prog.client_name,
      version_folder: prog.version_folder,
      title: prog.title,
      description: prog.description,
      enrollment_start: prog.enrollment_start || prog.start_date,
      enrollment_end: prog.enrollment_end || prog.end_date,
      start_date: prog.start_date,
      end_date: prog.end_date,
      content_visible_until: prog.content_visible_until || null,
      pricing_config: prog.pricing_config || { billing_type: 'free', price_amount: 0, currency: 'USD' },
      syllabus: sessions
    },
    null,
    2
  );

  host.innerHTML = `
    <section class="shadcn-card p-5 sm:p-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo Generados · Arquitectura Modular</span>
          <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Generador de Cursos/Talleres, Despliegue por Hora, Quizzes y JSON</h1>
          <p class="text-xs text-obsidian/65 mt-0.5">Programa exactamente a qué fecha y hora se despliega cada sesión, exige cuestionarios para avanzar, o crea/actualiza todo desde JSON.</p>
        </div>
        <select id="genProgramSelect" class="px-3.5 py-2.5 rounded-xl border border-obsidian/20 bg-alabaster text-xs font-bold min-w-[240px]">
          ${state.programs
            .map((p) => `<option value="${esc(p.id)}" ${p.id === prog.id ? 'selected' : ''}>${p.kind === 'workshop' ? 'Taller' : 'Curso'}: ${esc(p.client_name)} · ${esc(p.version_folder)}</option>`)
            .join('')}
        </select>
      </div>
      ${
        prodStats.totalLessons > 0
          ? `<div class="mt-4 pt-4 border-t border-obsidian/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-full bg-obsidian text-white font-bold">Content Hub</span>
                <span class="font-semibold text-obsidian">${prodStats.loadedVideos} / ${prodStats.totalLessons} videos cargados (${prodStats.percent}%) · ${prodStats.publishedWeeks}/${prodStats.totalWeeks} unidades completas</span>
              </div>
              <div class="w-full sm:w-56 h-2.5 rounded-full bg-obsidian/10 overflow-hidden">
                <div class="h-full bg-vermilion rounded-full transition-all" style="width:${prodStats.percent}%"></div>
              </div>
            </div>`
          : ''
      }
      ${
        prog.slug === 'ai-nextgen-2026'
          ? `<details class="mt-4 pt-4 border-t border-obsidian/10 text-xs">
              <summary class="cursor-pointer font-bold text-obsidian flex items-center justify-between">
                <span>📘 Ficha Ecosistema FeliCoach AI Academy · ${AI_NEXTGEN_METRICS.duration_months} Meses · ${AI_NEXTGEN_METRICS.total_hours}h · 12 Pilares · 12 Especializaciones (Borrador Privado Admin)</span>
                <span class="text-vermilion">Ver Estructura</span>
              </summary>
              <div class="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-alabaster border border-obsidian/10">
                <div>
                  <strong class="block text-[11px] uppercase tracking-wider text-vermilion mb-1">Niveles y Especializaciones</strong>
                  <p class="text-obsidian/80 mb-2">${AI_ACADEMY_ECOSYSTEM.levels.map((l) => `<strong>${esc(l.name)}</strong> (${esc(l.verb)})`).join(' · ')}</p>
                  <div class="flex flex-wrap gap-1">
                    ${AI_ACADEMY_ECOSYSTEM.specializations.map((sp) => `<span class="px-2 py-0.5 rounded-full bg-white border border-obsidian/15 text-[10px] font-semibold">${esc(sp.name)}</span>`).join('')}
                  </div>
                </div>
                <div>
                  <strong class="block text-[11px] uppercase tracking-wider text-vermilion mb-1">12 Pilares de Formación</strong>
                  <div class="grid grid-cols-2 gap-1 text-[11px]">
                    ${AI_NEXTGEN_PILLARS.map((p) => `<span class="truncate" title="${esc(p.competencies)}"><strong>${esc(p.number)}.</strong> ${esc(p.name)}</span>`).join('')}
                  </div>
                </div>
              </div>
            </details>`
          : ''
      }
    </section>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Editor Visual de Ventanas de Inscripción + Sesiones + Cuestionarios -->
      <section class="lg:col-span-7 shadcn-card p-5 sm:p-6 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-display font-bold text-base text-obsidian">1. Calendario de Inscripción y Despliegue por Sesión</h2>
          <button id="btnAddSessionRow" type="button" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">+ Agregar Sesión</button>
        </div>

        <form id="genScheduleForm" class="space-y-4 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-alabaster/80 border border-obsidian/10">
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Apertura Inscripciones</label>
              <input name="enrollment_start" type="datetime-local" value="${toDateTimeLocal(prog.enrollment_start || prog.start_date)}" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-white" />
            </div>
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Cierre Inscripciones</label>
              <input name="enrollment_end" type="datetime-local" value="${toDateTimeLocal(prog.enrollment_end || prog.end_date)}" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-white" />
            </div>
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Contenido Visible Hasta (vacío = permanente)</label>
              <input name="content_visible_until" type="datetime-local" value="${toDateTimeLocal(prog.content_visible_until)}" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-white" />
            </div>
          </div>

          ${
            hasMonths
              ? `<div class="flex flex-wrap gap-1.5">
                  <button type="button" data-gen-month="0" class="px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${monthFilter === 0 ? 'bg-obsidian text-white' : 'bg-alabaster border border-obsidian/15 text-obsidian'}">Todos (${sessions.length})</button>
                  ${[1, 2, 3, 4, 5, 6]
                    .map(
                      (m) =>
                        `<button type="button" data-gen-month="${m}" class="px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${monthFilter === m ? 'bg-obsidian text-white' : 'bg-alabaster border border-obsidian/15 text-obsidian'}">Mes ${m}</button>`
                    )
                    .join('')}
                </div>`
              : ''
          }

          <div id="genSessionsList" class="space-y-3">
            ${visibleSessions
              .map(
                ({ s, origIdx: idx }) => `
              <div class="p-4 rounded-2xl border border-obsidian/15 bg-white space-y-2.5" data-sess-idx="${idx}">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-obsidian text-white font-bold text-[10px]">${s.month_label ? `${esc(s.month_label)} · ` : ''}Sesión ${idx + 1}</span>
                  <button type="button" data-del-sess="${idx}" class="text-red-700 font-bold text-[11px] cursor-pointer">Quitar</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div class="sm:col-span-2">
                    <label class="block font-semibold mb-0.5">Título de la sesión</label>
                    <input type="text" data-sf="title" value="${esc(s.title)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15" />
                  </div>
                  <div>
                    <label class="block font-semibold mb-0.5">Duración</label>
                    <input type="text" data-sf="duration" value="${esc(s.duration || '2h')}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15" />
                  </div>
                </div>
                <div>
                  <label class="block font-semibold mb-0.5">Resumen / Contenido</label>
                  <input type="text" data-sf="summary" value="${esc(s.summary || '')}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15" />
                </div>
                ${
                  s.project !== undefined
                    ? `<div>
                        <label class="block font-semibold mb-0.5">Proyecto Práctico Verificable</label>
                        <input type="text" data-sf="project" value="${esc(s.project || '')}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-champagne/10" />
                      </div>`
                    : ''
                }
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label class="block font-semibold mb-0.5">Fecha y Hora de Despliegue</label>
                    <input type="datetime-local" data-sf="release_at" value="${toDateTimeLocal(s.release_at)}" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15" />
                  </div>
                  <div>
                    <label class="block font-semibold mb-0.5">Visible Hasta (opcional)</label>
                    <input type="datetime-local" data-sf="visible_until" value="${toDateTimeLocal(s.visible_until)}" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15" />
                  </div>
                </div>
                <div class="flex flex-wrap gap-4 pt-1">
                  <label class="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" data-sf="release_during_enrollment" ${s.release_during_enrollment ? 'checked' : ''} class="accent-obsidian" />
                    <span>Desplegar durante inscripción</span>
                  </label>
                  <label class="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" data-sf="require_previous_quiz" ${s.require_previous_quiz ? 'checked' : ''} class="accent-obsidian" />
                    <span>Exige aprobar quiz previo para abrir</span>
                  </label>
                  <span class="text-vermilion font-bold">${s.quiz?.questions?.length ? `✓ Quiz (${s.quiz.questions.length} preg.)` : 'Sin quiz (editar vía JSON)'}</span>
                </div>
                ${
                  Array.isArray(s.lessons) && s.lessons.length > 0
                    ? `<details class="mt-2 rounded-xl border border-obsidian/10 bg-alabaster/70 p-3">
                        <summary class="cursor-pointer font-bold text-obsidian text-[11px] flex items-center justify-between">
                          <span>🎬 Microlecciones & Videos (${s.lessons.filter((l) => Boolean(String(l.video_url || '').trim())).length}/${s.lessons.length} cargados)</span>
                          <span class="text-obsidian/55 font-normal">Expandir para pegar URLs</span>
                        </summary>
                        <div class="mt-3 space-y-2">
                          ${s.lessons
                            .map(
                              (lesson, lIdx) => `
                            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-obsidian/10">
                              <span class="sm:col-span-5 font-semibold text-[11px] text-obsidian truncate" title="${esc(lesson.title)}">${esc(lesson.title)}</span>
                              <input type="url" data-lesson-url="${lIdx}" value="${esc(lesson.video_url || '')}" placeholder="https://youtube.com/... o Vimeo / MP4" class="sm:col-span-7 w-full px-2.5 py-1.5 rounded-lg border border-obsidian/15 text-[11px]" />
                            </div>
                          `
                            )
                            .join('')}
                        </div>
                      </details>`
                    : ''
                }
              </div>
            `
              )
              .join('')}
          </div>

          <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs">
            Guardar Despliegue de Sesiones y Horarios →
          </button>
        </form>
      </section>

      <!-- Configurador Rápido desde JSON -->
      <section class="lg:col-span-5 shadcn-card p-5 sm:p-6 space-y-3">
        <div>
          <h2 class="font-display font-bold text-base text-obsidian">2. Generador Rápido por JSON</h2>
          <p class="text-xs text-obsidian/60">Pega o edita un JSON completo (incluye sesiones, horarios, cuestionarios y precio) para crear o actualizar en segundos.</p>
        </div>
        <textarea id="genJsonEditor" rows="20" class="w-full p-3.5 rounded-2xl border border-obsidian/15 bg-obsidian text-emerald-300 font-mono text-[11px] leading-relaxed focus:outline-none">${esc(jsonTemplate)}</textarea>
        <div class="flex flex-wrap gap-2">
          <button id="btnImportProgramJson" type="button" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full flex-1 text-xs">
            Generar / Actualizar desde JSON →
          </button>
          <a href="/classroom.html?slug=${encodeURIComponent(prog.slug)}" target="_blank" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">
            Probar Aula
          </a>
        </div>
      </section>
    </div>
  `;

  document.getElementById('genProgramSelect')?.addEventListener('change', (e) => {
    state.activeGenProgramId = e.target.value;
    state.activeGenMonthFilter = 0;
    renderGeneratedModule(host);
  });

  host.querySelectorAll('[data-gen-month]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeGenMonthFilter = Number(btn.dataset.genMonth || 0);
      renderGeneratedModule(host);
    });
  });

  document.getElementById('btnAddSessionRow')?.addEventListener('click', () => {
    const nextIdx = sessions.length + 1;
    prog.syllabus = [
      ...sessions,
      {
        id: `s${Date.now()}`,
        title: `Sesión ${nextIdx} · Nuevo Bloque`,
        duration: '2h',
        release_at: new Date().toISOString(),
        release_during_enrollment: false,
        visible_until: null,
        require_previous_quiz: false,
        summary: 'Descripción de la nueva sesión.'
      }
    ];
    renderGeneratedModule(host);
  });

  host.querySelectorAll('[data-del-sess]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.delSess);
      prog.syllabus = sessions.filter((_s, i) => i !== idx);
      renderGeneratedModule(host);
    });
  });

  document.getElementById('genScheduleForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const editedMap = new Map();
    document.querySelectorAll('#genSessionsList [data-sess-idx]').forEach((row) => {
      const idx = Number(row.dataset.sessIdx);
      const orig = sessions[idx] || { id: `s${idx + 1}` };
      const rel = row.querySelector('[data-sf="release_at"]').value;
      const vis = row.querySelector('[data-sf="visible_until"]').value;
      const projInp = row.querySelector('[data-sf="project"]');
      const lessonUrlInputs = Array.from(row.querySelectorAll('[data-lesson-url]'));
      const updatedLessons = Array.isArray(orig.lessons)
        ? orig.lessons.map((lesson, lIdx) => {
            const inp = lessonUrlInputs.find((el) => Number(el.dataset.lessonUrl) === lIdx);
            const urlVal = inp ? inp.value.trim() : lesson.video_url || '';
            return {
              ...lesson,
              video_url: urlVal,
              status: urlVal ? 'published' : 'pending_video'
            };
          })
        : orig.lessons;
      editedMap.set(idx, {
        ...orig,
        lessons: updatedLessons,
        title: row.querySelector('[data-sf="title"]').value.trim(),
        duration: row.querySelector('[data-sf="duration"]').value.trim(),
        summary: row.querySelector('[data-sf="summary"]').value.trim(),
        project: projInp ? projInp.value.trim() : orig.project,
        release_at: rel ? new Date(rel).toISOString() : null,
        visible_until: vis ? new Date(vis).toISOString() : null,
        release_during_enrollment: row.querySelector('[data-sf="release_during_enrollment"]').checked,
        require_previous_quiz: row.querySelector('[data-sf="require_previous_quiz"]').checked
      });
    });
    const updatedSessions = sessions.map((orig, idx) => editedMap.get(idx) || orig);

    const enrStart = fd.get('enrollment_start');
    const enrEnd = fd.get('enrollment_end');
    const visUntil = fd.get('content_visible_until');

    await saveProgram(
      {
        ...prog,
        enrollment_start: enrStart ? new Date(String(enrStart)).toISOString() : prog.enrollment_start,
        enrollment_end: enrEnd ? new Date(String(enrEnd)).toISOString() : prog.enrollment_end,
        content_visible_until: visUntil ? new Date(String(visUntil)).toISOString() : null,
        syllabus: updatedSessions
      },
      state.profile
    );
    showToast('Despliegue por hora y sesiones guardados ✓', 'success');
    await loadAllAdminData();
    renderGeneratedModule(host);
  });

  document.getElementById('btnImportProgramJson')?.addEventListener('click', async () => {
    try {
      const txt = document.getElementById('genJsonEditor').value;
      const saved = await generateProgramFromJson(txt, state.profile);
      state.activeGenProgramId = saved.id;
      showToast(`Programa «${saved.title}» generado/actualizado desde JSON ✓`, 'success');
      await loadAllAdminData();
      renderGeneratedModule(host);
    } catch (err) {
      showToast(err.message || 'JSON inválido. Revisa la sintaxis.', 'error');
    }
  });
}

// ============================================================================
// MÓDULO PAGOS Y SUSCRIPCIONES (Configurable por cada Curso/Taller + Free)
// ============================================================================
function renderBillingModule(host) {
  const paidOrders = state.orders.filter((o) => o.status === 'paid' || o.status === 'active_subscription');
  const pendingOrders = state.orders.filter((o) => o.status === 'pending');
  const totalPaidUsd = paidOrders.filter((o) => (o.currency || 'USD') === 'USD').reduce((a, o) => a + Number(o.amount || 0), 0);
  const filteredProgs = state.programs.filter((p) => matchesAdminSearch(p.title, p.client_name, p.slug));
  const filteredOrders = state.orders.filter((o) => {
    if (state.billingStatusFilter === 'paid' && !(o.status === 'paid' || o.status === 'active_subscription')) return false;
    if (state.billingStatusFilter === 'pending' && o.status !== 'pending') return false;
    return matchesAdminSearch(o.program_slug, o.profiles?.full_name, o.profiles?.email, o.reference_code);
  });

  host.innerHTML = `
    <section class="shadcn-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo Monetización · Pagos y Suscripciones</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Pagos, Tarifas por Curso / Taller y Órdenes</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Control de tarifas de Cursos Virtuales (1-a-1 / suscripción) y Talleres completos, más órdenes de plataforma.</p>
      </div>
      <div class="flex flex-wrap gap-2 text-xs shrink-0">
        <div class="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200"><span class="text-emerald-800 block text-[10px] font-bold">COBRADO USD</span><strong>$${totalPaidUsd.toLocaleString('en-US')}</strong></div>
        <div class="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200"><span class="text-amber-800 block text-[10px] font-bold">PENDIENTES</span><strong>${pendingOrders.length} orden(es)</strong></div>
      </div>
    </section>

    <section class="grid grid-cols-1 md:grid-cols-3 gap-4">
      ${filteredProgs
        .map((p) => {
          const pr = p.pricing_config || { billing_type: 'free', price_amount: 0, currency: 'USD', billing_interval: 'once' };
          return `
            <form data-billing-prog="${esc(p.id)}" class="shadcn-card p-5 space-y-3 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-champagne/30 font-bold text-[10px] uppercase">${esc(p.client_name)}</span>
                <span class="font-mono font-bold text-vermilion">${pr.billing_type === 'free' ? 'FREE' : `${pr.currency || 'USD'} $${pr.price_amount || 0}`}</span>
              </div>
              <h2 class="font-display font-bold text-sm text-obsidian line-clamp-2">${esc(p.title)}</h2>
              <div>
                <label class="block font-semibold text-obsidian/70 mb-1">Modalidad de Cobro</label>
                <select name="billing_type" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster/50">
                  <option value="free" ${pr.billing_type === 'free' ? 'selected' : ''}>Gratis (Free)</option>
                  <option value="one_time" ${pr.billing_type === 'one_time' ? 'selected' : ''}>Pago Único</option>
                  <option value="subscription" ${pr.billing_type === 'subscription' ? 'selected' : ''}>Suscripción Recurrente</option>
                  <option value="corporate_code" ${pr.billing_type === 'corporate_code' ? 'selected' : ''}>Convenio / Código Corporativo</option>
                </select>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block font-semibold text-obsidian/70 mb-1">Valor</label>
                  <input name="price_amount" type="number" min="0" step="0.01" value="${Number(pr.price_amount || 0)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
                </div>
                <div>
                  <label class="block font-semibold text-obsidian/70 mb-1">Moneda</label>
                  <select name="currency" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-alabaster/50">
                    <option value="USD" ${pr.currency === 'USD' ? 'selected' : ''}>USD</option>
                    <option value="COP" ${pr.currency === 'COP' ? 'selected' : ''}>COP</option>
                    <option value="MXN" ${pr.currency === 'MXN' ? 'selected' : ''}>MXN</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="block font-semibold text-obsidian/70 mb-1">Link de Pago / Stripe Checkout (opcional)</label>
                <input name="checkout_url" type="url" value="${esc(pr.checkout_url || '')}" placeholder="https://buy.stripe.com/..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
              </div>
              <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs">
                Guardar Tarifa →
              </button>
            </form>
          `;
        })
        .join('')}
    </section>

    <section class="shadcn-card p-5 sm:p-6 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-display font-bold text-base text-obsidian">Órdenes de Pago y Suscripciones (${filteredOrders.length})</h2>
        <div class="flex gap-1.5 text-xs">
          ${[
            { id: 'all', label: 'Todas' },
            { id: 'paid', label: 'Pagadas' },
            { id: 'pending', label: 'Pendientes' }
          ]
            .map((f) => `<button type="button" data-bill-filter="${f.id}" class="px-3 py-1 rounded-full font-bold cursor-pointer ${state.billingStatusFilter === f.id ? 'bg-obsidian text-white' : 'bg-alabaster border border-obsidian/15'}">${f.label}</button>`)
            .join('')}
        </div>
      </div>
      ${
        filteredOrders.length === 0
          ? `<p class="text-xs text-obsidian/60 py-4 text-center">Sin órdenes que coincidan con el filtro.</p>`
          : `
        <div tabindex="0" role="region" aria-label="Órdenes y suscripciones" class="fc-table-region">
          <table class="fc-table">
            <thead>
              <tr>
                <th>Participante</th>
                <th>Programa</th>
                <th>Modalidad / Monto</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              ${filteredOrders
                .map(
                  (o) => `
                <tr>
                  <td data-label="Participante">
                    <strong>${esc(o.profiles?.full_name || 'Participante')}</strong>
                    <span class="block text-xs text-obsidian/60">${esc(o.profiles?.email || '')}</span>
                  </td>
                  <td data-label="Programa"><span class="font-semibold">${esc(o.program_slug)}</span></td>
                  <td data-label="Monto">${esc(o.billing_type)} · ${esc(o.currency)} $${o.amount}</td>
                  <td data-label="Estado">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold ${
                      o.status === 'paid' || o.status === 'active_subscription'
                        ? 'bg-emerald-100 text-emerald-900'
                        : o.status === 'pending'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-900'
                    }">${esc(o.status)}</span>
                  </td>
                  <td data-label="Acción">
                    <div class="flex gap-1.5">
                      <button type="button" data-ord-id="${esc(o.id)}" data-ord-status="paid" class="px-3 py-1 rounded-full bg-emerald-700 text-white text-xs font-bold cursor-pointer">Aprobar Pago</button>
                      <button type="button" data-ord-id="${esc(o.id)}" data-ord-status="cancelled" class="px-2.5 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold cursor-pointer">Cancelar</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </section>
  `;

  host.querySelectorAll('[data-billing-prog]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const prog = state.programs.find((p) => p.id === form.dataset.billingProg);
      if (!prog) return;
      const fd = new FormData(form);
      await saveProgram(
        {
          ...prog,
          pricing_config: {
            billing_type: String(fd.get('billing_type')),
            price_amount: Number(fd.get('price_amount') || 0),
            currency: String(fd.get('currency') || 'USD'),
            checkout_url: String(fd.get('checkout_url') || '')
          }
        },
        state.profile
      );
      showToast(`Tarifa actualizada para «${prog.title}» ✓`, 'success');
      await loadAllAdminData();
      renderBillingModule(host);
    });
  });

  host.querySelectorAll('[data-bill-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.billingStatusFilter = btn.dataset.billFilter;
      renderBillingModule(host);
    });
  });

  host.querySelectorAll('[data-ord-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await updateOrderStatus(btn.dataset.ordId, btn.dataset.ordStatus, state.profile);
      showToast('Estado de orden actualizado ✓', 'success');
      await loadAllAdminData();
      renderBillingModule(host);
    });
  });
}

function renderStoreModule(host) {
  const settings = state.storeSettings || {};
  const products = (Array.isArray(state.storeProducts) ? state.storeProducts : []).filter((p) =>
    matchesAdminSearch(p.title, p.subtitle, p.category, p.slug)
  );
  const orders = (Array.isArray(state.storeOrders) ? state.storeOrders : []).filter((o) =>
    matchesAdminSearch(o.order_code, o.customer_name, o.customer_email, o.status)
  );
  const editing = state.editingStoreProduct || null;

  host.innerHTML = `
    <section class="shadcn-card p-5 sm:p-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo Tienda / Store · Control Exclusivo Admin</span>
          <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">FeliCoach Store (Libros, Productos y Pedidos)</h1>
          <p class="text-xs text-obsidian/65 mt-0.5">Configura todo el catálogo público, precios, stock, variantes, pasarela y pedidos desde este único panel.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a href="/tienda.html" target="_blank" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">Ver Tienda Pública ↗</a>
          <button id="btnNewStoreProduct" type="button" class="shadcn-btn shadcn-btn-primary rounded-full text-xs">+ Nuevo Producto</button>
        </div>
      </div>
    </section>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Configuración General de Tienda + Editor de Producto -->
      <div class="lg:col-span-5 space-y-6">
        <section class="shadcn-card p-5 space-y-3">
          <h2 class="font-display font-bold text-base text-obsidian">1. Configuración General del Store</h2>
          <form id="storeSettingsForm" class="space-y-2.5 text-xs">
            <div>
              <label class="block font-semibold mb-0.5">Nombre de la tienda</label>
              <input name="store_name" type="text" value="${esc(settings.store_name || 'FeliCoach Store')}" required class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
            </div>
            <div>
              <label class="block font-semibold mb-0.5">Subtítulo / Promesa</label>
              <input name="store_tagline" type="text" value="${esc(settings.store_tagline || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold mb-0.5">Moneda</label>
                <input name="currency" type="text" value="${esc(settings.currency || 'USD')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">WhatsApp Pedidos</label>
                <input name="whatsapp_number" type="text" value="${esc(settings.whatsapp_number || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
            </div>
            <div>
              <label class="block font-semibold mb-0.5">Nota de envíos</label>
              <input name="shipping_note" type="text" value="${esc(settings.shipping_note || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
            </div>
            <div>
              <label class="block font-semibold mb-0.5">Instrucciones de pago</label>
              <textarea name="payment_instructions" rows="2" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster">${esc(settings.payment_instructions || '')}</textarea>
            </div>
            <label class="inline-flex items-center gap-2 cursor-pointer font-semibold">
              <input type="checkbox" name="is_store_open" ${settings.is_store_open !== false ? 'checked' : ''} class="accent-obsidian" />
              <span>Tienda pública abierta</span>
            </label>
            <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs">Guardar Configuración Store →</button>
          </form>
        </section>

        <section class="shadcn-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="font-display font-bold text-base text-obsidian">${editing ? 'Editar Producto' : '2. Agregar / Editar Producto'}</h2>
            ${editing ? `<button id="btnCancelStoreEdit" type="button" class="text-xs font-bold text-vermilion cursor-pointer">Limpiar</button>` : ''}
          </div>
          <form id="storeProductForm" class="space-y-2.5 text-xs">
            <input type="hidden" name="id" value="${esc(editing?.id || '')}" />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold mb-0.5">Título *</label>
                <input name="title" type="text" required value="${esc(editing?.title || '')}" placeholder="Ej: Emerge Hacia Tu Grandeza" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Slug URL</label>
                <input name="slug" type="text" value="${esc(editing?.slug || '')}" placeholder="libro-emerge" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
            </div>
            <div>
              <label class="block font-semibold mb-0.5">Subtítulo</label>
              <input name="subtitle" type="text" value="${esc(editing?.subtitle || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
            </div>
            <div>
              <label class="block font-semibold mb-0.5">Descripción</label>
              <textarea name="description" rows="2" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster">${esc(editing?.description || '')}</textarea>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="block font-semibold mb-0.5">Categoría</label>
                <input name="category" type="text" value="${esc(editing?.category || 'libros')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Precio *</label>
                <input name="price_amount" type="number" step="0.01" required value="${esc(editing?.price_amount ?? 24.99)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Stock</label>
                <input name="stock" type="number" value="${esc(editing?.stock ?? 100)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold mb-0.5">Precio anterior (tachado)</label>
                <input name="compare_at_price" type="number" step="0.01" value="${esc(editing?.compare_at_price ?? '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Etiqueta / Badge</label>
                <input name="badge" type="text" value="${esc(editing?.badge || '')}" placeholder="Ej: Nuevo" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
            </div>
            <div>
              <label class="block font-semibold mb-0.5">URL Imagen / Portada</label>
              <input name="cover_url" type="text" value="${esc(editing?.cover_url || '')}" placeholder="/images/portfolio/offer/..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold mb-0.5">URL Checkout (Stripe/Shopify)</label>
                <input name="checkout_url" type="url" value="${esc(editing?.checkout_url || '')}" placeholder="https://buy.stripe.com/..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">URL Externa (Amazon)</label>
                <input name="external_url" type="url" value="${esc(editing?.external_url || '')}" placeholder="https://amazon.com/..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
              </div>
            </div>
            <div>
              <label class="block font-semibold mb-0.5">Variantes (JSON opcional)</label>
              <textarea name="variants_json" rows="3" class="w-full p-2.5 rounded-xl border border-obsidian/15 bg-obsidian text-emerald-300 font-mono text-[10px]">${esc(JSON.stringify(editing?.variants || [], null, 2))}</textarea>
            </div>
            <label class="inline-flex items-center gap-2 cursor-pointer font-semibold">
              <input type="checkbox" name="is_active" ${editing?.is_active !== false ? 'checked' : ''} class="accent-obsidian" />
              <span>Producto visible en tienda pública</span>
            </label>
            <button type="submit" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full w-full text-xs">
              ${editing ? 'Actualizar Producto →' : 'Publicar Producto en Tienda →'}
            </button>
          </form>
        </section>
      </div>

      <!-- Catálogo Actual + Pedidos -->
      <div class="lg:col-span-7 space-y-6">
        <section class="shadcn-card p-5 space-y-3">
          <h2 class="font-display font-bold text-base text-obsidian">3. Catálogo de Productos (${products.length})</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${products
              .map(
                (p) => `
              <article class="p-4 rounded-2xl border border-obsidian/15 bg-white space-y-2" data-admin-store-prod="${esc(p.slug)}">
                <div class="flex items-start gap-3">
                  ${p.cover_url ? `<img src="${esc(p.cover_url)}" alt="${esc(p.title)}" class="w-14 h-16 object-cover rounded-xl shrink-0 border border-obsidian/10" />` : ''}
                  <div class="min-w-0 flex-1">
                    <span class="text-[10px] font-bold uppercase tracking-wider ${p.is_active !== false ? 'text-emerald-700' : 'text-obsidian/45'}">${p.is_active !== false ? 'Activo' : 'Oculto'} · ${esc(p.category)}</span>
                    <h3 class="font-display font-bold text-sm text-obsidian truncate">${esc(p.title)}</h3>
                    <p class="text-xs font-bold text-vermilion">${esc(p.currency || 'USD')} $${Number(p.price_amount || 0).toFixed(2)} · Stock ${p.stock}</p>
                  </div>
                </div>
                <div class="flex items-center gap-2 pt-1">
                  <button type="button" data-edit-store-prod="${esc(p.id)}" class="shadcn-btn shadcn-btn-outline rounded-full text-[11px] py-1 px-3 flex-1 cursor-pointer">Editar</button>
                  <button type="button" data-del-store-prod="${esc(p.id)}" class="px-3 py-1 rounded-full bg-red-50 text-red-700 font-bold text-[11px] cursor-pointer">Eliminar</button>
                </div>
              </article>
            `
              )
              .join('')}
          </div>
        </section>

        <section class="shadcn-card p-5 space-y-3">
          <h2 class="font-display font-bold text-base text-obsidian">4. Pedidos Recibidos (${orders.length})</h2>
          ${
            orders.length === 0
              ? `<p class="text-xs text-obsidian/60">Aún no hay pedidos registrados en la tienda.</p>`
              : `<div class="overflow-x-auto">
                  <table class="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr class="border-b border-obsidian/15 text-[11px] uppercase tracking-wider text-obsidian/60">
                        <th class="py-2 pr-3">Orden</th>
                        <th class="py-2 pr-3">Cliente</th>
                        <th class="py-2 pr-3">Total</th>
                        <th class="py-2">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${orders
                        .map(
                          (ord) => `
                        <tr class="border-b border-obsidian/10">
                          <td class="py-2.5 pr-3 font-bold">${esc(ord.order_code)}</td>
                          <td class="py-2.5 pr-3">
                            <strong>${esc(ord.customer_name)}</strong>
                            <span class="block text-[11px] text-obsidian/60">${esc(ord.customer_email)} · ${esc(ord.customer_city)}</span>
                          </td>
                          <td class="py-2.5 pr-3 font-bold">${esc(ord.currency)} $${Number(ord.total_amount || 0).toFixed(2)}</td>
                          <td class="py-2.5">
                            <select data-store-ord-status="${esc(ord.id)}" class="px-2.5 py-1 rounded-lg border border-obsidian/15 bg-alabaster text-[11px] font-bold">
                              ${['pending', 'paid', 'shipped', 'delivered', 'cancelled']
                                .map((st) => `<option value="${st}" ${ord.status === st ? 'selected' : ''}>${st}</option>`)
                                .join('')}
                            </select>
                          </td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>`
          }
        </section>
      </div>
    </div>
  `;

  document.getElementById('btnNewStoreProduct')?.addEventListener('click', () => {
    state.editingStoreProduct = null;
    renderStoreModule(host);
  });

  document.getElementById('btnCancelStoreEdit')?.addEventListener('click', () => {
    state.editingStoreProduct = null;
    renderStoreModule(host);
  });

  document.getElementById('storeSettingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await saveStoreSettings({
      store_name: fd.get('store_name'),
      store_tagline: fd.get('store_tagline'),
      currency: fd.get('currency'),
      whatsapp_number: fd.get('whatsapp_number'),
      shipping_note: fd.get('shipping_note'),
      payment_instructions: fd.get('payment_instructions'),
      is_store_open: fd.get('is_store_open') === 'on'
    });
    showToast('Configuración de FeliCoach Store guardada ✓', 'success');
    await loadAllAdminData();
    renderStoreModule(host);
  });

  document.getElementById('storeProductForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    let variants = [];
    try {
      const rawV = String(fd.get('variants_json') || '').trim();
      if (rawV) variants = JSON.parse(rawV);
    } catch {
      showToast('JSON de variantes inválido.', 'error');
      return;
    }
    await saveStoreProduct({
      id: fd.get('id') || undefined,
      title: fd.get('title'),
      slug: fd.get('slug'),
      subtitle: fd.get('subtitle'),
      description: fd.get('description'),
      category: fd.get('category'),
      price_amount: Number(fd.get('price_amount') || 0),
      compare_at_price: fd.get('compare_at_price') ? Number(fd.get('compare_at_price')) : null,
      stock: Number(fd.get('stock') || 0),
      badge: fd.get('badge'),
      cover_url: fd.get('cover_url'),
      checkout_url: fd.get('checkout_url'),
      external_url: fd.get('external_url'),
      variants,
      is_active: fd.get('is_active') === 'on'
    });
    state.editingStoreProduct = null;
    showToast('Producto guardado en FeliCoach Store ✓', 'success');
    await loadAllAdminData();
    renderStoreModule(host);
  });

  host.querySelectorAll('[data-edit-store-prod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.editingStoreProduct = products.find((p) => p.id === btn.dataset.editStoreProd) || null;
      renderStoreModule(host);
    });
  });

  host.querySelectorAll('[data-del-store-prod]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteStoreProduct(btn.dataset.delStoreProd);
      showToast('Producto eliminado ✓', 'success');
      await loadAllAdminData();
      renderStoreModule(host);
    });
  });

  host.querySelectorAll('[data-store-ord-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await updateStoreOrderStatus(sel.dataset.storeOrdStatus, sel.value);
      showToast(`Estado del pedido actualizado a ${sel.value} ✓`, 'success');
      await loadAllAdminData();
    });
  });
}

function renderActiveModule() {
  const host = document.getElementById('adminModuleHost');
  if (!host) return;
  if (state.activeModule === 'overview') {
    renderOverviewModule(host, {
      programs: state.programs,
      accessRequests: state.accessRequests,
      certRequests: state.certRequests,
      orders: state.orders,
      storeOrders: state.storeOrders,
      billingDocuments: state.billingDocuments,
      socialLeads: state.socialLeads,
      workshopLogs: state.workshopLogs,
      auditLogs: state.auditLogs,
      users: state.users,
      onNewProgram: () => openProgramModal(null),
      onNavigate: (mod) => setModule(mod),
      onOpenProgramDetail: (progId, tab) => {
        openCourseDetailWorkspace(progId, tab || 'resumen');
        state.activeModule = 'programs';
        syncAdminMui({ activeModule: 'programs' });
        renderActiveModule();
      }
    });
  } else if (state.activeModule === 'generated') renderGeneratedModule(host);
  else if (state.activeModule === 'billing') renderBillingModule(host);
  else if (state.activeModule === 'documents') {
    renderDocumentsModule(host, {
      documents: state.billingDocuments,
      signers: state.signers,
      profile: state.profile,
      searchQuery: state.searchQuery,
      onRefresh: async () => {
        await loadAllAdminData();
        renderActiveModule();
      }
    });
  } else if (state.activeModule === 'social') {
    renderSocialModule(host, {
      socialProfile: state.socialProfile,
      socialLinks: state.socialLinks,
      socialLeads: state.socialLeads,
      profile: state.profile,
      searchQuery: state.searchQuery,
      onRefresh: async () => {
        await loadAllAdminData();
        renderActiveModule();
      }
    });
  } else if (state.activeModule === 'theme') {
    renderThemeModule(host, {
      siteTheme: state.siteTheme,
      profile: state.profile
    });
  } else if (state.activeModule === 'store') renderStoreModule(host);
  else if (state.activeModule === 'access') renderAccessModule(host);
  else if (state.activeModule === 'cert-requests') renderCertRequestsModule(host);
  else if (state.activeModule === 'cert-studio') renderCertStudioModule(host);
  else if (state.activeModule === 'connections') renderConnectionsModule(host);
  else if (state.activeModule === 'users') renderUsersModule(host);
  else if (state.activeModule === 'audit') renderAuditModule(host);
  else {
    renderProgramsWorkspaceModule(host, {
      programs: state.programs,
      accessRequests: state.accessRequests,
      certRequests: state.certRequests,
      orders: state.orders,
      workshopLogs: state.workshopLogs,
      allies: state.allies,
      signers: state.signers,
      profile: state.profile,
      searchQuery: state.searchQuery,
      onNewProgramModal: () => openProgramModal(null),
      onOpenActivatePeriod: (prog) => {
        state.activatingProgram = prog;
        const titleEl = document.getElementById('activatePeriodTitle');
        if (titleEl) titleEl.textContent = `Activar: ${prog.title}`;
        const customInp = document.getElementById('activateCustomEnd');
        if (customInp) {
          const plus7 = new Date(Date.now() + 7 * 86400000);
          customInp.value = toDateTimeLocal(plus7.toISOString());
        }
        const dlg = document.getElementById('activatePeriodDialog');
        openModal(dlg);
        animateModalOpen(dlg);
      },
      onRefresh: async () => {
        await loadAllAdminData();
        renderActiveModule();
      },
      onNavigate: (mod) => setModule(mod),
      onOpenCertStudio: (progId) => {
        state.activeStudioProgramId = progId;
        setModule('cert-studio');
      },
      onOpenSignCertModal: (certId) => {
        const req = state.certRequests.find((c) => c.id === certId);
        if (req) openSignCertificateModal(req);
      }
    });
  }
  animateListEntrance('#adminModuleHost');
}

// ============================================================================
// EVENTOS GLOBALES DE MODALES Y AUTH GUARD ADMIN
// ============================================================================
function bindModalForms() {
  document.querySelectorAll('[data-admin-mod]').forEach((btn) => {
    btn.addEventListener('click', () => setModule(btn.dataset.adminMod));
  });

  document.querySelectorAll('[data-close-admin-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(document.getElementById(btn.dataset.closeAdminDialog)));
  });

  // Modal Activación Rápida (1 día, 2 días, 1 semana, etc.)
  const applyActivationEndDate = async (endIso) => {
    const prog = state.activatingProgram;
    if (!prog) return;
    const nowIso = new Date().toISOString();
    const startIso = new Date(prog.start_date || nowIso).getTime() <= Date.now()
      ? prog.start_date
      : nowIso;
    const updated = {
      ...prog,
      status: 'active',
      is_public: true,
      start_date: startIso,
      enrollment_start: startIso,
      end_date: endIso,
      enrollment_end: endIso
    };
    const idx = state.programs.findIndex((p) => p.id === prog.id);
    if (idx >= 0) state.programs[idx] = updated;
    state.activatingProgram = null;
    closeModal(document.getElementById('activatePeriodDialog'));
    renderKpisAndBadges();
    renderActiveModule();
    showToast('Curso/Taller activado con éxito ✓', 'success');
    await saveProgram(updated, state.profile);
  };

  document.querySelectorAll('[data-activate-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const days = Number(btn.dataset.activateDays || 1);
      const endIso = new Date(Date.now() + days * 86400000).toISOString();
      applyActivationEndDate(endIso);
    });
  });

  document.getElementById('activateCustomForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = document.getElementById('activateCustomEnd')?.value;
    if (!val) return;
    await applyActivationEndDate(new Date(val).toISOString());
  });

  // Form Curso / Taller
  document.getElementById('programForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const allyIds = Array.from(e.currentTarget.querySelectorAll('[name="ally_check"]:checked')).map((c) => c.value);
    const signerIds = Array.from(e.currentTarget.querySelectorAll('[name="signer_check"]:checked')).map((c) => c.value);
    const hasCert = fd.get('has_certificate') === 'on';
    if (hasCert && (allyIds.length < 1 || signerIds.length < 1)) {
      showToast('Obligatorio: selecciona al menos 1 Aliado convenio y 1 Firmante digital.', 'error');
      return;
    }
    const clientName = String(fd.get('client_name'));
    const existingProg = state.programs.find((p) => p.id === fd.get('id'));
    try {
      await saveProgram(
        {
          id: fd.get('id') || undefined,
          delivery_mode: fd.get('delivery_mode') || (fd.get('kind') === 'course' ? 'virtual_course' : 'select_workshop'),
          kind: fd.get('delivery_mode') === 'virtual_course' ? 'course' : fd.get('kind'),
          max_capacity: fd.get('max_capacity') ? Number(fd.get('max_capacity')) : null,
          cover_url: fd.get('cover_url') || existingProg?.cover_url || undefined,
          is_flagship: fd.get('is_flagship') === 'on',
          client_name: clientName,
          client_slug: clientName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          version_folder: fd.get('version_folder'),
          access_code: fd.get('access_code'),
          title: fd.get('title'),
          description: fd.get('description'),
          content_path: fd.get('content_path'),
          presentation_path: fd.get('presentation_path'),
          start_date: `${fd.get('start_date')}T00:00:00-05:00`,
          end_date: `${fd.get('end_date')}T23:59:59-05:00`,
          duration_hours: Number(fd.get('duration_hours') || 8),
          status: fd.get('status'),
          is_public: fd.get('is_public') === 'on',
          registration_open: fd.get('registration_open') === 'on',
          has_certificate: hasCert,
          show_public_qr: fd.get('show_public_qr') === 'on',
          template_id: fd.get('template_id') || null,
          ally_ids: allyIds,
          signer_ids: signerIds,
          certificate_config: existingProg?.certificate_config || {}
        },
        state.profile
      );
      closeModal(document.getElementById('programDialog'));
      showToast('Curso / Taller configurado con éxito ✓', 'success');
      await loadAllAdminData();
      renderActiveModule();
    } catch (err) {
      showToast(err.message || 'No se pudo guardar el programa.', 'error');
    }
  });

  // Modal Aprobar / Rechazar Acceso
  document.getElementById('btnApproveAccess')?.addEventListener('click', async () => {
    if (!state.selectedAccessReq) return;
    await reviewAccessRequest({
      requestId: state.selectedAccessReq.id,
      status: 'approved',
      accessMode: document.getElementById('revAccessMode').value,
      adminNote: document.getElementById('revAccessNote').value,
      actor: state.profile
    });
    closeModal(document.getElementById('reviewAccessDialog'));
    showToast('Acceso aprobado e incluido en la lista activa ✓', 'success');
    await loadAllAdminData();
    renderActiveModule();
  });

  document.getElementById('btnRejectAccess')?.addEventListener('click', async () => {
    if (!state.selectedAccessReq) return;
    await reviewAccessRequest({
      requestId: state.selectedAccessReq.id,
      status: 'rejected',
      accessMode: document.getElementById('revAccessMode').value,
      adminNote: document.getElementById('revAccessNote').value,
      actor: state.profile
    });
    closeModal(document.getElementById('reviewAccessDialog'));
    showToast('Acceso revocado / rechazado.');
    await loadAllAdminData();
    renderActiveModule();
  });

  // Modal Acceso Directo
  document.getElementById('grantAccessForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prog = state.programs.find((p) => p.id === document.getElementById('grantProgSelect').value);
    if (!prog) return;
    await adminGrantDirectAccess({
      email: document.getElementById('grantEmail').value,
      fullName: document.getElementById('grantName').value,
      program: prog,
      accessMode: document.getElementById('grantMode').value,
      actor: state.profile
    });
    e.currentTarget.reset();
    closeModal(document.getElementById('grantAccessDialog'));
    showToast('Participante agregado a la lista aprobada ✓', 'success');
    await loadAllAdminData();
    renderActiveModule();
  });

  // Modal Aprobar y Firmar Certificado + Guardar PDF Real
  document.getElementById('btnApproveSignCert')?.addEventListener('click', async (e) => {
    if (!state.selectedCertReq) return;
    const overrides = collectSignModalOverrides();
    if (overrides.ally_ids.length < 1 || overrides.signer_ids.length < 1) {
      showToast('Obligatorio: selecciona al menos 1 Aliado y 1 Firmante digital.', 'error');
      return;
    }

    const btn = e.currentTarget;
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Firmando y generando PDF...';
    try {
      await refreshSignModalPreview();
      const canvas = document.getElementById('adminSignPreviewCanvas');
      const pdfBlob = generateCertificatePdfBlob(canvas);

      const signed = await approveAndSignCertificate({
        requestId: state.selectedCertReq.id,
        overrides,
        pdfBlob,
        sendEmail: document.getElementById('signSendMailCheck').checked,
        mailConnectionId: document.getElementById('signMailConnSelect').value || null,
        adminNote: document.getElementById('signAdminNote').value,
        actor: state.profile
      });
      closeModal(document.getElementById('signCertDialog'));
      showToast(`Certificado firmado (${signed.certificate_code}) y PDF guardado ✓`, 'success');
      await loadAllAdminData();
      renderActiveModule();
    } catch (err) {
      showToast(err.message || 'No se pudo firmar el certificado.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = prevText;
    }
  });

  document.getElementById('btnRejectCert')?.addEventListener('click', async () => {
    if (!state.selectedCertReq) return;
    await rejectCertificateRequest({
      requestId: state.selectedCertReq.id,
      adminNote: document.getElementById('signAdminNote').value || 'Por favor verifica tus datos de perfil.',
      actor: state.profile
    });
    closeModal(document.getElementById('signCertDialog'));
    showToast('Solicitud devuelta al participante.');
    await loadAllAdminData();
    renderActiveModule();
  });

  document.getElementById('adminCertPngBtn')?.addEventListener('click', () => {
    downloadCanvasAsPng(
      document.getElementById('adminSignPreviewCanvas'),
      state.selectedCertReq?.certificate_code || 'VISTA-ADMIN'
    );
  });
  document.getElementById('adminCertPdfBtn')?.addEventListener('click', () => {
    printCanvasAsPdf(
      document.getElementById('adminSignPreviewCanvas'),
      state.selectedCertReq?.program_title || 'Certificado'
    );
  });

  // Modal Aliado con Logo
  document.getElementById('allyForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    let logoUrl = String(fd.get('logo_url') || '').trim();
    const fileInput = document.getElementById('allyLogoFile');
    if (fileInput.files?.[0]) {
      logoUrl = await uploadAcademyAsset(fileInput.files[0], 'logos', fileInput.files[0].name);
    }
    await saveAlly(
      {
        id: fd.get('id') || undefined,
        name: fd.get('name'),
        subtitle: fd.get('subtitle'),
        logo_url: logoUrl || '/images/allies/felicoach-seal.svg'
      },
      state.profile
    );
    closeModal(document.getElementById('allyDialog'));
    showToast('Aliado con logo guardado ✓', 'success');
    await loadAllAdminData();
    renderActiveModule();
  });

  // Modal Firmante + Pad Firma Digital
  document.getElementById('clearSigPadBtn')?.addEventListener('click', () => {
    state.sigPad?.clear();
  });

  document.getElementById('signerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    let sigUrl = String(fd.get('signature_url') || '').trim();
    const fileInput = document.getElementById('signerFile');

    if (fileInput.files?.[0]) {
      sigUrl = await uploadAcademyAsset(fileInput.files[0], 'signatures', fileInput.files[0].name);
    } else if (state.sigPad && !state.sigPad.isEmpty()) {
      const blob = await state.sigPad.toBlob();
      sigUrl = blob
        ? await uploadAcademyAsset(blob, 'signatures', 'firma-digital.png')
        : state.sigPad.toDataUrl();
    }

    await saveSigner(
      {
        id: fd.get('id') || undefined,
        full_name: fd.get('full_name'),
        role_title: fd.get('role_title'),
        institution: fd.get('institution'),
        signature_url: sigUrl || '/images/signatures/carlos-molano-sign.svg'
      },
      state.profile
    );
    closeModal(document.getElementById('signerDialog'));
    showToast('Firmante y firma digital guardados ✓', 'success');
    await loadAllAdminData();
    renderActiveModule();
  });

  // Modal Conexiones Admin
  document.getElementById('connectionForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cat = String(fd.get('category'));
    const public_config =
      cat === 'smtp'
        ? {
            senderName: fd.get('senderName'),
            senderEmail: fd.get('senderEmail'),
            smtpHost: fd.get('smtpHost'),
            smtpPort: fd.get('smtpPort'),
            relayWebhookUrl: fd.get('relayWebhookUrl')
          }
        : cat === 'ai'
          ? {
              model: fd.get('model'),
              systemPrompt: fd.get('systemPrompt')
            }
          : {
              webhookUrl: fd.get('webhookUrl')
            };

    const apiKey = String(fd.get('apiKey') || '').trim();
    const secret_config = apiKey
      ? { apiKey }
      : state.editingConn?.secret_config || {};

    await saveAdminConnection(
      {
        id: fd.get('id') || undefined,
        category: cat,
        provider: fd.get('provider'),
        name: fd.get('name'),
        public_config,
        secret_config,
        is_active: fd.get('is_active') === 'on'
      },
      state.profile
    );
    closeModal(document.getElementById('connectionDialog'));
    showToast('Conexión guardada en Conexiones Admin ✓', 'success');
    await loadAllAdminData();
    renderActiveModule();
  });
}

let adminEvalSeq = 0;

async function evaluateAdminAuth() {
  const seq = ++adminEvalSeq;
  const gate = document.getElementById('adminGateSection');
  const consoleWrap = document.getElementById('adminConsoleWrap');
  const signOutBtn = document.getElementById('adminSignOutBtn');
  const idLabel = document.getElementById('adminIdentityLabel');

  if (!state.session?.user) {
    gate.hidden = false;
    consoleWrap.hidden = true;
    syncAdminMui({ loggedIn: false, identity: 'Sesión no iniciada' });
    document.getElementById('adminBootLoader')?.remove();
    return;
  }

  const profile = await getUserProfile(state.session.user);
  if (seq !== adminEvalSeq) return;
  state.profile = profile;
  const allowed = isAdminUser(state.profile, state.session.user);

  if (!allowed) {
    gate.hidden = false;
    consoleWrap.hidden = true;
    syncAdminMui({ loggedIn: false, identity: `${state.profile.email} (Sin permisos Master)` });
    const fb = document.getElementById('adminGateFeedback');
    fb.hidden = false;
    fb.className = 'px-4 py-3 rounded-2xl text-xs font-medium bg-red-50 text-red-900 border border-red-200';
    fb.textContent = `La cuenta ${state.profile.email} tiene rol Participante. Ingresa con una cuenta Master autorizada.`;
    document.getElementById('adminBootLoader')?.remove();
    return;
  }

  syncAdminMui({ loggedIn: true });
  await loadAllAdminData();
  if (seq !== adminEvalSeq) return;
  syncAdminMui({ loggedIn: true });
  renderActiveModule();
  gate.hidden = true;
  consoleWrap.hidden = false;
  document.getElementById('adminBootLoader')?.remove();
}

async function initAdmin() {
  initGlobalTheme();
  window.__fcAdminSetModule = setModule;
  window.__fcAdminSearch = (q) => {
    state.searchQuery = q || '';
    renderActiveModule();
  };
  window.__fcAdminSignOut = async () => {
    await signOutUser().catch(() => {});
    state.session = null;
    state.profile = null;
    await evaluateAdminAuth();
  };
  mountThreeHeroCanvas(document.getElementById('adminThreeBackdrop'), { subtle: true });
  initAllLottieBadges();
  bindModalForms();

  document.getElementById('adminGoogleBtn')?.addEventListener('click', async () => {
    try {
      await signInWithGoogle(getAdminUrl());
    } catch (err) {
      showToast(err.message || 'Error iniciando Google OAuth', 'error');
    }
  });

  document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const fb = document.getElementById('adminGateFeedback');
    try {
      fb.hidden = true;
      const data = await signInWithEmail({
        email: String(fd.get('email')),
        password: String(fd.get('password'))
      });
      state.session = data.session;
      await evaluateAdminAuth();
    } catch (err) {
      fb.hidden = false;
      fb.className = 'px-4 py-3 rounded-2xl text-xs font-medium bg-red-50 text-red-900 border border-red-200';
      fb.textContent = err.message || 'Credenciales inválidas.';
    }
  });

  document.getElementById('adminSignOutBtn')?.addEventListener('click', async () => {
    await signOutUser().catch(() => {});
    state.session = null;
    state.profile = null;
    await evaluateAdminAuth();
  });

  try {
    const oauthInfo = inspectOAuthCallback();
    state.session = await getCurrentSession().catch(() => null);
    if (oauthInfo.hasTokenHash || oauthInfo.errorMessage) {
      cleanOAuthUrlParams();
      consumeOAuthRedirectTarget();
      if (oauthInfo.errorMessage) {
        const fb = document.getElementById('adminGateFeedback');
        if (fb) {
          fb.hidden = false;
          fb.className = 'px-4 py-3 rounded-2xl text-xs font-medium bg-red-50 text-red-900 border border-red-200';
          fb.textContent = oauthInfo.errorMessage;
        }
      }
    }
    onAuthChange(async (event, session) => {
      if (event === 'INITIAL_SESSION') return;
      state.session = session;
      await evaluateAdminAuth();
    });
    await evaluateAdminAuth();
  } catch (err) {
    console.error('[FeliCoach Admin] Error inicializando:', err);
    const gate = document.getElementById('adminGateSection');
    if (gate) gate.hidden = false;
  } finally {
    document.getElementById('adminBootLoader')?.remove();
  }
}

initAdmin();
