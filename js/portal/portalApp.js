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
  getLinkedIdentities,
  linkSocialIdentity,
  saveSocialConnections,
  inspectOAuthCallback,
  cleanOAuthUrlParams,
  consumeOAuthRedirectTarget,
  PROFILE_FIELD_LABELS
} from './authService.js';
import { initGlobalTheme } from '/js/shared/themeEngine.js';
import {
  DELIVERY_MODE_META,
  fetchPrograms,
  getProgramDeliveryMode,
  isProgramInActivePeriod,
  isProgramContentVisibleToMember,
  isSelectOrWorkshopProgram,
  getCertificateWindowState,
  fetchAccessRequests,
  requestProgramAccess,
  createProgramOrder,
  findProgramByAccessCode,
  fetchCertificateRequests,
  requestProgramCertificate,
  buildCertificateRenderPayload,
  fetchChangeRequests,
  submitChangeRequest
} from '/js/shared/lmsService.js';
import {
  renderMultiDesignCertificate,
  downloadCanvasAsPdf,
  downloadCanvasAsPng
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
  box.className = `mb-4 px-4 py-3 rounded-2xl text-xs font-medium ${isError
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
    btn.className = `py-2 rounded-xl cursor-pointer ${active ? 'bg-white text-obsidian shadow-sm' : 'text-obsidian/65'
      }`;
  });

  const heading = document.getElementById('authHeading');
  if (heading) {
    heading.textContent =
      tab === 'signup'
        ? 'Crear Cuenta Nueva'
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
  const missing = state.profile
    ? getMissingProfileFields(state.profile, ['full_name', 'document_id', 'phone', 'city', 'profession'])
    : [];
  const detail = {
    loggedIn: Boolean(state.session?.user),
    isAdmin: state.isAdmin,
    activeTab: state.activeTab,
    userName: state.profile?.full_name || 'Participante',
    userEmail: state.profile?.email || state.session?.user?.email || '',
    searchQuery: state.searchQuery,
    missingProfileCount: missing.length,
    ...overrides
  };
  window.__fcPortalLastMuiState = detail;
  window.dispatchEvent(new CustomEvent('fc-portal-mui-sync', { detail }));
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
  const completedCount = 5 - missing.length;
  const completePct = Math.round((completedCount / 5) * 100);
  const alertWrap = document.getElementById('profileAlertWrap');
  const existingNotice = document.getElementById('fcProfileNoticeBanner');
  if (existingNotice) existingNotice.remove();

  if (missing.length > 0) {
    const names = missing.map((m) => PROFILE_FIELD_LABELS[m]).join(', ');
    alertWrap.innerHTML = `
      <button type="button" id="completeProfileBannerBtn" class="fc-profile-alert-pulse w-full sm:w-auto text-left px-4 py-3 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-950 text-xs cursor-pointer hover:bg-amber-100 transition-colors shadow-md">
        <strong class="block font-bold">⚠ Perfil ${completePct}% · Faltan datos</strong>
        <span class="text-amber-900/85">Completa: ${esc(names)} →</span>
      </button>
    `;
    document.getElementById('completeProfileBannerBtn')?.addEventListener('click', () => {
      setDashTab('profile');
    });

    const dashHost = document.getElementById('dashViewHost');
    if (dashHost?.parentElement) {
      const notice = document.createElement('div');
      notice.id = 'fcProfileNoticeBanner';
      notice.className = 'rounded-3xl bg-amber-50 border-2 border-amber-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md fc-profile-alert-pulse';
      notice.innerHTML = `
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">Anuncio Importante</span>
            <span class="text-xs font-bold text-amber-950">Tu perfil está al ${completePct}%</span>
          </div>
          <p class="text-xs sm:text-sm text-amber-950 font-medium">
            Es obligatorio completar todos tus datos (<strong>${esc(names)}</strong>) para habilitar tus accesos, seguimiento personalizado y certificados oficiales.
          </p>
        </div>
        <button type="button" id="btnGoFillProfileNow" class="shadcn-btn bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold rounded-full px-5 py-2.5 text-xs shrink-0 shadow cursor-pointer">
          Completar Mi Perfil Ahora →
        </button>
      `;
      dashHost.parentElement.insertBefore(notice, dashHost);
      notice.querySelector('#btnGoFillProfileNow')?.addEventListener('click', () => setDashTab('profile'));
    }

    if (!sessionStorage.getItem('fc_profile_reminded') && state.activeTab !== 'profile') {
      sessionStorage.setItem('fc_profile_reminded', '1');
      showToast(`Anuncio: completa tu perfil (${names}) para habilitar certificados.`, 'error');
    }
  } else {
    alertWrap.innerHTML = `
      <div class="px-4 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
        ✓ Perfil 100% completo y verificado
      </div>
    `;
  }
  initAllLottieBadges();
}

function infoTip(text, toneClass = 'text-obsidian/65') {
  const clean = String(text || '').trim();
  if (!clean) return '';
  return `
    <span class="fc-info-wrap ${toneClass}">
      <button type="button" class="fc-info-btn" aria-label="Ver detalles">i</button>
      <span class="fc-info-pop">${esc(clean)}</span>
    </span>
  `;
}

function renderMyProgramsTab(host) {
  const allMy = state.programs
    .map((program) => ({ program, access: getAccessForProgram(program) }))
    .filter((x) => x.access);
  const myItems = allMy.filter(({ program }) => matchesPortalSearch(program));

  const approvedCount = allMy.filter((x) => x.access?.status === 'approved').length;
  const activeAvailableCount = state.programs.filter(
    (p) => isProgramInActivePeriod(p) && !getAccessForProgram(p)
  ).length;
  const signedCertsCount = state.certRequests.filter((c) => c.status === 'approved_signed').length;

  host.innerHTML = `
    <!-- KPIs Visuales con Iconos y Tooltips (i) -->
    <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="fc-portal-card shadcn-card p-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-obsidian text-white flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          </div>
          <div class="min-w-0">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-obsidian/55 truncate">Mis Programas</span>
            <strong class="font-display text-xl font-extrabold text-obsidian">${allMy.length}</strong>
          </div>
        </div>
        ${infoTip('Cursos y talleres donde solicitaste o tienes acceso activo.')}
      </div>

      <div class="fc-portal-card shadcn-card p-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <div class="min-w-0">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-obsidian/55 truncate">Activos</span>
            <strong class="font-display text-xl font-extrabold text-obsidian">${approvedCount}</strong>
          </div>
        </div>
        ${infoTip('Programas aprobados con aula, sesiones y cuestionarios habilitados.')}
      </div>

      <button type="button" id="kpiGoAvailable" class="fc-portal-card shadcn-card p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-vermilion/50">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-vermilion text-white flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          </div>
          <div class="min-w-0">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-obsidian/55 truncate">Disponibles</span>
            <strong class="font-display text-xl font-extrabold text-vermilion">${activeAvailableCount}</strong>
          </div>
        </div>
        ${infoTip('Convocatorias abiertas hoy. Haz clic para explorar e inscribirte.')}
      </button>

      <button type="button" id="kpiGoCerts" class="fc-portal-card shadcn-card p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-obsidian/40">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl bg-champagne text-obsidian flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
          </div>
          <div class="min-w-0">
            <span class="block text-[11px] font-bold uppercase tracking-wider text-obsidian/55 truncate">Certificados</span>
            <strong class="font-display text-xl font-extrabold text-obsidian">${signedCertsCount}</strong>
          </div>
        </div>
        ${infoTip('Certificados oficiales firmados listos para descargar en PDF.')}
      </button>
    </section>

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h2 class="font-display font-bold text-lg text-obsidian">Mis Cursos y Talleres</h2>
          ${infoTip('Tus programas asociados permanecen aquí con acceso a sesiones y material.')}
        </div>
        <span class="px-2.5 py-1 rounded-full bg-paper border border-border text-[11px] font-bold text-obsidian/65">${myItems.length}</span>
      </div>

      ${myItems.length === 0
      ? `
        <div class="fc-portal-card bg-white rounded-3xl border border-obsidian/10 p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-alabaster border border-obsidian/10 mx-auto flex items-center justify-center text-obsidian/60">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          </div>
          <h3 class="font-display font-bold text-base text-obsidian">Sin programas asociados aún</h3>
          <button type="button" id="emptyGoAvailableBtn" class="shadcn-btn shadcn-btn-primary rounded-full text-xs cursor-pointer">
            Explorar Disponibles (${activeAvailableCount}) →
          </button>
        </div>
      `
      : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          ${myItems
        .map(({ program, access }) => {
          const status = access.status;
          const isWorkshop = isSelectOrWorkshopProgram(program);
          const modeMeta = DELIVERY_MODE_META[getProgramDeliveryMode(program)];
          const kindTag = isWorkshop
            ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-obsidian/85 backdrop-blur text-champagne-light text-[10px] font-extrabold uppercase tracking-wider">🧩 ${esc(modeMeta.shortLabel)}</span>`
            : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-vermilion text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">🎓 ${esc(modeMeta.shortLabel)}</span>`;

          const badgeHtml =
            status === 'approved'
              ? '<span class="px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold shadow-sm">✓ Activo</span>'
              : status === 'pending'
                ? '<span class="px-2.5 py-1 rounded-full bg-amber-400 text-obsidian text-[10px] font-extrabold shadow-sm">⏳ Revisión</span>'
                : '<span class="px-2.5 py-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold shadow-sm">🔒 Inactivo</span>';

          const initials = String(program.client_name || 'FC')
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0] || '')
            .join('')
            .toUpperCase();

          return `
                <article class="group fc-portal-card bg-white rounded-3xl border border-obsidian/10 overflow-hidden shadow-sm flex flex-col justify-between">
                  <!-- Cabecera Visual con Figuras, Portada, Tag y Logo -->
                  <div>
                    <div class="relative h-32 bg-obsidian overflow-hidden">
                      <img src="${esc(program.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="${esc(program.title)}" class="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500" />
                      <div class="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/25 to-transparent"></div>
                      <!-- Figuras geométricas decorativas -->
                      <div class="absolute -right-6 -top-6 w-24 h-24 rounded-full border-2 border-white/15 pointer-events-none"></div>
                      <div class="absolute right-8 bottom-3 w-10 h-10 rounded-xl rotate-12 bg-champagne/20 backdrop-blur-sm pointer-events-none"></div>

                      <div class="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        ${kindTag}
                        ${badgeHtml}
                      </div>

                      <div class="absolute bottom-3 left-4 flex items-center gap-2.5">
                        <div class="w-9 h-9 rounded-xl bg-white text-obsidian font-display font-extrabold text-xs flex items-center justify-center shadow-md border border-white/60 shrink-0">
                          ${esc(initials)}
                        </div>
                        <span class="text-[11px] font-bold text-white/90 truncate max-w-[180px]">${esc(program.client_name)}</span>
                      </div>
                    </div>

                    <!-- Cuerpo Minimalista: Solo Título + Icono (i) + Chips -->
                    <div class="p-4 sm:p-5 space-y-3">
                      <div class="flex items-start justify-between gap-2">
                        <h3 class="font-display font-bold text-base text-obsidian leading-snug">${esc(program.title)}</h3>
                        ${infoTip(`${program.description || program.subtitle} (${formatDateShort(program.start_date)} — ${formatDateShort(program.end_date)})`)}
                      </div>
                      <div class="flex flex-wrap items-center gap-2 text-[11px] text-obsidian/65 font-semibold">
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-alabaster border border-obsidian/10">📅 ${formatDateShort(program.start_date)}</span>
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-alabaster border border-obsidian/10">⏱ ${program.duration_hours}h</span>
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-alabaster border border-obsidian/10">📚 ${(program.syllabus || []).length}</span>
                      </div>
                    </div>
                  </div>

                  <!-- Acciones con Iconos -->
                  <div class="px-4 sm:px-5 pb-4 pt-3 border-t border-obsidian/10 flex flex-wrap items-center justify-between gap-2">
                    ${status === 'approved' && isProgramContentVisibleToMember(program)
              ? `
                      <a href="/classroom.html?slug=${encodeURIComponent(program.slug)}" class="shadcn-btn shadcn-btn-primary rounded-full text-xs">
                        ${isWorkshop ? '✍ Ejercicios & Aula' : '▶ Aula Virtual'}
                      </a>
                      <div class="flex flex-wrap gap-1.5">
                        ${program.content_path && !program.content_path.includes('classroom.html')
                ? `<a href="${esc(program.content_path)}" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">
                                📖 ${isWorkshop ? 'Workbook' : 'Material'}
                              </a>`
                : ''
              }
                        ${program.presentation_path
                ? `<a href="${esc(program.presentation_path)}" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">🎞 Slides</a>`
                : ''
              }
                      </div>
                    `
              : status === 'approved'
                ? `<span class="text-xs text-obsidian/60">Finalizado</span>`
                : `<div class="flex items-center gap-2 text-xs text-obsidian/60">
                              <span>⏳ En espera</span>
                              ${infoTip('El Administrador Master habilitará tu ingreso en la lista de acceso.')}
                            </div>`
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

  document.getElementById('kpiGoAvailable')?.addEventListener('click', () => setDashTab('available'));
  document.getElementById('kpiGoCerts')?.addEventListener('click', () => setDashTab('certificates'));
  document.getElementById('emptyGoAvailableBtn')?.addEventListener('click', () => setDashTab('available'));
  animateListEntrance('#dashViewHost .fc-portal-card');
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
    <section class="fc-portal-card shadcn-card p-4 sm:p-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2 shrink-0">
          <span class="w-9 h-9 rounded-xl bg-obsidian text-white flex items-center justify-center">🔑</span>
          <span class="text-xs font-bold uppercase tracking-wider text-obsidian/75">Código Privado</span>
          ${infoTip('Ingresa el código entregado por tu empresa o facilitador (ej. STARMEDICA-09DIC).')}
        </div>
        <div class="flex-1 flex flex-col sm:flex-row gap-2">
          <input id="accessCodeInput" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Ej. 1209" class="shadcn-input font-mono flex-1" />
          <button id="applyCodeBtn" type="button" class="shadcn-btn shadcn-btn-primary rounded-full text-xs shrink-0">
            Validar →
          </button>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h2 class="font-display font-bold text-lg text-obsidian">Convocatorias Abiertas</h2>
          ${infoTip('Una vez inscrito y aprobado, la información de tu curso permanecerá disponible en tu panel.')}
        </div>
        <span class="px-2.5 py-1 rounded-full bg-paper border border-border text-[11px] font-bold text-obsidian/65">${activePrograms.length}</span>
      </div>

      ${activePrograms.length === 0
      ? `<div class="shadcn-card p-8 text-center text-sm text-obsidian/65">No hay convocatorias públicas abiertas hoy. Si tienes un código corporativo, ingrésalo arriba.</div>`
      : `
        <div class="space-y-5">
          ${activePrograms
        .map((program) => {
          const access = getAccessForProgram(program);
          const pricing = program.pricing_config || { billing_type: 'free', price_amount: 0, currency: 'USD' };
          const priceLabel =
            pricing.billing_type === 'free' || Number(pricing.price_amount || 0) === 0
              ? 'GRATIS (FREE)'
              : pricing.billing_type === 'subscription'
                ? `${pricing.currency || 'USD'} $${pricing.price_amount}/${pricing.billing_interval === 'year' ? 'año' : 'mes'}`
                : pricing.billing_type === 'corporate_code'
                  ? 'CONVENIO CORPORATIVO'
                  : `${pricing.currency || 'USD'} $${pricing.price_amount}`;

          return `
                <article class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-obsidian via-charcoal to-obsidian text-white border border-white/10 shadow-2xl grid grid-cols-1 lg:grid-cols-12">
                  <div class="lg:col-span-4 relative min-h-[200px] bg-obsidian overflow-hidden">
                    <img src="${esc(program.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="${esc(program.title)}" class="w-full h-full object-cover opacity-90" />
                    <div class="absolute inset-0 bg-gradient-to-t from-obsidian via-transparent to-transparent"></div>
                    <span class="absolute top-4 left-4 px-3 py-1 rounded-full bg-vermilion text-white text-[10px] font-bold uppercase tracking-wider">
                      Inscripciones Abiertas
                    </span>
                  </div>
                  <div class="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-4">
                    <div>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="px-3 py-1 rounded-full bg-white/10 text-champagne-light text-[11px] font-bold">
                          ${program.kind === 'workshop' ? 'Taller' : 'Curso'} · ${esc(program.version_folder)}
                        </span>
                        <div class="flex items-center gap-2">
                          <span class="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-xs font-bold">
                            ${esc(priceLabel)}
                          </span>
                          ${infoTip(program.description, 'text-white/80')}
                        </div>
                      </div>
                      <h3 class="font-display font-extrabold text-xl sm:text-2xl text-white mt-3">${esc(program.title)}</h3>
                      <div class="mt-3 flex flex-wrap gap-2 text-[11px] text-white/80">
                        <span class="px-2.5 py-1 rounded-lg bg-white/10">🏢 ${esc(program.client_name)}</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/10">📚 ${(program.syllabus || []).length} unidades</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/10">⏱ ${program.duration_hours}h</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/10">📅 ${formatDateShort(program.start_date)} — ${formatDateShort(program.end_date)}</span>
                      </div>
                    </div>

                    <div class="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <span class="text-xs text-white/60">${program.has_certificate ? '✓ Incluye Certificado Oficial PDF' : 'Sin certificado'}</span>
                      ${access?.status === 'approved'
              ? `<a href="/classroom.html?slug=${encodeURIComponent(program.slug)}" class="shadcn-btn bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs">Acceso Aprobado · Abrir Aula →</a>`
              : access?.status === 'pending'
                ? `<span class="px-4 py-2 rounded-full bg-amber-400/20 text-amber-200 font-bold text-xs">Solicitud en revisión</span>`
                : program.registration_open
                  ? `<button type="button" data-join-prog="${esc(program.id)}" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full text-xs">${pricing.billing_type === 'one_time' || pricing.billing_type === 'subscription' ? 'Registrarse y Activar →' : 'Registrarse →'}</button>`
                  : `<a href="https://wa.me/14695596166?text=${encodeURIComponent(`Hola Carlos, vengo desde Mi Portal y quiero más información sobre: ${program.title}.`)}" target="_blank" rel="noopener noreferrer" class="shadcn-btn bg-emerald-600 hover:bg-emerald-500 text-white rounded-full text-xs font-bold shadow-md">Más información (WhatsApp) →</a>`
            }
                    </div>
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

  animateListEntrance('#dashViewHost .fc-portal-card');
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
  const missingFields = getMissingProfileFields(state.profile, [
    'full_name',
    'document_id',
    'phone',
    'city',
    'profession'
  ]);
  const isProfileComplete = missingFields.length === 0;
  const eligiblePrograms = state.programs.filter((p) => {
    const acc = getAccessForProgram(p);
    return acc?.status === 'approved' && p.has_certificate && matchesPortalSearch(p);
  });

  host.innerHTML = `
    <section class="fc-portal-card bg-white rounded-3xl border border-obsidian/10 p-5 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-champagne text-obsidian flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
          </div>
          <div class="flex items-center gap-2">
            <h2 class="font-display font-bold text-lg text-obsidian">Certificados Oficiales · Paso a Paso</h2>
            ${infoTip('Para solicitar y descargar tu certificado oficial debes completar tu perfil al 100%, enviar la solicitud dentro de los 7 días posteriores al cierre y esperar la firma digital.')}
          </div>
        </div>
        <button id="openChangeReqBtn" type="button" class="shadcn-btn shadcn-btn-outline rounded-full text-xs shrink-0 cursor-pointer">
          Solicitar Cambio / Prórroga
        </button>
      </div>

      <!-- Paso a Paso Claro y Obligatorio -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div class="p-3.5 rounded-2xl border ${isProfileComplete ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}">
          <span class="font-bold uppercase tracking-wider text-[10px] ${isProfileComplete ? 'text-emerald-800' : 'text-amber-800'}">
            Paso 1 · ${isProfileComplete ? 'Perfil Completo ✓' : 'Perfil Incompleto ⚠'}
          </span>
          <strong class="block font-display text-sm text-obsidian mt-0.5">Datos Oficiales del Titular</strong>
          <p class="text-[11px] text-obsidian/70 mt-0.5">
            ${isProfileComplete
      ? 'Nombre, documento, teléfono, ciudad y profesión listos.'
      : `Faltan: ${missingFields.map((k) => PROFILE_FIELD_LABELS[k]).join(', ')}.`}
          </p>
          ${!isProfileComplete ? `<button type="button" id="certGoProfileBtn" class="mt-2 px-3 py-1 rounded-full bg-obsidian text-white font-bold text-[11px] cursor-pointer">Completar Mi Perfil →</button>` : ''}
        </div>
        <div class="p-3.5 rounded-2xl border border-obsidian/10 bg-alabaster/70">
          <span class="font-bold uppercase tracking-wider text-[10px] text-vermilion">Paso 2 · Ventana 7 Días</span>
          <strong class="block font-display text-sm text-obsidian mt-0.5">Solicitar Emisión</strong>
          <p class="text-[11px] text-obsidian/70 mt-0.5">Envía tu solicitud durante el curso o hasta 7 días después de su cierre.</p>
        </div>
        <div class="p-3.5 rounded-2xl border border-obsidian/10 bg-alabaster/70">
          <span class="font-bold uppercase tracking-wider text-[10px] text-obsidian/60">Paso 3 · Código Numérico</span>
          <strong class="block font-display text-sm text-obsidian mt-0.5">Firma y Descarga PDF</strong>
          <p class="text-[11px] text-obsidian/70 mt-0.5">Al aprobarse, descargas tu PDF con código numérico único verificable.</p>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      ${eligiblePrograms.length === 0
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
                      ${win.canRequest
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
                  <article class="fc-portal-card bg-white rounded-3xl border border-obsidian/10 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div class="flex items-start gap-3">
                      <div class="w-10 h-10 rounded-2xl bg-alabaster border border-obsidian/10 flex items-center justify-center shrink-0 text-obsidian">
                        🎓
                      </div>
                      <div>
                        <div class="flex items-center gap-2">
                          <span class="text-[11px] font-bold uppercase tracking-wider text-vermilion">${esc(program.client_name)} · ${esc(program.version_folder)}</span>
                          ${infoTip(win.reason)}
                        </div>
                        <h3 class="font-display font-bold text-base text-obsidian mt-0.5">${esc(program.title)}</h3>
                      </div>
                    </div>
                    <div class="shrink-0">${actionArea}</div>
                  </article>
                `;
        })
        .join('')
    }
    </section>

    ${state.changeRequests.length > 0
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
              <span class="px-2.5 py-1 rounded-full font-bold ${chg.status === 'approved'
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

  document.getElementById('certGoProfileBtn')?.addEventListener('click', () => setDashTab('profile'));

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

  animateListEntrance('#dashViewHost .fc-portal-card');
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
}

async function renderAccountTab(host) {
  const user = state.session?.user;
  const identities = await getLinkedIdentities(user);
  const meta = user?.user_metadata || {};
  const hasProvider = (prov) =>
    identities.some((id) => String(id.provider || '').toLowerCase().includes(prov)) ||
    (user?.app_metadata?.providers || []).some((p) => String(p).toLowerCase().includes(prov));

  const googleConnected = hasProvider('google');
  const linkedinConnected = hasProvider('linkedin') || Boolean(meta.linkedin_url);
  const facebookConnected = hasProvider('facebook') || Boolean(meta.facebook_url);

  host.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- 1. Seguridad y Cambio de Contraseña -->
      <section class="lg:col-span-5 fc-portal-card bg-white rounded-3xl border border-obsidian/10 p-6 shadow-sm space-y-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-obsidian text-white flex items-center justify-center shrink-0">🔒</div>
          <div>
            <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Seguridad de Cuenta</span>
            <h2 class="font-display font-bold text-lg text-obsidian">Cambiar Contraseña</h2>
          </div>
        </div>
        <p class="text-xs text-obsidian/65">Cuenta actual: <strong>${esc(user?.email || state.profile?.email || '')}</strong></p>

        <form id="accountPasswordForm" class="space-y-3 text-xs">
          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Nueva contraseña (mín. 6 caracteres)</label>
            <input name="password" type="password" minlength="6" required placeholder="••••••••" class="shadcn-input" />
          </div>
          <div>
            <label class="block font-semibold text-obsidian/75 mb-1">Confirmar nueva contraseña</label>
            <input name="confirm_password" type="password" minlength="6" required placeholder="••••••••" class="shadcn-input" />
          </div>
          <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs">
            Actualizar Contraseña →
          </button>
        </form>
      </section>

      <!-- 2. Conexiones de Identidad y Redes (Google, LinkedIn, Facebook) -->
      <section class="lg:col-span-7 fc-portal-card bg-white rounded-3xl border border-obsidian/10 p-6 shadow-sm space-y-5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-champagne text-obsidian flex items-center justify-center shrink-0">🔗</div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Conexiones Asociadas</span>
              <h2 class="font-display font-bold text-lg text-obsidian">Google, LinkedIn y Facebook</h2>
            </div>
          </div>
          ${infoTip('Vincula tus cuentas para iniciar sesión en 1 clic o asocia tus perfiles profesionales de LinkedIn y Facebook.')}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <!-- Google -->
          <div class="p-4 rounded-2xl border ${googleConnected ? 'border-emerald-300 bg-emerald-50/60' : 'border-obsidian/15 bg-alabaster/60'} flex flex-col justify-between gap-3">
            <div>
              <div class="flex items-center justify-between gap-2">
                <strong class="font-display text-sm text-obsidian">Google</strong>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${googleConnected ? 'bg-emerald-600 text-white' : 'bg-obsidian/10 text-obsidian/65'}">${googleConnected ? 'Conectada ✓' : 'Disponible'}</span>
              </div>
              <p class="text-[11px] text-obsidian/65 mt-1">Acceso rápido con tu cuenta Google.</p>
            </div>
            <button type="button" data-link-provider="google" class="shadcn-btn ${googleConnected ? 'shadcn-btn-outline' : 'shadcn-btn-primary'} rounded-full text-[11px] w-full cursor-pointer">
              ${googleConnected ? 'Re-vincular Google' : 'Conectar Google →'}
            </button>
          </div>

          <!-- LinkedIn -->
          <div class="p-4 rounded-2xl border ${linkedinConnected ? 'border-sky-300 bg-sky-50/60' : 'border-obsidian/15 bg-alabaster/60'} flex flex-col justify-between gap-3">
            <div>
              <div class="flex items-center justify-between gap-2">
                <strong class="font-display text-sm text-obsidian">LinkedIn</strong>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${linkedinConnected ? 'bg-sky-700 text-white' : 'bg-obsidian/10 text-obsidian/65'}">${linkedinConnected ? 'Asociada ✓' : 'Disponible'}</span>
              </div>
              <p class="text-[11px] text-obsidian/65 mt-1">Perfil profesional y acceso OIDC.</p>
            </div>
            <button type="button" data-link-provider="linkedin_oidc" class="shadcn-btn ${linkedinConnected ? 'shadcn-btn-outline' : 'shadcn-btn-primary'} rounded-full text-[11px] w-full cursor-pointer">
              ${linkedinConnected ? 'Vincular OAuth' : 'Conectar LinkedIn →'}
            </button>
          </div>

          <!-- Facebook -->
          <div class="p-4 rounded-2xl border ${facebookConnected ? 'border-blue-300 bg-blue-50/60' : 'border-obsidian/15 bg-alabaster/60'} flex flex-col justify-between gap-3">
            <div>
              <div class="flex items-center justify-between gap-2">
                <strong class="font-display text-sm text-obsidian">Facebook</strong>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${facebookConnected ? 'bg-blue-600 text-white' : 'bg-obsidian/10 text-obsidian/65'}">${facebookConnected ? 'Asociada ✓' : 'Disponible'}</span>
              </div>
              <p class="text-[11px] text-obsidian/65 mt-1">Asocia tu cuenta o perfil de Facebook.</p>
            </div>
            <button type="button" data-link-provider="facebook" class="shadcn-btn ${facebookConnected ? 'shadcn-btn-outline' : 'shadcn-btn-primary'} rounded-full text-[11px] w-full cursor-pointer">
              ${facebookConnected ? 'Vincular OAuth' : 'Conectar Facebook →'}
            </button>
          </div>
        </div>

        <!-- Asociación directa de enlaces LinkedIn / Facebook -->
        <form id="socialLinksForm" class="pt-4 border-t border-obsidian/10 space-y-3 text-xs">
          <strong class="block font-display text-xs uppercase tracking-wider text-obsidian/70">Enlaces Directos de Redes Asociadas</strong>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Perfil LinkedIn (URL o usuario)</label>
              <input name="linkedin_url" type="text" value="${esc(meta.linkedin_url || '')}" placeholder="https://linkedin.com/in/tu-perfil" class="shadcn-input" />
            </div>
            <div>
              <label class="block font-semibold text-obsidian/75 mb-1">Perfil Facebook (URL o usuario)</label>
              <input name="facebook_url" type="text" value="${esc(meta.facebook_url || '')}" placeholder="https://facebook.com/tu-usuario" class="shadcn-input" />
            </div>
          </div>
          <button type="submit" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full text-xs cursor-pointer">
            Guardar Conexiones Sociales →
          </button>
        </form>
      </section>
    </div>
  `;

  document.getElementById('accountPasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const p1 = String(fd.get('password') || '');
    const p2 = String(fd.get('confirm_password') || '');
    if (p1 !== p2) {
      showToast('Las contraseñas no coinciden.', 'error');
      return;
    }
    try {
      await updateUserPassword(p1);
      e.currentTarget.reset();
      showToast('Contraseña actualizada con éxito ✓', 'success');
    } catch (err) {
      showToast(err.message || 'No se pudo actualizar la contraseña.', 'error');
    }
  });

  host.querySelectorAll('[data-link-provider]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const provider = btn.dataset.linkProvider;
      try {
        showToast(`Conectando con ${provider}...`, 'info');
        await linkSocialIdentity(provider);
      } catch (err) {
        showToast(
          err.message || `Activa el proveedor ${provider} en Supabase Auth o guarda tu enlace abajo.`,
          'error'
        );
      }
    });
  });

  document.getElementById('socialLinksForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const updatedUser = await saveSocialConnections(user, {
        linkedin_url: fd.get('linkedin_url'),
        facebook_url: fd.get('facebook_url')
      });
      if (updatedUser && state.session) state.session.user = updatedUser;
      showToast('Conexiones de LinkedIn y Facebook guardadas ✓', 'success');
      renderAccountTab(host);
    } catch (err) {
      showToast(err.message || 'No se pudieron guardar las conexiones.', 'error');
    }
  });

  animateListEntrance('#dashViewHost .fc-portal-card');
}

function renderDashboardTab() {
  const host = document.getElementById('dashViewHost');
  if (!host) return;
  if (state.activeTab === 'available') renderAvailableTab(host);
  else if (state.activeTab === 'certificates') renderCertificatesTab(host);
  else if (state.activeTab === 'profile') renderProfileTab(host);
  else if (state.activeTab === 'account') renderAccountTab(host);
  else renderMyProgramsTab(host);
  animateListEntrance('#dashViewHost');
}

let renderSeq = 0;

async function renderAppView() {
  const seq = ++renderSeq;
  const params = new URLSearchParams(window.location.search);
  const isUpdatePasswordMode = params.get('mode') === 'update-password';
  const paramCode = params.get('code');
  if (paramCode) {
    try {
      sessionStorage.setItem('fc_pending_code', paramCode.trim());
    } catch {
      // ignore
    }
  }

  if (isUpdatePasswordMode) {
    document.getElementById('authSection').hidden = false;
    document.getElementById('dashboardSection').hidden = true;
    syncPortalMui({ loggedIn: false, isAdmin: false });
    switchAuthTab('update-password');
    document.getElementById('portalBootLoader')?.remove();
    return;
  }

  if (!state.session?.user) {
    document.getElementById('authSection').hidden = false;
    document.getElementById('dashboardSection').hidden = true;
    syncPortalMui({ loggedIn: false, isAdmin: false });
    const banner = document.getElementById('authProgramBanner');
    const pendingCodeForBanner = paramCode || (() => { try { return sessionStorage.getItem('fc_pending_code'); } catch { return ''; } })();
    if (banner && pendingCodeForBanner) {
      const targetProg = await findProgramByAccessCode(pendingCodeForBanner);
      if (targetProg) {
        banner.hidden = false;
        banner.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-widest text-champagne-light block">Registro Directo (Código ${esc(targetProg.access_code)})</span><strong class="block text-sm">${esc(targetProg.title)}</strong>`;
      }
    } else if (banner) {
      banner.hidden = true;
    }
    if (params.get('mode') === 'signup' || paramCode) {
      switchAuthTab('signup');
    }
    return;
  }

  syncPortalMui({
    loggedIn: true,
    userName:
      state.profile?.full_name ||
      state.session.user.user_metadata?.full_name ||
      state.session.user.user_metadata?.name ||
      state.session.user.email ||
      'Participante',
    userEmail: state.session.user.email || ''
  });

  await loadDashboardData();
  if (seq !== renderSeq) return;
  syncPortalMui({ loggedIn: true });

  renderHeaderSummary();
  const requestedTab = params.get('tab');
  let pendingCode = params.get('code');
  if (!pendingCode) {
    try {
      pendingCode = sessionStorage.getItem('fc_pending_code') || '';
    } catch {
      pendingCode = '';
    }
  }
  if (pendingCode) {
    const byCode = await findProgramByAccessCode(pendingCode);
    try {
      sessionStorage.removeItem('fc_pending_code');
    } catch {
      // ignore
    }
    if (byCode && !getAccessForProgram(byCode)) {
      await requestProgramAccess({
        user: state.session.user,
        profile: state.profile,
        program: byCode,
        note: `Registro directo vía código QR (${byCode.access_code})`
      });
      await createProgramOrder({
        user: state.session.user,
        program: byCode,
        paymentMethod: byCode.pricing_config?.billing_type === 'free' ? 'free' : 'qr_registration'
      });
      await loadDashboardData();
      setDashTab('my-programs');
      document.getElementById('authSection').hidden = true;
      document.getElementById('dashboardSection').hidden = false;
      showToast(`¡Inscripción enviada a ${byCode.title} (Código ${byCode.access_code}) ✓`, 'success');
      return;
    }
  }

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
      document.getElementById('portalBootLoader')?.remove();
      return;
    }
  }
  if (requestedTab && ['my-programs', 'available', 'certificates', 'profile', 'account'].includes(requestedTab)) {
    setDashTab(requestedTab);
  } else {
    setDashTab(state.activeTab);
  }

  document.getElementById('authSection').hidden = true;
  document.getElementById('dashboardSection').hidden = false;
  document.getElementById('portalBootLoader')?.remove();
}

