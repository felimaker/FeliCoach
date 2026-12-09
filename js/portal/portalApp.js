// ============================================================================
// FeliCoach Academy · Controlador del Panel de Usuario Limpio (portal.html)
// Flujo completo: Auth (Google, Email/Pass, Recovery, UpdatePass), Perfil,
// Cursos/Talleres disponibles por periodo, Lista de Solicitudes, Ventana de
// 7 días para solicitud de certificado, Solicitudes de Cambio y Descarga HD.
// ============================================================================
import {
  getCurrentSession,
  onAuthChange,
  signInWithGoogle,
  signUpWithEmail,
  signInWithEmail,
  sendPasswordReset,
  updateUserPassword,
  signOutUser,
  getUserProfile,
  saveUserProfile,
  isAdminUser,
  getMissingProfileFields,
  PROFILE_FIELD_LABELS
} from './authService.js';
import {
  fetchPrograms,
  isProgramInActivePeriod,
  getCertificateWindowState,
  fetchAccessRequests,
  requestProgramAccess,
  findProgramByAccessCode,
  fetchCertificateRequests,
  requestProgramCertificate,
  buildCertificateRenderPayload,
  fetchChangeRequests,
  submitChangeRequest
} from '/js/shared/lmsService.js';
import {
  renderMultiDesignCertificate,
  downloadCanvasAsPng,
  printCanvasAsPdf
} from '/js/shared/certificateEngine.js';
import {
  esc,
  openModal,
  closeModal,
  formatDateShort,
  showToast
} from '/js/shared/dialogUtils.js';
import { getVerifyUrl } from './config.js';
import {
  mountThreeHeroCanvas,
  initAllLottieBadges,
  animateListEntrance
} from '/js/shared/disruptiveMotion.js';

const state = {
  session: null,
  profile: null,
  isAdmin: false,
  activeTab: 'my-programs',
  searchQuery: '',
  programs: [],
  accessRequests: [],
  certRequests: [],
  changeRequests: [],
  selectedProgramForJoin: null,
  selectedProgramForCert: null,
  activePreviewCert: null
};

function setAuthFeedback(message, isError = false) {
  const box = document.getElementById('authFeedback');
  if (!box) return;
  if (!message) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.className = `mb-4 px-4 py-3 rounded-2xl text-xs font-medium ${
    isError
      ? 'bg-red-50 text-red-800 border border-red-200'
      : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
  }`;
  box.textContent = message;
}

function switchAuthTab(tab) {
  setAuthFeedback('');
  const isUpdatePass = tab === 'update-password';
  document.getElementById('oauthWrap').hidden = isUpdatePass;
  document.getElementById('authTabs').hidden = isUpdatePass;

  document.getElementById('signInForm').hidden = tab !== 'signin';
  document.getElementById('signUpForm').hidden = tab !== 'signup';
  document.getElementById('resetForm').hidden = tab !== 'reset';
  document.getElementById('newPasswordForm').hidden = !isUpdatePass;

  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    const active = btn.dataset.authTab === tab;
    btn.className = `py-2 rounded-xl cursor-pointer ${
      active ? 'bg-white text-obsidian shadow-sm' : 'text-obsidian/65'
    }`;
  });

  const heading = document.getElementById('authHeading');
  if (heading) {
    heading.textContent =
      tab === 'signup'
        ? 'Crea tu Cuenta de Participante'
        : tab === 'reset'
          ? 'Recuperar Contraseña'
          : isUpdatePass
            ? 'Define tu Nueva Contraseña'
            : 'Ingresa a tu Panel';
  }
}

async function loadDashboardData() {
  if (!state.session?.user) return;
  const uid = state.session.user.id;
  state.profile = await getUserProfile(state.session.user);
  state.isAdmin = isAdminUser(state.profile, state.session.user);

  const [programs, accessReqs, certReqs, changeReqs] = await Promise.all([
    fetchPrograms({ includeHidden: state.isAdmin }),
    fetchAccessRequests({ userId: uid }),
    fetchCertificateRequests({ userId: uid }),
    fetchChangeRequests({ userId: uid })
  ]);

  state.programs = programs;
  state.accessRequests = accessReqs;
  state.certRequests = certReqs;
  state.changeRequests = changeReqs;
}

