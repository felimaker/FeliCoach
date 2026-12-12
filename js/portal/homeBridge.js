// ============================================================================
// FeliCoach Academy · Puente Modular para Landing Principal (index.html & /en/)
// Conecta: Modal Auth (Google + Email/Password + Recovery), Sección de Cursos,
//          Suscripción a Contenido en Supabase y Animaciones Motion.dev.
// ============================================================================
import {
  getCurrentSession,
  onAuthChange,
  signInWithGoogle,
  signUpWithEmail,
  signInWithEmail,
  sendPasswordReset,
  getUserProfile,
  inspectOAuthCallback,
  cleanOAuthUrlParams,
  consumeOAuthRedirectTarget
} from './authService.js';
import { fetchCourses, subscribeToContent } from './coursesService.js';
import { fetchPrograms } from '../shared/lmsService.js';
import { getPortalUrl } from './config.js';
import { openQrDialogForProgram, generateQrDataUrl, getProgramRegistrationUrl } from '../shared/qrHelper.js';
import { esc, safeUrl } from '../shared/dialogUtils.js';
import { animateSectionScrollReveals, pulseSuccess } from './motionEffects.js';
import {
  mountThreeHeroCanvas,
  runAnimeHeroSequence,
  initAnimeScrollCounters,
  initAllLottieBadges,
  initGlobalScrollReveals,
  initProInteractiveCards
} from '../shared/disruptiveMotion.js';
import { initGlobalTheme } from '../shared/themeEngine.js';

const isEn = document.documentElement.lang === 'en';
const assetPrefix = window.location.pathname.includes('/en/') ? '../' : '';

const t = isEn
  ? {
      myPortal: 'My Portal',
      enterAcademy: 'Academy / Sign In',
      modules: 'modules',
      enterCourse: 'Enter Course & Certificate →',
      subSuccess: 'Subscribed! Welcome to FeliCoach VIP updates.',
      redirectGoogle: 'Redirecting securely to Google...',
      accountCreatedConfirm: 'Account created! Check your email to confirm and access your portal.',
      resetSent: 'Recovery link sent! Check your email inbox.',
      show: 'Show',
      hide: 'Hide'
    }
  : {
      myPortal: 'Mi Portal',
      enterAcademy: 'Academia / Ingresar',
      modules: 'módulos',
      enterCourse: 'Entrar al Curso y Certificado →',
      subSuccess: '¡Suscripción activada! Recibirás contenido estratégico de Carlos Molano.',
      redirectGoogle: 'Redirigiendo de forma segura a Google...',
      accountCreatedConfirm: '¡Cuenta creada! Revisa tu correo para confirmarla y entrar a tu portal.',
      resetSent: 'Enlace enviado. Revisa tu bandeja de correo para restablecer tu contraseña.',
      show: 'Mostrar',
      hide: 'Ocultar'
    };

let activeSession = null;

const WA_SVG_ICON = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.05c-.24.68-1.39 1.29-1.93 1.37-.5.07-1.13.1-1.83-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.17 1.4Z"/></svg>';