function bindStaticEvents() {
  document.addEventListener('click', (e) => {
    const infoBtn = e.target.closest('.fc-info-btn');
    document.querySelectorAll('.fc-info-wrap[data-open="true"]').forEach((w) => {
      if (!infoBtn || !w.contains(infoBtn)) w.removeAttribute('data-open');
    });
    if (infoBtn) {
      const wrap = infoBtn.closest('.fc-info-wrap');
      if (wrap) {
        const isOpen = wrap.getAttribute('data-open') === 'true';
        wrap.setAttribute('data-open', isOpen ? 'false' : 'true');
      }
    }
  });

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
    await signOutUser().catch(() => { });
    state.session = null;
    state.profile = null;
    await renderAppView();
  });

  // Solicitar Acceso a Curso/Taller + Registrar Orden (Free o Pago/Suscripción)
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
      await createProgramOrder({
        user: state.session.user,
        program: state.selectedProgramForJoin,
        paymentMethod: state.selectedProgramForJoin.pricing_config?.billing_type === 'free' ? 'free' : 'portal_request'
      });
      closeModal(document.getElementById('joinProgramDialog'));
      showToast('Inscripción registrada en la Lista de Control del Administrador ✓', 'success');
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
    const code = state.activePreviewCert?.certificate_code || 'FELICOACH';
    downloadCanvasAsPdf(document.getElementById('userCertCanvas'), code);
    showToast(`Descargando Certificado-${code}.pdf ✓`, 'success');
  });
}