function syncPortalMui(overrides = {}) {
  window.dispatchEvent(
    new CustomEvent('fc-portal-mui-sync', {
      detail: {
        loggedIn: Boolean(state.session?.user),
        isAdmin: state.isAdmin,
        activeTab: state.activeTab,
        userName: state.profile?.full_name || 'Participante',
        userEmail: state.profile?.email || state.session?.user?.email || '',
        searchQuery: state.searchQuery,
        ...overrides
      }
    })
  );
}

function matchesPortalSearch(prog) {
  const q = (state.searchQuery || '').trim().toLowerCase();
  if (!q) return true;
  return [prog.title, prog.client_name, prog.version_folder, prog.description]
    .filter(Boolean)
    .some((s) => String(s).toLowerCase().includes(q));
}

function setDashTab(tab) {
  state.activeTab = tab;
  syncPortalMui({ activeTab: tab });
  renderDashboardTab();
}

function getAccessForProgram(program) {
  if (state.isAdmin) {
    return { status: 'approved', access_mode: 'facilitator', isDirectAdmin: true };
  }
  return (
    state.accessRequests.find(
      (r) =>
        r.program_id === program.id ||
        r.program_slug === program.slug ||
        r.programs?.slug === program.slug
    ) || null
  );
}

function getCertReqForProgram(program) {
  return (
    state.certRequests.find(
      (c) =>
        c.program_id === program.id ||
        c.program_slug === program.slug ||
        c.programs?.slug === program.slug
    ) || null
  );
}

function renderHeaderSummary() {
  syncPortalMui({ loggedIn: true, isAdmin: state.isAdmin, activeTab: state.activeTab });

  document.getElementById('userRoleBadge').textContent = state.isAdmin
    ? 'Administrador Master'
    : 'Participante Activo';
  document.getElementById('userEmailLabel').textContent = state.profile?.email || '';
  document.getElementById('userWelcomeTitle').textContent = state.profile?.full_name
    ? `Hola, ${state.profile.full_name}`
    : 'Bienvenido a tu Panel FeliCoach';

  const missing = getMissingProfileFields(state.profile, [
    'full_name',
    'document_id',
    'phone',
    'city',
    'profession'
  ]);
  const alertWrap = document.getElementById('profileAlertWrap');
  if (missing.length > 0) {
    const names = missing.map((m) => PROFILE_FIELD_LABELS[m]).join(', ');
    alertWrap.innerHTML = `
      <button type="button" id="completeProfileBannerBtn" class="w-full sm:w-auto text-left px-4 py-3 rounded-2xl bg-amber-50 border border-amber-300/70 text-amber-950 text-xs cursor-pointer hover:bg-amber-100/70 transition-colors">
        <strong class="block font-bold">Completa tu perfil para certificados</strong>
        <span class="text-amber-900/80">Falta: ${esc(names)} →</span>
      </button>
    `;
    document.getElementById('completeProfileBannerBtn')?.addEventListener('click', () => {
      setDashTab('profile');
    });
  } else {
    alertWrap.innerHTML = `
      <div class="px-4 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
        ✓ Perfil completo para certificados
      </div>
    `;
  }
  initAllLottieBadges();
}

