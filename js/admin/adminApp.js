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
  PROFILE_FIELD_LABELS
} from '/js/portal/authService.js';
import { getAdminUrl } from '/js/portal/config.js';
import {
  AVAILABLE_CONTENT_FOLDERS,
  CERTIFICATE_DESIGNS
} from '/js/shared/lmsSeedData.js';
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
  uploadAcademyAsset
} from '/js/shared/lmsService.js';
import {
  renderMultiDesignCertificate,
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
  initAllLottieBadges,
  initAnimeScrollCounters
} from '/js/shared/disruptiveMotion.js';

const state = {
  session: null,
  profile: null,
  activeModule: 'programs',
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
  selectedAccessReq: null,
  selectedCertReq: null,
  activeStudioTemplateId: null,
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
    auditLogs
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
    fetchAuditLogs()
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

  if (!state.activeStudioTemplateId && templates.length > 0) {
    state.activeStudioTemplateId = (templates.find((t) => t.is_default) || templates[0]).id;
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
  window.dispatchEvent(
    new CustomEvent('fc-admin-mui-sync', {
      detail: {
        loggedIn: Boolean(state.session?.user && isAdminUser(state.profile, state.session.user)),
        identity: state.profile
          ? `Master: ${state.profile.full_name || state.profile.email}`
          : 'Sesión no iniciada',
        activeModule: state.activeModule,
        pendingAccess,
        pendingCerts,
        searchQuery: state.searchQuery,
        ...overrides
      }
    })
  );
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

  const tplSelect = document.getElementById('progTemplateSelect');
  tplSelect.innerHTML = state.templates
    .map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`)
    .join('');

  const selectedAllies = program?.ally_ids || ['ally-starmedica', 'ally-felicoach'];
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

  if (program) {
    form.elements.id.value = program.id;
    form.elements.kind.value = program.kind || 'workshop';
    form.elements.client_name.value = program.client_name || '';
    form.elements.version_folder.value = program.version_folder || '';
    form.elements.access_code.value = program.access_code || '';
    form.elements.title.value = program.title || '';
    form.elements.description.value = program.description || '';
    form.elements.content_path.value = program.content_path || '';
    form.elements.presentation_path.value = program.presentation_path || '';
    form.elements.start_date.value = toDateInputValue(program.start_date);
    form.elements.end_date.value = toDateInputValue(program.end_date);
    form.elements.duration_hours.value = program.duration_hours || 8;
    form.elements.status.value = program.status || 'active';
    form.elements.is_public.checked = program.is_public !== false;
    form.elements.has_certificate.checked = program.has_certificate !== false;
    if (program.template_id) tplSelect.value = program.template_id;
  } else {
    const today = new Date();
    const nextWeek = new Date(Date.now() + 7 * 86400000);
    form.elements.start_date.value = toDateInputValue(today.toISOString());
    form.elements.end_date.value = toDateInputValue(nextWeek.toISOString());
  }

  presetSelect.onchange = () => {
    const found = AVAILABLE_CONTENT_FOLDERS.find((f) => f.slug === presetSelect.value);
    if (!found) return;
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
                <div class="flex flex-wrap gap-2">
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
                    ? `<a href="${esc(p.content_path)}${p.kind === 'workshop' ? '?tab=flow' : ''}" class="px-4 py-2 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors">Abrir Aula / Flow Facilitador →</a>`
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
  designSel.value = certReq.design_key || 'editorial';

  const prog = state.programs.find((p) => p.id === certReq.program_id || p.slug === certReq.program_slug);
  const defaultAllies = prog?.ally_ids?.length ? prog.ally_ids : state.allies.slice(0, 2).map((a) => a.id);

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
      (s, i) => `
      <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
        <input type="checkbox" name="sign_signer" value="${esc(s.id)}" ${i === 0 ? 'checked' : ''} class="accent-obsidian" />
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

  openModal(document.getElementById('signCertDialog'));
  await refreshSignModalPreview();

  ['signRecipientName', 'signRecipientDoc', 'signHours', 'signDesignSelect'].forEach((id) => {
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
// MÓDULO 4: ESTUDIO CONFIGURADOR DE CERTIFICADOS (4 Diseños, Aliados, Firmas, Mail)
// ============================================================================
async function renderCertStudioModule(host) {
  const tpl =
    state.templates.find((t) => t.id === state.activeStudioTemplateId) ||
    state.templates[0];
  const smtpConns = state.connections.filter((c) => c.category === 'smtp');
  const allFieldKeys = ['full_name', 'document_id', 'phone', 'city', 'profession', 'company'];

  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm">
      <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 4 · Generador Oficial</span>
      <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Estudio Configurador de Certificados</h1>
      <p class="text-xs text-obsidian/65 mt-0.5">Define parámetros mínimos obligatorios, convenios con logo, personas que firman con firma digital, diseños y conexión de correo.</p>
    </section>

    <!-- Selector de Plantilla y Vista Previa en Vivo de los 4 Diseños -->
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display font-bold text-base text-obsidian">1. Diseños Pre-seteados y Parámetros Mínimos</h2>
          <p class="text-xs text-obsidian/60">Selecciona una plantilla para editarla y previsualizarla en tiempo real.</p>
        </div>
        <select id="studioTplSelector" class="px-3.5 py-2 rounded-xl border border-obsidian/15 bg-alabaster text-xs font-bold">
          ${state.templates.map((t) => `<option value="${esc(t.id)}" ${t.id === tpl.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
        </select>
      </div>

      <!-- Tarjetas de los 4 Diseños -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        ${CERTIFICATE_DESIGNS.map(
          (d) => `
          <button type="button" data-pick-design="${esc(d.key)}" class="text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
            tpl.design_key === d.key
              ? 'border-vermilion bg-champagne/25 shadow-sm'
              : 'border-obsidian/10 hover:border-obsidian/35'
          }">
            <div class="flex items-center gap-2">
              <span class="w-4 h-4 rounded-full border border-black/15" style="background:${d.bg};box-shadow:inset 0 0 0 3px ${d.accent}"></span>
              <strong class="text-xs font-bold text-obsidian">${esc(d.name)}</strong>
            </div>
            <p class="text-[11px] text-obsidian/60 mt-1">${esc(d.subtitle)}</p>
          </button>
        `
        ).join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-7 rounded-2xl overflow-hidden border border-obsidian/15 bg-obsidian/5">
          <canvas id="studioLiveCanvas" class="w-full h-auto block"></canvas>
        </div>

        <form id="studioTemplateForm" class="lg:col-span-5 space-y-3 text-xs">
          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Nombre de la Plantilla</label>
            <input name="name" type="text" required value="${esc(tpl.name)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
          </div>
          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Encabezado Superior</label>
            <input name="header_kicker" type="text" required value="${esc(tpl.header_kicker)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
          </div>
          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Leyenda Académica</label>
            <textarea name="academic_legend" rows="3" required class="w-full px-3 py-2 rounded-xl border border-obsidian/15">${esc(tpl.academic_legend)}</textarea>
          </div>
          <div>
            <span class="block font-semibold text-obsidian/75 mb-1">Parámetros mínimos requeridos en el perfil del usuario:</span>
            <div class="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-alabaster">
              ${allFieldKeys
                .map(
                  (fk) => `
                <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-obsidian/10 cursor-pointer">
                  <input type="checkbox" name="req_field" value="${fk}" ${
                    (tpl.required_profile_fields || []).includes(fk) ? 'checked' : ''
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
              <label class="block font-semibold text-obsidian/75 mb-1">Plazo solicitud (días post)</label>
              <input name="grace_days" type="number" min="1" max="60" value="${tpl.grace_days ?? 7}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
            </div>
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Conexión de Correo (SMTP)</label>
              <select name="mail_connection_id" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-alabaster/40">
                <option value="">— Sin correo —</option>
                ${smtpConns
                  .map(
                    (c) => `<option value="${esc(c.id)}" ${tpl.mail_connection_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <button type="submit" class="w-full py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
            Guardar Configuración de Plantilla →
          </button>
        </form>
      </div>
    </section>

    <!-- Convenios y Aliados con Logo + Personas que Firman (Firmas Digitales) -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-display font-bold text-base text-obsidian">2. Convenios y Aliados con Logo</h2>
            <p class="text-xs text-obsidian/60">Aparecen en el encabezado de tus certificados.</p>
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

      <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="font-display font-bold text-base text-obsidian">3. Firmantes y Firmas Digitales</h2>
            <p class="text-xs text-obsidian/60">Dibuja o sube firmas autorizadas.</p>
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

  // Render vista previa del estudio
  const drawStudioCanvas = async (overrideDesignKey = null) => {
    const designKey = overrideDesignKey || tpl.design_key;
    await renderMultiDesignCertificate(document.getElementById('studioLiveCanvas'), {
      certificate_code: 'FC-2026-STUDIO',
      design_key: designKey,
      header_kicker: tpl.header_kicker,
      academic_legend: tpl.academic_legend,
      recipient_name: 'Dra. Carolina Mendoza Ríos',
      recipient_document: '1020458921',
      recipient_profession: 'Directora Médica',
      recipient_company: 'Starmedica',
      recipient_city: 'Bogotá',
      program_title: 'Comunica. Conecta. Impacta. — Presentación Ejecutiva de Informes',
      hours: 8,
      signed_at: new Date().toISOString(),
      allies: state.allies.slice(0, 2),
      signers: state.signers
    });
  };
  await drawStudioCanvas();

  document.getElementById('studioTplSelector')?.addEventListener('change', (e) => {
    state.activeStudioTemplateId = e.target.value;
    renderCertStudioModule(host);
  });

  host.querySelectorAll('[data-pick-design]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      tpl.design_key = btn.dataset.pickDesign;
      await saveCertificateTemplate(tpl, state.profile);
      await loadAllAdminData();
      renderCertStudioModule(host);
    });
  });

  document.getElementById('studioTemplateForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const reqFields = Array.from(
      e.currentTarget.querySelectorAll('[name="req_field"]:checked')
    ).map((el) => el.value);
    await saveCertificateTemplate(
      {
        ...tpl,
        name: fd.get('name'),
        header_kicker: fd.get('header_kicker'),
        academic_legend: fd.get('academic_legend'),
        grace_days: Number(fd.get('grace_days') || 7),
        mail_connection_id: fd.get('mail_connection_id') || null,
        required_profile_fields: reqFields
      },
      state.profile
    );
    showToast('Plantilla del Estudio de Certificados actualizada ✓', 'success');
    await loadAllAdminData();
    renderCertStudioModule(host);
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
  const list = (state.users.length ? state.users : state.profile ? [state.profile] : [])
    .filter((u) => matchesAdminSearch(u.full_name, u.email, u.city, u.profession, u.company, u.document_id));
  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm">
      <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 6 · Gobernanza de Cuentas</span>
      <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Directorio de Usuarios y Roles</h1>
      <p class="text-xs text-obsidian/65 mt-0.5">Consulta los datos registrados de cada participante y asigna permisos de Administrador Master.</p>
    </section>

    <section class="bg-white rounded-3xl border border-obsidian/10 p-4 sm:p-6 shadow-sm">
      <div tabindex="0" role="region" aria-label="Directorio de usuarios" class="fc-table-region">
        <table class="fc-table">
          <thead class="bg-alabaster">
            <tr>
              <th>Nombre y Correo</th>
              <th>Teléfono / Ciudad</th>
              <th>Profesión / Empresa</th>
              <th>Rol</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(
                (u) => `
              <tr>
                <td data-label="Usuario">
                  <div>
                    <strong class="block">${esc(u.full_name || 'Sin nombre')}</strong>
                    <span class="text-xs text-obsidian/60">${esc(u.email)} ${u.document_id ? `· ID: ${esc(u.document_id)}` : ''}</span>
                  </div>
                </td>
                <td data-label="Contacto"><span class="text-xs">${esc(u.phone || '—')} · ${esc(u.city || '—')}</span></td>
                <td data-label="Profesión"><span class="text-xs">${esc(u.profession || '—')} ${u.company ? `(${esc(u.company)})` : ''}</span></td>
                <td data-label="Rol">
                  <select data-role-user="${esc(u.id)}" class="px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-alabaster text-xs font-bold">
                    <option value="student" ${u.role !== 'admin' ? 'selected' : ''}>Participante</option>
                    <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin Master</option>
                  </select>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  host.querySelectorAll('[data-role-user]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await adminUpdateUserProfile(sel.dataset.roleUser, { role: sel.value }, state.profile);
      showToast('Rol de usuario actualizado ✓', 'success');
      await loadAllAdminData();
    });
  });
}

function renderAuditModule(host) {
  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo 7 · Trazabilidad</span>
        <h1 class="font-display font-bold text-xl text-obsidian mt-0.5">Bitácora de Auditoría y Verificador</h1>
        <p class="text-xs text-obsidian/65 mt-0.5">Registro cronológico de aprobaciones, firmas digitales y cambios administrativos.</p>
      </div>
      <a href="/verificar.html" target="_blank" rel="noopener" class="px-4 py-2.5 rounded-full bg-obsidian text-alabaster font-display font-bold text-xs shrink-0">
        Abrir Verificador Público →
      </a>
    </section>

    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm space-y-2.5">
      ${
        state.auditLogs.length === 0
          ? `<p class="text-xs text-obsidian/60 py-6 text-center">Las aprobaciones, firmas y cambios de configuración quedarán registrados aquí.</p>`
          : state.auditLogs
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

function renderActiveModule() {
  const host = document.getElementById('adminModuleHost');
  if (!host) return;
  if (state.activeModule === 'access') renderAccessModule(host);
  else if (state.activeModule === 'cert-requests') renderCertRequestsModule(host);
  else if (state.activeModule === 'cert-studio') renderCertStudioModule(host);
  else if (state.activeModule === 'connections') renderConnectionsModule(host);
  else if (state.activeModule === 'users') renderUsersModule(host);
  else if (state.activeModule === 'audit') renderAuditModule(host);
  else renderProgramsModule(host);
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

  // Form Curso / Taller
  document.getElementById('programForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const allyIds = Array.from(e.currentTarget.querySelectorAll('[name="ally_check"]:checked')).map((c) => c.value);
    const clientName = String(fd.get('client_name'));
    await saveProgram(
      {
        id: fd.get('id') || undefined,
        kind: fd.get('kind'),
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
        has_certificate: fd.get('has_certificate') === 'on',
        template_id: fd.get('template_id'),
        ally_ids: allyIds
      },
      state.profile
    );
    closeModal(document.getElementById('programDialog'));
    showToast('Curso / Taller configurado con éxito ✓', 'success');
    await loadAllAdminData();
    renderActiveModule();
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

  // Modal Aprobar y Firmar Certificado
  document.getElementById('btnApproveSignCert')?.addEventListener('click', async (e) => {
    if (!state.selectedCertReq) return;
    const btn = e.currentTarget;
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Firmando digitalmente...';
    try {
      const signed = await approveAndSignCertificate({
        requestId: state.selectedCertReq.id,
        overrides: collectSignModalOverrides(),
        sendEmail: document.getElementById('signSendMailCheck').checked,
        mailConnectionId: document.getElementById('signMailConnSelect').value || null,
        adminNote: document.getElementById('signAdminNote').value,
        actor: state.profile
      });
      closeModal(document.getElementById('signCertDialog'));
      showToast(`Certificado firmado (${signed.certificate_code}) y habilitado al participante ✓`, 'success');
      await loadAllAdminData();
      renderActiveModule();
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
    return;
  }

  await loadAllAdminData();
  if (seq !== adminEvalSeq) return;
  syncAdminMui({ loggedIn: true });
  renderActiveModule();
  gate.hidden = true;
  consoleWrap.hidden = false;
}

async function initAdmin() {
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

  state.session = await getCurrentSession().catch(() => null);
  onAuthChange(async (_event, session) => {
    state.session = session;
    await evaluateAdminAuth();
  });
  await evaluateAdminAuth();
}

initAdmin();