async function init() {
  initGlobalTheme();
  window.__fcPortalSetTab = setDashTab;
  window.__fcPortalSearch = (q) => {
    state.searchQuery = q || '';
    renderDashboardTab();
  };
  window.__fcPortalSignOut = async () => {
    await signOutUser().catch(() => { });
    state.session = null;
    state.profile = null;
    await renderAppView();
  };

  try {
    mountThreeHeroCanvas(document.getElementById('portalThreeBackdrop'), { subtle: true });
    initAllLottieBadges();
    bindStaticEvents();
    const oauthInfo = inspectOAuthCallback();
    state.session = await getCurrentSession().catch(() => null);

    if (oauthInfo.hasTokenHash || oauthInfo.hasRecoveryHash || oauthInfo.errorMessage) {
      cleanOAuthUrlParams();
      consumeOAuthRedirectTarget();
      if (oauthInfo.errorMessage) {
        setAuthFeedback(oauthInfo.errorMessage, true);
      }
      if (oauthInfo.hasRecoveryHash && !new URLSearchParams(window.location.search).get('mode')) {
        window.history.replaceState({}, '', '/portal.html?mode=update-password');
      }
    }

    onAuthChange(async (event, session) => {
      if (event === 'INITIAL_SESSION') return;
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
  } catch (err) {
    console.error('[FeliCoach Portal] Error inicializando:', err);
    const authSec = document.getElementById('authSection');
    if (authSec) authSec.hidden = false;
  } finally {
    document.getElementById('portalBootLoader')?.remove();
  }
}

init();