function renderMyProgramsTab(host) {
  const myItems = state.programs
    .filter(matchesPortalSearch)
    .map((program) => ({ program, access: getAccessForProgram(program) }))
    .filter((x) => x.access);

  const activeAvailableCount = state.programs.filter(
    (p) => isProgramInActivePeriod(p) && !getAccessForProgram(p)
  ).length;

  host.innerHTML = `
    ${
      activeAvailableCount > 0
        ? `
      <div class="bg-obsidian text-alabaster rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-widest text-champagne">Convocatoria Activa Hoy</span>
          <h2 class="font-display font-bold text-lg sm:text-xl mt-0.5">Tienes ${activeAvailableCount} curso/taller disponible en este periodo</h2>
          <p class="text-xs sm:text-sm text-alabaster/75 mt-0.5">Solicita unirte a la lista de acceso para abrir el material interactivo.</p>
        </div>
        <button type="button" id="jumpAvailableBtn" class="px-5 py-2.5 rounded-full bg-vermilion text-white font-display font-bold text-xs shrink-0 cursor-pointer">
          Ver Disponibles (${activeAvailableCount}) →
        </button>
      </div>
    `
        : ''
    }

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="font-display font-bold text-lg text-obsidian">Mis Cursos y Talleres</h2>
        <span class="text-xs text-obsidian/55">${myItems.length} programa(s)</span>
      </div>

      ${
        myItems.length === 0
          ? `
        <div class="bg-white rounded-3xl border border-obsidian/10 p-8 text-center">
          <h3 class="font-display font-bold text-lg text-obsidian">Aún no estás asociado a un curso o taller</h3>
          <p class="text-xs sm:text-sm text-obsidian/65 mt-1 mb-5">Revisa los cursos y talleres disponibles en estas fechas y solicita tu acceso.</p>
          <button type="button" id="emptyGoAvailableBtn" class="px-5 py-2.5 rounded-full bg-obsidian text-alabaster font-display font-bold text-xs cursor-pointer">
            Explorar Cursos Disponibles →
          </button>
        </div>
      `
          : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${myItems
            .map(({ program, access }) => {
              const status = access.status;
              const badgeHtml =
                status === 'approved'
                  ? '<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">Acceso Aprobado ✓</span>'
                  : status === 'pending'
                    ? '<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">Pendiente de Aprobación</span>'
                    : '<span class="px-2.5 py-1 rounded-full bg-red-100 text-red-900 text-[11px] font-bold">Acceso No Activo</span>';

              return `
                <article class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
                  <div>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-[11px] font-bold uppercase tracking-wider text-vermilion">
                        ${program.kind === 'workshop' ? 'Taller Corporativo' : 'Curso Personalizado'} · ${esc(program.client_name)} (${esc(program.version_folder)})
                      </span>
                      ${badgeHtml}
                    </div>
                    <h3 class="font-display font-bold text-lg text-obsidian mt-2">${esc(program.title)}</h3>
                    <p class="text-xs sm:text-sm text-obsidian/70 mt-1.5 leading-relaxed">${esc(program.description || program.subtitle)}</p>
                    <p class="text-xs text-obsidian/55 mt-3">
                      Periodo: <strong>${formatDateShort(program.start_date)}</strong> al <strong>${formatDateShort(program.end_date)}</strong> · ${program.duration_hours}h
                    </p>
                  </div>

                  <div class="pt-3 border-t border-obsidian/10 flex flex-wrap items-center gap-2">
                    ${
                      status === 'approved'
                        ? `
                      <a href="${esc(program.content_path || '#')}" class="px-4 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors">
                        ${program.kind === 'workshop' ? 'Abrir Workbook / Taller →' : 'Entrar al Curso →'}
                      </a>
                      ${
                        program.presentation_path
                          ? `<a href="${esc(program.presentation_path)}" class="px-4 py-2.5 rounded-full border border-obsidian/15 hover:border-obsidian text-obsidian font-display font-bold text-xs transition-colors">Presentación (Slides)</a>`
                          : ''
                      }
                    `
                        : `<span class="text-xs text-obsidian/60">El Administrador Master habilitará tu ingreso al aprobar tu solicitud.</span>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `
      }
    </section>
  `;

  document.getElementById('jumpAvailableBtn')?.addEventListener('click', () => setDashTab('available'));
  document.getElementById('emptyGoAvailableBtn')?.addEventListener('click', () => setDashTab('available'));
}

function openJoinDialog(program) {
  state.selectedProgramForJoin = program;
  document.getElementById('joinProgramSummary').innerHTML = `
    <p class="font-bold text-obsidian text-sm">${esc(program.title)}</p>
    <p class="text-obsidian/70">${program.kind === 'workshop' ? 'Taller' : 'Curso'} · ${esc(program.client_name)} · Versión <strong>${esc(program.version_folder)}</strong></p>
    <p class="text-obsidian/60">Vigencia: ${formatDateShort(program.start_date)} — ${formatDateShort(program.end_date)}</p>
  `;
  document.getElementById('joinNote').value = '';
  openModal(document.getElementById('joinProgramDialog'));
}

function renderAvailableTab(host) {
  const activePrograms = state.programs.filter((p) => isProgramInActivePeriod(p) && matchesPortalSearch(p));

  host.innerHTML = `
    <!-- Buscador por Código Corporativo Privado -->
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div class="flex-1">
          <label for="accessCodeInput" class="block text-xs font-bold uppercase tracking-wider text-obsidian/70 mb-1">
            ¿Tienes un código de taller o cohorte privada?
          </label>
          <input id="accessCodeInput" type="text" placeholder="Ej. STARMEDICA-09DIC" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm uppercase" />
        </div>
        <button id="applyCodeBtn" type="button" class="px-5 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
          Validar Código →
        </button>
      </div>
    </section>

    <section class="space-y-4">
      <div>
        <h2 class="font-display font-bold text-lg text-obsidian">Cursos y Talleres Disponibles en Este Periodo</h2>
        <p class="text-xs text-obsidian/60">Selecciona el curso o taller activo en estas fechas para solicitar tu acceso a la lista oficial.</p>
      </div>

      ${
        activePrograms.length === 0
          ? `<div class="bg-white rounded-3xl border border-obsidian/10 p-8 text-center text-sm text-obsidian/65">No hay convocatorias públicas abiertas hoy. Si tienes un código corporativo, ingrésalo arriba.</div>`
          : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${activePrograms
            .map((program) => {
              const access = getAccessForProgram(program);
              return `
                <article class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
                  <div>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="px-2.5 py-1 rounded-full bg-champagne/40 text-obsidian text-[11px] font-bold">
                        ${program.kind === 'workshop' ? 'Taller Activo' : 'Curso Activo'} · ${esc(program.version_folder)}
                      </span>
                      <span class="text-xs font-semibold text-obsidian/55">${program.duration_hours}h ${program.has_certificate ? '· Certificable' : ''}</span>
                    </div>
                    <h3 class="font-display font-bold text-lg text-obsidian mt-2.5">${esc(program.title)}</h3>
                    <p class="text-xs text-vermilion font-semibold mt-0.5">Organización / Aliado: ${esc(program.client_name)}</p>
                    <p class="text-xs sm:text-sm text-obsidian/70 mt-2 leading-relaxed">${esc(program.description)}</p>
                    <p class="text-xs text-obsidian/55 mt-3">
                      Fechas activas: <strong>${formatDateShort(program.start_date)}</strong> a <strong>${formatDateShort(program.end_date)}</strong>
                    </p>
                  </div>

                  <div class="pt-3 border-t border-obsidian/10 flex items-center justify-between gap-2">
                    ${
                      access?.status === 'approved'
                        ? `<a href="${esc(program.content_path)}" class="px-4 py-2.5 rounded-full bg-emerald-700 text-white font-display font-bold text-xs">Acceso Aprobado · Entrar →</a>`
                        : access?.status === 'pending'
                          ? `<span class="px-4 py-2 rounded-full bg-amber-100 text-amber-900 font-bold text-xs">Solicitud enviada (En revisión)</span>`
                          : `<button type="button" data-join-prog="${esc(program.id)}" class="px-4 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">Solicitar Unirme al ${program.kind === 'workshop' ? 'Taller' : 'Curso'} →</button>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `
      }
    </section>
  `;

  host.querySelectorAll('[data-join-prog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prog = state.programs.find((p) => p.id === btn.dataset.joinProg);
      if (prog) openJoinDialog(prog);
    });
  });

  document.getElementById('applyCodeBtn')?.addEventListener('click', async () => {
    const code = document.getElementById('accessCodeInput').value;
    const found = await findProgramByAccessCode(code);
    if (!found) {
      showToast('Código no encontrado. Verifica con tu facilitador.', 'error');
      return;
    }
    openJoinDialog(found);
  });
}

function openRequestCertModal(program) {
  const missing = getMissingProfileFields(state.profile, [
    'full_name',
    'document_id',
    'phone',
    'city',
    'profession'
  ]);
  if (missing.length > 0) {
    const names = missing.map((k) => PROFILE_FIELD_LABELS[k]).join(', ');
    showToast(`Completa primero en Mi Perfil: ${names}`, 'error');
    setDashTab('profile');
    return;
  }

  state.selectedProgramForCert = program;
  document.getElementById('reqCertSummary').innerHTML = `
    <p><strong>Programa:</strong> ${esc(program.title)} (${program.duration_hours} horas)</p>
    <p><strong>Nombre a certificar:</strong> ${esc(state.profile.full_name)}</p>
    <p><strong>Documento / ID:</strong> ${esc(state.profile.document_id)}</p>
    <p><strong>Profesión y Ciudad:</strong> ${esc(state.profile.profession)} · ${esc(state.profile.city)}</p>
  `;
  document.getElementById('reqCertNote').value = '';
  openModal(document.getElementById('requestCertDialog'));
}

async function openSignedCertificatePreview(certReq) {
  state.activePreviewCert = certReq;
  const dialog = document.getElementById('certPreviewDialog');
  openModal(dialog);
  const canvas = document.getElementById('userCertCanvas');
  const payload =
    certReq.snapshot_data && certReq.snapshot_data.recipient_name
      ? certReq.snapshot_data
      : await buildCertificateRenderPayload(certReq);
  await renderMultiDesignCertificate(canvas, payload);
  const verifyLink = document.getElementById('publicVerifyLink');
  if (verifyLink) {
    verifyLink.href = getVerifyUrl(certReq.certificate_code || '');
  }
}

function renderCertificatesTab(host) {
  const eligiblePrograms = state.programs.filter((p) => {
    const acc = getAccessForProgram(p);
    return acc?.status === 'approved' && p.has_certificate && matchesPortalSearch(p);
  });

  host.innerHTML = `
    <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 class="font-display font-bold text-lg text-obsidian">Gestión y Descarga de Certificados Oficiales</h2>
        <p class="text-xs text-obsidian/65 mt-0.5">
          Puedes solicitar tu certificado durante el curso o <strong>hasta 1 semana (7 días) después de su fecha final</strong>, siempre que los datos de tu perfil estén completos.
        </p>
      </div>
      <button id="openChangeReqBtn" type="button" class="px-4 py-2.5 rounded-full border border-obsidian/20 hover:border-obsidian text-xs font-display font-bold shrink-0 cursor-pointer">
        Solicitar Cambio o Prórroga
      </button>
    </section>

    <section class="space-y-4">
      ${
        eligiblePrograms.length === 0
          ? `<div class="bg-white rounded-3xl border border-obsidian/10 p-8 text-center text-sm text-obsidian/65">Cuando tengas acceso aprobado en un curso o taller certificable, aparecerá aquí para gestionar tu certificado.</div>`
          : eligiblePrograms
              .map((program) => {
                const certReq = getCertReqForProgram(program);
                const win = getCertificateWindowState(program);

                let actionArea = '';
                if (certReq?.status === 'approved_signed') {
                  actionArea = `
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                        Firmado ✓ (${esc(certReq.certificate_code)})
                      </span>
                      <button type="button" data-view-cert="${esc(certReq.id)}" class="px-4 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
                        Ver y Descargar Certificado →
                      </button>
                    </div>
                  `;
                } else if (certReq?.status === 'pending') {
                  actionArea = `
                    <span class="px-3.5 py-2 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                      Solicitud enviada · Pendiente de firma del Administrador
                    </span>
                  `;
                } else if (certReq?.status === 'rejected') {
                  actionArea = `
                    <div class="space-y-2">
                      <p class="text-xs text-red-700 font-medium">Observación Admin: ${esc(certReq.admin_note || 'Revisa tus datos de perfil')}</p>
                      ${
                        win.canRequest
                          ? `<button type="button" data-req-cert="${esc(program.id)}" class="px-4 py-2 rounded-full bg-obsidian text-alabaster font-bold text-xs cursor-pointer">Reenviar Solicitud →</button>`
                          : ''
                      }
                    </div>
                  `;
                } else if (win.canRequest) {
                  actionArea = `
                    <button type="button" data-req-cert="${esc(program.id)}" class="px-4 py-2.5 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
                      Solicitar Certificado →
                    </button>
                  `;
                } else {
                  actionArea = `
                    <span class="px-3.5 py-2 rounded-full bg-obsidian/10 text-obsidian/70 text-xs font-semibold">
                      Plazo de 7 días finalizado
                    </span>
                  `;
                }

                return `
                  <article class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span class="text-[11px] font-bold uppercase tracking-wider text-vermilion">${esc(program.client_name)} · ${esc(program.version_folder)}</span>
                      <h3 class="font-display font-bold text-base sm:text-lg text-obsidian mt-0.5">${esc(program.title)}</h3>
                      <p class="text-xs text-obsidian/60 mt-1">${esc(win.reason)}</p>
                    </div>
                    <div class="shrink-0">${actionArea}</div>
                  </article>
                `;
              })
              .join('')
      }
    </section>

    ${
      state.changeRequests.length > 0
        ? `
      <section class="bg-white rounded-3xl border border-obsidian/10 p-5 sm:p-6 space-y-3">
        <h3 class="font-display font-bold text-base text-obsidian">Mis Solicitudes de Cambio o Soporte</h3>
        <div class="space-y-2">
          ${state.changeRequests
            .map(
              (chg) => `
            <div class="p-3.5 rounded-2xl bg-alabaster/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong class="text-obsidian">${esc(chg.subject)}</strong>
                <p class="text-obsidian/65 mt-0.5">${esc(chg.details)}</p>
                ${chg.admin_note ? `<p class="text-emerald-800 font-semibold mt-1">Respuesta Admin: ${esc(chg.admin_note)}</p>` : ''}
              </div>
              <span class="px-2.5 py-1 rounded-full font-bold ${
                chg.status === 'approved'
                  ? 'bg-emerald-100 text-emerald-900'
                  : chg.status === 'rejected'
                    ? 'bg-red-100 text-red-900'
                    : 'bg-amber-100 text-amber-900'
              }">${chg.status === 'approved' ? 'Resuelta' : chg.status === 'rejected' ? 'Rechazada' : 'En revisión'}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }
  `;

  document.getElementById('openChangeReqBtn')?.addEventListener('click', () => {
    openModal(document.getElementById('changeReqDialog'));
  });

  host.querySelectorAll('[data-req-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prog = state.programs.find((p) => p.id === btn.dataset.reqCert);
      if (prog) openRequestCertModal(prog);
    });
  });

  host.querySelectorAll('[data-view-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cert = state.certRequests.find((c) => c.id === btn.dataset.viewCert);
      if (cert) openSignedCertificatePreview(cert);
    });
  });
}