// 1. Renderizar Sección de Cursos y Talleres en Landing (#homeCoursesGrid)
//    Solo muestra "Registrarse" si `registration_open === true` en Admin.
//    De lo contrario muestra "Más información" directo a WhatsApp.
async function initHomeCourses() {
  const grid = document.getElementById('homeCoursesGrid');
  if (!grid) return;

  let programs = [];
  try {
    programs = await fetchPrograms({ includeHidden: false });
  } catch {
    programs = [];
  }
  if (!programs.length) {
    programs = await fetchCourses().catch(() => []);
  }

  grid.innerHTML = programs.map((c, idx) => {
    const rawCover = c.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg';
    const resolvedRaw = (rawCover.startsWith('http') || rawCover.startsWith('/'))
      ? rawCover
      : `${assetPrefix}${rawCover}`;
    const imgSrc = safeUrl(resolvedRaw, { allowRelative: true }) || '/images/programs/cover-arquitectura-empresarial.jpg';
    const regOpen = c.registration_open === true;
    const isWorkshop = c.kind === 'workshop' || c.delivery_mode === 'select_workshop' || c.delivery_mode === 'select_corporate';
    const typeLabel = isWorkshop
      ? (isEn ? 'Workshop' : 'Taller')
      : (isEn ? 'Course' : 'Curso');
    const waText = encodeURIComponent(
      isEn
        ? `Hi Carlos, I'm on FeliCoach (${document.title}) and want more information about: ${c.title}.`
        : `Hola Carlos, vengo desde FeliCoach (Cursos y Talleres) y quiero más información sobre: ${c.title}.`
    );
    const waHref = `https://wa.me/14695596166?text=${waText}`;
    const rawDetail = c.presentation_path || c.content_path || c.premium_url || (c.slug ? `/taller.html?slug=${encodeURIComponent(c.slug)}` : '');
    const detailUrl = safeUrl(rawDetail, { allowRelative: true });
    const slideAttr = idx % 2 === 0 ? 'data-slide-left' : 'data-slide-right';

    return `
      <article ${slideAttr} data-motion-reveal class="pro-depth-card bento-card bg-white rounded-[2rem] overflow-hidden border ${c.is_flagship || c.is_premium ? 'border-vermilion/40 ring-2 ring-champagne/45' : 'border-obsidian/10'} flex flex-col justify-between">
        <div>
          <div class="relative h-48 bg-charcoal overflow-hidden">
            <img src="${esc(imgSrc)}" alt="${esc(c.title)}" loading="lazy" decoding="async" class="w-full h-full object-cover opacity-90 hover:scale-105 transition-transform duration-500" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20"></div>
            <span class="absolute top-3 left-3 px-3 py-1 rounded-full ${c.is_flagship || c.is_premium ? 'bg-vermilion text-white' : 'bg-obsidian/85 text-champagne'} backdrop-blur-md font-display text-[10px] font-bold uppercase tracking-wider shadow">
              ${esc(c.badge || `${typeLabel} · ${c.duration_hours || 8}h`)}
            </span>
            <span class="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-white/90 text-obsidian font-display text-[10px] font-bold">
              ${regOpen ? (isEn ? 'Open Registration' : 'Inscripción Abierta') : (isEn ? 'Info via WhatsApp' : 'Info vía WhatsApp')}
            </span>
          </div>
          <div class="p-6">
            <div class="text-[11px] font-display font-bold uppercase tracking-wider text-vermilion">${esc(c.categoryLabel || c.category || typeLabel)}</div>
            <h3 class="font-display font-bold text-lg sm:text-xl text-obsidian mt-1 leading-snug">${esc(c.title)}</h3>
            <p class="text-xs sm:text-sm text-obsidian/70 mt-2 leading-relaxed line-clamp-2">${esc(c.subtitle || c.description || '')}</p>
          </div>
        </div>
        <div class="px-6 pb-6 pt-3 border-t border-obsidian/10 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            ${
              regOpen && c.show_public_qr !== false && c.access_code
                ? `<button type="button" data-home-qr="${esc(c.slug)}" title="Proyectar QR de registro" class="w-11 h-11 rounded-xl border border-obsidian/15 bg-white p-1 shrink-0 hover:border-obsidian transition-colors cursor-pointer flex items-center justify-center">
                    <img data-home-qr-img="${esc(c.slug)}" alt="QR ${esc(c.access_code)}" class="w-full h-full object-contain" />
                  </button>`
                : ''
            }
            <div>
              <span class="block text-xs text-obsidian/65 font-semibold">${Number(c.modules_count || (c.syllabus || []).length || 4)} ${t.modules} · ${Number(c.duration_hours || 8)}h</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${detailUrl ? `<a href="${esc(detailUrl)}" class="inline-flex items-center justify-center whitespace-nowrap px-3.5 py-2 rounded-full border border-obsidian/20 hover:border-obsidian text-obsidian font-display font-bold text-xs transition-colors">${isEn ? '<span class="sm:hidden">Details</span><span class="hidden sm:inline">View Details</span>' : '<span class="sm:hidden">Detalles</span><span class="hidden sm:inline">Ver detalles</span>'}</a>` : ''}
            ${
              regOpen
                ? `<a href="/portal.html?code=${encodeURIComponent(c.access_code || '')}&program=${encodeURIComponent(c.slug)}&mode=signup" class="inline-flex items-center justify-center whitespace-nowrap px-4 py-2 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer shadow-md">
                    ${isEn ? 'Register' : 'Registrarse'}
                  </a>`
                : `<a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center whitespace-nowrap gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-xs transition-all shadow-md hover:shadow-lg cursor-pointer">
                    ${WA_SVG_ICON}
                    <span>${isEn ? '<span class="sm:hidden">WhatsApp</span><span class="hidden sm:inline">More Info</span>' : '<span class="sm:hidden">WhatsApp</span><span class="hidden sm:inline">Más información</span>'}</span>
                  </a>`
            }
          </div>
        </div>
      </article>
    `;
  }).join('');

  programs.forEach(async c => {
    if (c.registration_open !== true || c.show_public_qr === false || !c.access_code) return;
    const img = grid.querySelector(`[data-home-qr-img="${c.slug}"]`);
    if (img) {
      img.src = await generateQrDataUrl(getProgramRegistrationUrl(c)).catch(() => '');
    }
  });

  grid.querySelectorAll('[data-home-qr]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.homeQr;
      const found = programs.find(x => x.slug === slug);
      if (found) openQrDialogForProgram(found);
    });
  });

  animateSectionScrollReveals('#homeCoursesGrid [data-motion-reveal]');
  initProInteractiveCards();
}

