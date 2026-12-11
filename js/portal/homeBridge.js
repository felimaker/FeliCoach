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
import { getPortalUrl } from './config.js';
import { openQrDialogForProgram, generateQrDataUrl, getProgramRegistrationUrl } from '../shared/qrHelper.js';
import { animateSectionScrollReveals, pulseSuccess } from './motionEffects.js';
import {
  mountThreeHeroCanvas,
  runAnimeHeroSequence,
  initAnimeScrollCounters,
  initAllLottieBadges,
  initGlobalScrollReveals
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

// 1. Renderizar Sección de Cursos Online en Landing (#homeCoursesGrid)
async function initHomeCourses() {
  const grid = document.getElementById('homeCoursesGrid');
  if (!grid) return;

  const courses = await fetchCourses();
  grid.innerHTML = courses.map(c => {
    const imgSrc = (c.cover_url.startsWith('http') || c.cover_url.startsWith('/'))
      ? c.cover_url
      : `${assetPrefix}${c.cover_url}`;
    return `
      <article data-motion-reveal class="bento-card bg-white rounded-[2rem] overflow-hidden border ${c.is_premium ? 'border-vermilion/40 ring-2 ring-champagne/40' : 'border-obsidian/10'} flex flex-col justify-between shadow-sm">
        <div>
          <div class="relative h-44 bg-charcoal overflow-hidden">
            <img src="${imgSrc}" alt="${c.title}" loading="lazy" decoding="async" class="w-full h-full object-cover opacity-90 hover:scale-105 transition-transform duration-500" />
            <span class="absolute top-3 left-3 px-3 py-1 rounded-full ${c.is_premium ? 'bg-vermilion text-white' : 'bg-obsidian/85 text-champagne'} backdrop-blur-md font-display text-[10px] font-bold uppercase tracking-wider">
              ${c.badge || 'Certificable'}
            </span>
          </div>
          <div class="p-6">
            <div class="text-[11px] font-display font-bold uppercase tracking-wider text-vermilion">${c.categoryLabel || c.category}</div>
            <h3 class="font-display font-bold text-lg sm:text-xl text-obsidian mt-1 leading-snug">${c.title}</h3>
            <p class="text-xs sm:text-sm text-obsidian/70 mt-2 leading-relaxed">${c.subtitle}</p>
          </div>
        </div>
        <div class="px-6 pb-6 pt-3 border-t border-obsidian/10 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            ${
              c.show_public_qr !== false && c.access_code
                ? `<button type="button" data-home-qr="${c.slug}" title="Proyectar QR de registro (${c.access_code})" class="w-12 h-12 rounded-xl border border-obsidian/15 bg-white p-1 shrink-0 hover:border-obsidian transition-colors cursor-pointer flex items-center justify-center">
                    <img data-home-qr-img="${c.slug}" alt="QR ${c.access_code}" class="w-full h-full object-contain" />
                  </button>`
                : ''
            }
            <div>
              <span class="block text-xs text-obsidian/65 font-semibold">${c.modules_count || (c.syllabus || []).length} ${t.modules} · ${c.duration_hours}h</span>
              ${c.show_public_qr !== false && c.access_code ? `<button type="button" data-home-qr="${c.slug}" class="text-[11px] font-bold text-vermilion hover:underline cursor-pointer">Proyectar QR (${c.access_code})</button>` : ''}
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${c.premium_url ? `<a href="${c.premium_url}" class="px-3.5 py-2 rounded-full border border-obsidian/20 hover:border-obsidian text-obsidian font-display font-bold text-xs transition-colors">Ver Currículo →</a>` : ''}
            <a href="/portal.html?code=${encodeURIComponent(c.access_code || '')}&program=${encodeURIComponent(c.slug)}&mode=signup" class="px-4 py-2 rounded-full bg-obsidian hover:bg-vermilion text-alabaster font-display font-bold text-xs transition-colors cursor-pointer">
              Registrarme (${c.access_code || 'Curso'}) →
            </a>
          </div>
        </div>
      </article>
    `;
  }).join('');

  courses.forEach(async c => {
    if (c.show_public_qr === false || !c.access_code) return;
    const img = grid.querySelector(`[data-home-qr-img="${c.slug}"]`);
    if (img) {
      img.src = await generateQrDataUrl(getProgramRegistrationUrl(c)).catch(() => '');
    }
  });

  grid.querySelectorAll('[data-home-qr]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.homeQr;
      const found = courses.find(x => x.slug === slug);
      if (found) openQrDialogForProgram(found);
    });
  });

  grid.querySelectorAll('[data-home-course]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.homeCourse;
      if (activeSession?.user) {
        window.location.href = getPortalUrl(`?course=${encodeURIComponent(slug)}&view=classroom`);
      } else {
        openAuthModal('signup', slug);
      }
    });
  });

  animateSectionScrollReveals('#homeCoursesGrid [data-motion-reveal]');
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
  const profile = await getUserProfile(session.user);
  const shortName = (profile?.full_name || session.user.email || '').split(' ')[0];
  btns.forEach(b => {
    b.textContent = shortName ? `${t.myPortal} · ${shortName}` : t.myPortal;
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