function renderProfileTab(host) {
  const p = state.profile || {};
  host.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form id="profileForm" class="lg:col-span-2 bg-white rounded-3xl border border-obsidian/10 p-6 sm:p-7 shadow-sm space-y-4">
        <div>
          <h2 class="font-display font-bold text-lg text-obsidian">Información de Mi Perfil Oficial</h2>
          <p class="text-xs text-obsidian/60 mt-0.5">Estos datos son los que se validan e imprimen al aprobarse tu certificado.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="sm:col-span-2">
            <label for="pf-name" class="block text-xs font-semibold text-obsidian/75 mb-1">Nombre completo *</label>
            <input id="pf-name" name="full_name" type="text" required value="${esc(p.full_name)}" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
          </div>
          <div>
            <label for="pf-doc" class="block text-xs font-semibold text-obsidian/75 mb-1">Documento / Cédula *</label>
            <input id="pf-doc" name="document_id" type="text" required value="${esc(p.document_id)}" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
          </div>
          <div>
            <label for="pf-phone" class="block text-xs font-semibold text-obsidian/75 mb-1">Teléfono / WhatsApp *</label>
            <input id="pf-phone" name="phone" type="tel" required value="${esc(p.phone)}" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
          </div>
          <div>
            <label for="pf-city" class="block text-xs font-semibold text-obsidian/75 mb-1">Ciudad donde vives *</label>
            <input id="pf-city" name="city" type="text" required value="${esc(p.city)}" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
          </div>
          <div>
            <label for="pf-prof" class="block text-xs font-semibold text-obsidian/75 mb-1">Profesión o Cargo *</label>
            <input id="pf-prof" name="profession" type="text" required value="${esc(p.profession)}" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label for="pf-company" class="block text-xs font-semibold text-obsidian/75 mb-1">Empresa / Organización</label>
            <input id="pf-company" name="company" type="text" value="${esc(p.company)}" placeholder="Ej. Starmedica" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
          </div>
        </div>

        <label class="inline-flex items-center gap-2 text-xs text-obsidian/75 cursor-pointer">
          <input type="checkbox" name="newsletter_subscribed" ${p.newsletter_subscribed !== false ? 'checked' : ''} class="accent-obsidian w-4 h-4" />
          <span>Recibir notificaciones de cursos activos y boletines ejecutivos de Carlos Molano</span>
        </label>

        <div class="pt-2">
          <button type="submit" class="px-6 py-3 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
            Guardar Datos de Mi Perfil →
          </button>
        </div>
      </form>

      <form id="changePasswordCardForm" class="bg-white rounded-3xl border border-obsidian/10 p-6 sm:p-7 shadow-sm space-y-4 h-fit">
        <div>
          <h3 class="font-display font-bold text-base text-obsidian">Seguridad de la Cuenta</h3>
          <p class="text-xs text-obsidian/60 mt-0.5">Actualiza tu contraseña de acceso directo.</p>
        </div>
        <div>
          <label for="cp-pass" class="block text-xs font-semibold text-obsidian/75 mb-1">Nueva contraseña</label>
          <input id="cp-pass" name="password" type="password" minlength="6" required placeholder="Mínimo 6 caracteres" class="w-full px-3.5 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 text-sm" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-full border border-obsidian/20 hover:bg-obsidian hover:text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
          Cambiar Contraseña
        </button>
      </form>
    </div>
  `;

  document.getElementById('profileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      state.profile = await saveUserProfile(state.session.user, {
        full_name: fd.get('full_name'),
        document_id: fd.get('document_id'),
        phone: fd.get('phone'),
        city: fd.get('city'),
        profession: fd.get('profession'),
        company: fd.get('company'),
        newsletter_subscribed: fd.get('newsletter_subscribed') === 'on'
      });
      renderHeaderSummary();
      showToast('Perfil actualizado correctamente ✓', 'success');
    } catch (err) {
      showToast(err.message || 'No se pudo actualizar el perfil.', 'error');
    }
  });

  document.getElementById('changePasswordCardForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await updateUserPassword(String(fd.get('password')));
      e.currentTarget.reset();
      showToast('Contraseña actualizada con éxito ✓', 'success');
    } catch (err) {
      showToast(err.message || 'Error al cambiar contraseña.', 'error');
    }
  });
}

function renderDashboardTab() {
  const host = document.getElementById('dashViewHost');
  if (!host) return;
  if (state.activeTab === 'available') renderAvailableTab(host);
  else if (state.activeTab === 'certificates') renderCertificatesTab(host);
  else if (state.activeTab === 'profile') renderProfileTab(host);
  else renderMyProgramsTab(host);
  animateListEntrance('#dashViewHost');
}

let renderSeq = 0;

async function renderAppView() {
  const seq = ++renderSeq;
  const params = new URLSearchParams(window.location.search);
  const isUpdatePasswordMode = params.get('mode') === 'update-password';

  if (isUpdatePasswordMode) {
    document.getElementById('authSection').hidden = false;
    document.getElementById('dashboardSection').hidden = true;
    syncPortalMui({ loggedIn: false, isAdmin: false });
    switchAuthTab('update-password');
    return;
  }

  if (!state.session?.user) {
    document.getElementById('authSection').hidden = false;
    document.getElementById('dashboardSection').hidden = true;
    syncPortalMui({ loggedIn: false, isAdmin: false });
    return;
  }

  await loadDashboardData();
  if (seq !== renderSeq) return;

  renderHeaderSummary();
  const requestedTab = params.get('tab');
  const requestedProgramSlug = params.get('program') || params.get('course');
  if (requestedProgramSlug) {
    const prog = state.programs.find(
      (p) => p.slug === requestedProgramSlug || p.slug.includes(requestedProgramSlug.split('-')[0])
    );
    if (prog && !getAccessForProgram(prog)) {
      setDashTab('available');
      document.getElementById('authSection').hidden = true;
      document.getElementById('dashboardSection').hidden = false;
      openJoinDialog(prog);
      return;
    }
  }
  if (requestedTab && ['my-programs', 'available', 'certificates', 'profile'].includes(requestedTab)) {
    setDashTab(requestedTab);
  } else {
    setDashTab(state.activeTab);
  }

  document.getElementById('authSection').hidden = true;
  document.getElementById('dashboardSection').hidden = false;
}

function bindStaticEvents() {
  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
  });

  document.querySelectorAll('[data-dash-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setDashTab(btn.dataset.dashTab));
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal(document.getElementById(btn.dataset.closeDialog));
    });
  });

  document.getElementById('googleAuthBtn')?.addEventListener('click', async () => {
    try {
      setAuthFeedback('Redirigiendo de forma segura a Google...');
      await signInWithGoogle();
    } catch (err) {
      setAuthFeedback(err.message || 'No fue posible conectar con Google OAuth.', true);
    }
  });

  document.getElementById('signInForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      setAuthFeedback('');
      const data = await signInWithEmail({
        email: String(fd.get('email')),
        password: String(fd.get('password'))
      });
      state.session = data.session;
      await renderAppView();
    } catch (err) {
      setAuthFeedback(err.message || 'Credenciales inválidas.', true);
    }
  });

  document.getElementById('signUpForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      setAuthFeedback('');
      const data = await signUpWithEmail({
        full_name: String(fd.get('full_name')),
        document_id: String(fd.get('document_id')),
        phone: String(fd.get('phone')),
        city: String(fd.get('city')),
        profession: String(fd.get('profession')),
        company: String(fd.get('company') || ''),
        email: String(fd.get('email')),
        password: String(fd.get('password'))
      });
      if (data.session) {
        state.session = data.session;
        showToast('¡Cuenta creada con éxito! Bienvenido.', 'success');
        await renderAppView();
      } else {
        setAuthFeedback('¡Cuenta registrada! Revisa tu bandeja de correo para confirmar tu acceso.');
      }
    } catch (err) {
      setAuthFeedback(err.message || 'No se pudo registrar la cuenta.', true);
    }
  });

  document.getElementById('resetForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await sendPasswordReset(String(fd.get('email')));
      setAuthFeedback('Enlace de recuperación enviado. Revisa tu correo electrónico.');
    } catch (err) {
      setAuthFeedback(err.message || 'No se pudo enviar el correo de recuperación.', true);
    }
  });

  document.getElementById('newPasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await updateUserPassword(String(fd.get('password')));
      window.history.replaceState({}, '', '/portal.html');
      showToast('Contraseña actualizada ✓', 'success');
      state.session = await getCurrentSession();
      await renderAppView();
    } catch (err) {
      setAuthFeedback(err.message || 'No se pudo actualizar la contraseña.', true);
    }
  });

  document.getElementById('signOutBtn')?.addEventListener('click', async () => {
    await signOutUser().catch(() => {});
    state.session = null;
    state.profile = null;
    await renderAppView();
  });

  // Solicitar Acceso a Curso/Taller
  document.getElementById('joinProgramForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.selectedProgramForJoin) return;
    try {
      await requestProgramAccess({
        user: state.session.user,
        profile: state.profile,
        program: state.selectedProgramForJoin,
        note: document.getElementById('joinNote').value
      });
      closeModal(document.getElementById('joinProgramDialog'));
      showToast('Solicitud enviada a la Lista de Control del Administrador ✓', 'success');
      await loadDashboardData();
      setDashTab('my-programs');
    } catch (err) {
      showToast(err.message || 'No se pudo enviar la solicitud.', 'error');
    }
  });

  // Solicitar Certificado (7 días)
  document.getElementById('requestCertForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.selectedProgramForCert) return;
    try {
      await requestProgramCertificate({
        user: state.session.user,
        profile: state.profile,
        program: state.selectedProgramForCert,
        note: document.getElementById('reqCertNote').value
      });
      closeModal(document.getElementById('requestCertDialog'));
      showToast('Solicitud de certificado enviada para revisión y firma ✓', 'success');
      await loadDashboardData();
      renderDashboardTab();
    } catch (err) {
      showToast(err.message || 'Error al solicitar certificado.', 'error');
    }
  });

  // Solicitar Cambio o Prórroga
  document.getElementById('changeReqForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await submitChangeRequest({
        user: state.session.user,
        profile: state.profile,
        requestType: document.getElementById('chgType').value,
        subject: document.getElementById('chgSubject').value,
        details: document.getElementById('chgDetails').value
      });
      e.currentTarget.reset();
      closeModal(document.getElementById('changeReqDialog'));
      showToast('Solicitud de cambio registrada ✓', 'success');
      await loadDashboardData();
      renderDashboardTab();
    } catch (err) {
      showToast(err.message || 'No se pudo enviar la solicitud.', 'error');
    }
  });

  // Descargas PNG HD y PDF
  document.getElementById('downloadPngBtn')?.addEventListener('click', () => {
    const code = state.activePreviewCert?.certificate_code || 'FELICOACH';
    downloadCanvasAsPng(document.getElementById('userCertCanvas'), code);
  });

  document.getElementById('downloadPdfBtn')?.addEventListener('click', () => {
    const title = state.activePreviewCert?.program_title || 'Certificado FeliCoach';
    printCanvasAsPdf(document.getElementById('userCertCanvas'), title);
  });
}

async function init() {
  window.__fcPortalSetTab = setDashTab;
  window.__fcPortalSearch = (q) => {
    state.searchQuery = q || '';
    renderDashboardTab();
  };
  window.__fcPortalSignOut = async () => {
    await signOutUser().catch(() => {});
    state.session = null;
    state.profile = null;
    await renderAppView();
  };

  mountThreeHeroCanvas(document.getElementById('portalThreeBackdrop'), { subtle: true });
  initAllLottieBadges();
  bindStaticEvents();
  state.session = await getCurrentSession().catch(() => null);

  onAuthChange(async (event, session) => {
    state.session = session;
    if (event === 'PASSWORD_RECOVERY') {
      document.getElementById('authSection').hidden = false;
      document.getElementById('dashboardSection').hidden = true;
      switchAuthTab('update-password');
      return;
    }
    await renderAppView();
  });

  await renderAppView();
}

init();