// 2. Suscripción Directa a Contenido Estratégico (#homeSubForm)
function initHomeSubscription() {
  const form = document.getElementById('homeSubForm');
  const feedback = document.getElementById('homeSubFeedback');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('homeSubEmail');
    const topicSelect = document.getElementById('homeSubTopic');
    const btn = form.querySelector('button[type="submit"]');
    if (!emailInput) return;

    btn.disabled = true;
    try {
      const topics = topicSelect?.value ? [topicSelect.value] : ['negocios', 'ia', 'liderazgo'];
      await subscribeToContent({
        userId: activeSession?.user?.id || null,
        email: emailInput.value,
        topics
      });
      if (feedback) {
        feedback.textContent = t.subSuccess;
        feedback.classList.remove('hidden');
        pulseSuccess(feedback);
      }
      form.reset();
    } catch (err) {
      if (feedback) {
        feedback.textContent = err.message || 'Error';
        feedback.classList.remove('hidden');
      }
    } finally {
      btn.disabled = false;
    }
  });
}

// 3. Modal Nativo <dialog id="authDialog"> en Landing
const authDialog = document.getElementById('authDialog');
const modalAlert = document.getElementById('homeAuthAlert');
let pendingCourseSlug = '';

function setModalAlert(msg, isError = false) {
  if (!modalAlert) return;
  modalAlert.textContent = msg;
  modalAlert.className = `mb-4 p-3 rounded-xl text-xs font-medium border ${
    isError ? 'bg-vermilion/10 border-vermilion/30 text-vermilion' : 'bg-paper border-obsidian/15 text-obsidian'
  }`;
  modalAlert.classList.remove('hidden');
}

function switchModalTab(mode) {
  modalAlert?.classList.add('hidden');
  document.getElementById('homeFormSignIn')?.classList.toggle('hidden', mode !== 'signin');
  document.getElementById('homeFormSignUp')?.classList.toggle('hidden', mode !== 'signup');
  document.getElementById('homeFormForgot')?.classList.toggle('hidden', mode !== 'forgot');
  document.getElementById('homeModalTabs')?.classList.toggle('hidden', mode === 'forgot');

  document.querySelectorAll('[data-home-auth-tab]').forEach(btn => {
    const active = btn.dataset.homeAuthTab === mode;
    btn.className = `py-2 px-3 rounded-xl font-display font-bold text-xs transition-all cursor-pointer ${
      active ? 'bg-obsidian text-alabaster' : 'text-obsidian/70 hover:text-obsidian'
    }`;
  });
}

export function openAuthModal(mode = 'signin', courseSlug = '') {
  pendingCourseSlug = courseSlug;
  if (activeSession?.user) {
    window.location.href = getPortalUrl(courseSlug ? `?course=${courseSlug}&view=classroom` : '');
    return;
  }
  if (!authDialog) {
    window.location.href = getPortalUrl(`?mode=${mode}`);
    return;
  }
  switchModalTab(mode);
  authDialog.showModal();
}

window.openFeliAuth = openAuthModal;

function initHomeAuthModal() {
  if (!authDialog) return;

  document.querySelectorAll('[data-open-auth]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (activeSession?.user) {
        window.location.href = getPortalUrl();
        return;
      }
      e.preventDefault();
      openAuthModal(btn.dataset.openAuth || 'signin');
    });
  });

  document.querySelectorAll('[data-home-auth-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchModalTab(btn.dataset.homeAuthTab));
  });

  document.getElementById('homeBtnForgot')?.addEventListener('click', () => switchModalTab('forgot'));
  document.getElementById('homeBtnBackSignIn')?.addEventListener('click', () => switchModalTab('signin'));

  document.querySelectorAll('[data-home-toggle-pw]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById(btn.dataset.homeTogglePw);
      if (!inp) return;
      const isPw = inp.type === 'password';
      inp.type = isPw ? 'text' : 'password';
      btn.textContent = isPw ? t.hide : t.show;
    });
  });

  document.getElementById('homeBtnGoogle')?.addEventListener('click', async () => {
    try {
      setModalAlert(t.redirectGoogle);
      const target = getPortalUrl(pendingCourseSlug ? `?course=${pendingCourseSlug}&view=classroom` : '');
      await signInWithGoogle(target);
    } catch (err) {
      setModalAlert(err.message, true);
    }
  });

  document.getElementById('homeFormSignIn')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const email = document.getElementById('h-signin-email').value;
      const password = document.getElementById('h-signin-pw').value;
      await signInWithEmail({ email, password });
      window.location.href = getPortalUrl(pendingCourseSlug ? `?course=${pendingCourseSlug}&view=classroom` : '');
    } catch (err) {
      setModalAlert(err.message, true);
    }
  });

  document.getElementById('homeFormSignUp')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const full_name = document.getElementById('h-signup-name').value;
      const email = document.getElementById('h-signup-email').value;
      const phone = document.getElementById('h-signup-phone').value;
      const city = document.getElementById('h-signup-city').value;
      const profession = document.getElementById('h-signup-prof').value;
      const password = document.getElementById('h-signup-pw').value;

      const res = await signUpWithEmail({
        email,
        password,
        full_name,
        phone,
        city,
        profession
      });
      await subscribeToContent({ userId: res.user?.id || null, email, full_name });

      if (res.session) {
        window.location.href = getPortalUrl(pendingCourseSlug ? `?course=${pendingCourseSlug}&view=classroom` : '');
      } else {
        setModalAlert(t.accountCreatedConfirm);
      }
    } catch (err) {
      setModalAlert(err.message, true);
    }
  });

  document.getElementById('homeFormForgot')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const email = document.getElementById('h-forgot-email').value;
      await sendPasswordReset(email);
      setModalAlert(t.resetSent);
    } catch (err) {
      setModalAlert(err.message, true);
    }
  });
}

async function syncNavAuthButtons(session) {
  activeSession = session;
  const btns = document.querySelectorAll('[data-nav-portal-label]');
  if (!session?.user) {
    btns.forEach(b => { b.textContent = t.enterAcademy; });
    return;
  }
  await getUserProfile(session.user).catch(() => null);
  btns.forEach(b => {
    b.textContent = t.myPortal;
  });
}

async function handleHomeOAuthCallback() {
  const { hasTokenHash, hasRecoveryHash, errorMessage } = inspectOAuthCallback();
  if (!hasTokenHash && !hasRecoveryHash && !errorMessage) return false;

  if (errorMessage) {
    cleanOAuthUrlParams();
    openAuthModal('signin');
    setModalAlert(errorMessage, true);
    return false;
  }

  try {
    const session = await getCurrentSession();
    cleanOAuthUrlParams();

    if (hasRecoveryHash) {
      window.location.replace(getPortalUrl('?mode=update-password'));
      return true;
    }

    if (session?.user) {
      const target = consumeOAuthRedirectTarget(getPortalUrl());
      window.location.replace(target);
      return true;
    }
  } catch {
    cleanOAuthUrlParams();
  }
  return false;
}

async function bootHomeBridge() {
  initGlobalTheme();
  const redirected = await handleHomeOAuthCallback();
  if (redirected) return;

  // Iniciar Stack 4D: Three.js Hero WebGL + Anime.js + Lottie Web + Motion Scroll Reveals
  const heroSection = document.getElementById('top') || document.querySelector('main > section, section');
  if (heroSection) {
    if (getComputedStyle(heroSection).position === 'static') {
      heroSection.style.position = 'relative';
    }
    mountThreeHeroCanvas(heroSection, { subtle: false });
  }
  runAnimeHeroSequence('.hero-anim');
  initAnimeScrollCounters();
  initAllLottieBadges();
  initGlobalScrollReveals();

  initHomeCourses();
  initHomeSubscription();
  initHomeAuthModal();

  onAuthChange((_event, session) => {
    syncNavAuthButtons(session);
  });

  try {
    const session = await getCurrentSession();
    await syncNavAuthButtons(session);
  } catch {
    // Continúa en modo invitado
  }
}

bootHomeBridge();
