// ============================================================================
// FeliCoach Classroom Player — Navegador de Sesiones Programadas + Cuestionarios
// Evalúa: Lista de Acceso Aprobada, Fecha/Hora de Despliegue (Drip-Release),
//         Visibilidad durante inscripción, Vigencia (visible_until) y Quizzes.
// ============================================================================
import { getCurrentSession, getUserProfile, isAdminUser } from '/js/portal/authService.js';
import {
  fetchPrograms,
  checkProgramAccess,
  isProgramContentVisibleToMember,
  evaluateSessionAvailability,
  fetchQuizSubmissions,
  submitSessionQuiz
} from './lmsService.js';
import DOMPurify from 'dompurify';
import { esc, safeUrl, formatDateShort, showToast } from './dialogUtils.js';
import { animateListEntrance } from './disruptiveMotion.js';

function renderVideoEmbed(videoUrl, title) {
  const url = safeUrl(videoUrl, { allowRelative: true });
  if (!url) {
    return `
      <div class="rounded-xl border border-dashed border-obsidian/20 bg-alabaster/70 px-4 py-3 flex items-center justify-between gap-2 text-xs text-obsidian/65">
        <span>🎬 Video en producción · Se habilitará automáticamente al cargarse en el Content Hub.</span>
        <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">Próximamente</span>
      </div>
    `;
  }
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return `
      <div class="aspect-video rounded-xl overflow-hidden bg-black">
        <iframe src="https://www.youtube.com/embed/${esc(ytMatch[1])}" title="${esc(title)}" class="w-full h-full" allowfullscreen loading="lazy"></iframe>
      </div>
    `;
  }
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `
      <div class="aspect-video rounded-xl overflow-hidden bg-black">
        <iframe src="https://player.vimeo.com/video/${esc(vimeoMatch[1])}" title="${esc(title)}" class="w-full h-full" allowfullscreen loading="lazy"></iframe>
      </div>
    `;
  }
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) {
    return `<video controls class="w-full rounded-xl bg-black max-h-96" src="${esc(url)}"></video>`;
  }
  return `
    <a href="${esc(url)}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-primary rounded-full text-xs">
      ▶ Ver Microlección en Video →
    </a>
  `;
}

let activeSlug = '';
let activeSessionIdx = 0;

async function bootClassroom() {
  const root = document.getElementById('classroomRoot');
  const params = new URLSearchParams(window.location.search);
  activeSlug = params.get('slug') || 'taller-starmedica-09-diciembre';

  const authSession = await getCurrentSession().catch(() => null);
  if (!authSession?.user) {
    root.innerHTML = `
      <div class="max-w-lg mx-auto my-20 shadcn-card p-8 text-center">
        <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Aula Protegida</span>
        <h1 class="font-display font-bold text-2xl mt-2">Inicia sesión para ingresar</h1>
        <p class="text-sm text-obsidian/70 mt-2 mb-6">Accede con tu cuenta de FeliCoach Academy para abrir tus sesiones y cuestionarios.</p>
        <a href="/portal.html?program=${encodeURIComponent(activeSlug)}" class="shadcn-btn shadcn-btn-primary rounded-full">Ir a Mi Panel →</a>
      </div>
    `;
    return;
  }

  const profile = await getUserProfile(authSession.user);
  const admin = isAdminUser(profile, authSession.user);
  const access = await checkProgramAccess(authSession.user.id, activeSlug, admin);
  const programs = await fetchPrograms({ includeHidden: true });
  const program = programs.find((p) => p.slug === activeSlug) || programs[0];

  if (!program) {
    root.innerHTML = `<div class="max-w-lg mx-auto my-20 shadcn-card p-8 text-center">Programa no encontrado.</div>`;
    return;
  }

  if (!access.allowed) {
    root.innerHTML = `
      <div class="max-w-lg mx-auto my-20 shadcn-card p-8 text-center">
        <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Acceso Sujeto a Inscripción</span>
        <h1 class="font-display font-bold text-2xl mt-2">${esc(program.title)}</h1>
        <p class="text-sm text-obsidian/70 mt-2 mb-6">
          ${access.status === 'pending'
            ? 'Tu solicitud está pendiente de aprobación por el Administrador Master.'
            : 'Inscríbete desde tu Panel de Usuario para acceder al contenido de este programa.'}
        </p>
        <a href="/portal.html?program=${encodeURIComponent(program.slug)}" class="shadcn-btn shadcn-btn-primary rounded-full">Volver a Mi Panel →</a>
      </div>
    `;
    return;
  }

  if (!admin && !isProgramContentVisibleToMember(program)) {
    root.innerHTML = `
      <div class="max-w-lg mx-auto my-20 shadcn-card p-8 text-center">
        <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Periodo de Visualización Finalizado</span>
        <h1 class="font-display font-bold text-2xl mt-2">${esc(program.title)}</h1>
        <p class="text-sm text-obsidian/70 mt-2 mb-6">El acceso al material estuvo habilitado hasta ${formatDateShort(program.content_visible_until)}.</p>
        <a href="/portal.html" class="shadcn-btn shadcn-btn-primary rounded-full">Volver a Mi Panel →</a>
      </div>
    `;
    return;
  }

  let quizMap = await fetchQuizSubmissions(authSession.user.id, program.slug);
  const sessions = Array.isArray(program.syllabus) ? program.syllabus : [];

  const render = () => {
    const availabilities = sessions.map((s, idx) =>
      evaluateSessionAvailability(program, s, idx > 0 ? sessions[idx - 1] : null, quizMap, admin)
    );
    if (activeSessionIdx >= sessions.length) activeSessionIdx = 0;
    const current = sessions[activeSessionIdx];
    const currentAvail = availabilities[activeSessionIdx];
    const currentQuizSub = current ? quizMap[current.id] : null;

    root.innerHTML = `
      <header class="sticky top-0 z-30 bg-obsidian text-white border-b border-white/10">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <a href="${admin ? '/admin.html' : '/portal.html'}" class="text-xs font-bold text-champagne-light hover:underline shrink-0">
              ← ${admin ? 'Admin Master' : 'Mi Panel'}
            </a>
            <span class="text-white/25">|</span>
            <span class="text-xs sm:text-sm font-display font-bold truncate">${esc(program.title)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${
              program.content_path && !program.content_path.includes('classroom.html')
                ? `<a href="${esc(program.content_path)}" class="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold">Workbook →</a>`
                : ''
            }
            ${
              program.presentation_path
                ? `<a href="${esc(program.presentation_path)}" class="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold">Slides →</a>`
                : ''
            }
            <a href="/portal.html?tab=certificates" class="px-3.5 py-1.5 rounded-full bg-vermilion text-white text-xs font-bold">Certificado</a>
          </div>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <!-- Barra Superior de Progreso del Aula -->
        <section class="shadcn-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-obsidian text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
              ${activeSessionIdx + 1}/${sessions.length || 1}
            </div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Progreso del Aula</span>
              <strong class="block font-display text-sm text-obsidian">
                ${availabilities.filter((a) => a.unlocked).length} de ${sessions.length} sesiones habilitadas
              </strong>
            </div>
          </div>
          <div class="w-full sm:w-64 h-2.5 rounded-full bg-obsidian/10 overflow-hidden">
            <div class="h-full bg-vermilion rounded-full transition-all" style="width:${sessions.length ? Math.round((availabilities.filter((a) => a.unlocked).length / sessions.length) * 100) : 0}%"></div>
          </div>
        </section>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- Navegador de Sesiones y Despliegue -->
        <aside class="lg:col-span-4 shadcn-card p-4 space-y-3">
          <div class="px-2">
            <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Mapa de Sesiones</span>
            <h2 class="font-display font-bold text-base text-obsidian mt-0.5">${esc(program.client_name)} · ${esc(program.version_folder)}</h2>
            <p class="text-[11px] text-obsidian/60 mt-0.5">
              ${program.content_visible_until ? `Disponible hasta: ${formatDateShort(program.content_visible_until)}` : 'Acceso permanente para miembros'}
            </p>
          </div>
          <div class="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
            ${sessions
              .map((s, idx) => {
                const av = availabilities[idx];
                const qSub = quizMap[s.id];
                const isSelected = idx === activeSessionIdx;
                const prevMonth = idx > 0 ? sessions[idx - 1]?.month_label : '';
                const monthHeader = s.month_label && s.month_label !== prevMonth
                  ? `<div class="pt-2 pb-1 px-1 text-[10px] font-extrabold uppercase tracking-widest text-vermilion">${esc(s.month_label)}</div>`
                  : '';
                return `
                  ${monthHeader}
                  <button type="button" data-select-sess="${idx}" class="w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-obsidian text-white border-obsidian shadow-md'
                      : av.unlocked
                        ? 'bg-white hover:bg-alabaster border-obsidian/15 text-obsidian'
                        : 'bg-alabaster/70 border-obsidian/10 text-obsidian/60'
                  }">
                    <div class="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                      <span>${esc(s.duration || 'Sesión')}</span>
                      <span>${av.unlocked ? (qSub?.passed ? 'Quiz Aprobado ✓' : 'Disponible ✓') : 'Bloqueada 🔒'}</span>
                    </div>
                    <strong class="block font-display text-xs sm:text-sm mt-1">${esc(s.title)}</strong>
                    <span class="block text-[11px] mt-1 ${isSelected ? 'text-white/75' : 'text-obsidian/55'}">${esc(av.reason)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </aside>

        <!-- Contenido de Sesión Activa + Cuestionario -->
        <section id="sessionStage" class="lg:col-span-8 space-y-5">
          ${
            !current
              ? `<div class="shadcn-card p-8 text-center text-sm">Este programa aún no tiene sesiones configuradas.</div>`
              : !currentAvail.unlocked
                ? `
                  <div class="shadcn-card p-8 sm:p-10 text-center space-y-3">
                    <span class="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">Contenido Programado / Condicionado</span>
                    <h2 class="font-display font-bold text-2xl text-obsidian">${esc(current.title)}</h2>
                    <p class="text-sm text-obsidian/70 max-w-md mx-auto">${esc(currentAvail.reason)}</p>
                  </div>
                `
                : `
                  <article class="shadcn-card p-6 sm:p-8 space-y-5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">${esc(currentAvail.reason)}</span>
                      <span class="text-xs font-semibold text-obsidian/55">Duración: ${esc(current.duration || '2h')}</span>
                    </div>
                    <div>
                      ${current.month_label ? `<span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">${esc(current.month_label)}</span>` : ''}
                      <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian">${esc(current.title)}</h1>
                      <p class="text-sm sm:text-base text-obsidian/75 mt-2 leading-relaxed">${esc(current.summary || '')}</p>
                    </div>
                    ${
                      current.project
                        ? `<div class="p-4 rounded-2xl bg-champagne/20 border border-champagne/40 text-xs sm:text-sm text-obsidian">
                            <strong class="block text-[11px] uppercase tracking-wider text-obsidian/70">Proyecto Práctico Verificable</strong>
                            <span class="font-semibold">${esc(current.project)}</span>
                          </div>`
                        : ''
                    }
                    ${
                      Array.isArray(current.lessons) && current.lessons.length > 0
                        ? `<div class="space-y-3 pt-2">
                            <div class="flex items-center justify-between">
                              <h2 class="font-display font-bold text-sm uppercase tracking-wider text-obsidian/75">Microlecciones de la Unidad (${current.lessons.length})</h2>
                              <span class="text-xs font-bold text-obsidian/60">
                                ${current.lessons.filter((l) => Boolean(String(l.video_url || '').trim())).length}/${current.lessons.length} videos listos
                              </span>
                            </div>
                            <div class="space-y-3">
                              ${current.lessons
                                .map(
                                  (lesson) => `
                                <div class="p-4 rounded-2xl bg-white border border-obsidian/10 space-y-2.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <strong class="font-display text-sm text-obsidian">${esc(lesson.title)}</strong>
                                    <span class="text-[11px] font-semibold text-obsidian/55 shrink-0">${esc(lesson.duration_min || '10 min')}</span>
                                  </div>
                                  ${renderVideoEmbed(lesson.video_url, lesson.title)}
                                </div>
                              `
                                )
                                .join('')}
                            </div>
                          </div>`
                        : ''
                    }
                    ${
                      current.content_html
                        ? `<div class="p-5 rounded-2xl bg-alabaster border border-obsidian/10 text-sm leading-relaxed space-y-2">${DOMPurify.sanitize(current.content_html)}</div>`
                        : ''
                    }
                    ${
                      safeUrl(current.resource_url)
                        ? `<a href="${esc(safeUrl(current.resource_url))}" target="_blank" rel="noopener noreferrer" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">Abrir Recurso de Sesión →</a>`
                        : ''
                    }
                  </article>

                  ${
                    current.quiz && Array.isArray(current.quiz.questions) && current.quiz.questions.length > 0
                      ? `
                        <section class="shadcn-card p-6 sm:p-8 space-y-4">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Evaluación de Sesión</span>
                              <h2 class="font-display font-bold text-lg text-obsidian">${esc(current.quiz.title || 'Cuestionario')}</h2>
                              <p class="text-xs text-obsidian/60">Puntaje mínimo de aprobación: <strong>${current.quiz.passing_score || 70}%</strong></p>
                            </div>
                            ${
                              currentQuizSub
                                ? `<span class="px-3 py-1 rounded-full text-xs font-bold ${currentQuizSub.passed ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}">
                                    Último resultado: ${currentQuizSub.score}% (${currentQuizSub.passed ? 'Aprobado ✓' : 'Reintentar'})
                                  </span>`
                                : ''
                            }
                          </div>

                          <form id="sessionQuizForm" class="space-y-4">
                            ${current.quiz.questions
                              .map(
                                (q, qIdx) => `
                              <div class="p-4 rounded-2xl bg-alabaster/80 border border-obsidian/10 space-y-2">
                                <p class="font-semibold text-sm text-obsidian">${qIdx + 1}. ${esc(q.prompt)}</p>
                                <div class="space-y-1.5">
                                  ${(q.options || [])
                                    .map(
                                      (opt, oIdx) => `
                                    <label class="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-obsidian/10 hover:border-obsidian/35 cursor-pointer text-xs sm:text-sm">
                                      <input type="radio" name="q_${qIdx}" value="${oIdx}" required ${
                                        Number(currentQuizSub?.answers?.[qIdx]) === oIdx ? 'checked' : ''
                                      } class="accent-obsidian" />
                                      <span>${esc(opt)}</span>
                                    </label>
                                  `
                                    )
                                    .join('')}
                                </div>
                              </div>
                            `
                              )
                              .join('')}
                            <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full text-xs">
                              Enviar Respuestas y Validar Avance →
                            </button>
                          </form>
                        </section>
                      `
                      : ''
                  }
                  <!-- Navegación Anterior / Siguiente Sesión -->
                  <div class="flex items-center justify-between gap-3 pt-2">
                    <button type="button" id="btnPrevSess" ${activeSessionIdx <= 0 ? 'disabled' : ''} class="shadcn-btn shadcn-btn-outline rounded-full text-xs disabled:opacity-40 cursor-pointer">
                      ← Sesión Anterior
                    </button>
                    <span class="text-xs font-bold text-obsidian/55">Unidad ${activeSessionIdx + 1} de ${sessions.length}</span>
                    <button type="button" id="btnNextSess" ${activeSessionIdx >= sessions.length - 1 ? 'disabled' : ''} class="shadcn-btn shadcn-btn-primary rounded-full text-xs disabled:opacity-40 cursor-pointer">
                      Siguiente Sesión →
                    </button>
                  </div>
                `
          }
        </section>
        </div>
      </main>
    `;

    root.querySelectorAll('[data-select-sess]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSessionIdx = Number(btn.dataset.selectSess);
        render();
      });
    });

    document.getElementById('btnPrevSess')?.addEventListener('click', () => {
      if (activeSessionIdx > 0) {
        activeSessionIdx -= 1;
        render();
      }
    });
    document.getElementById('btnNextSess')?.addEventListener('click', () => {
      if (activeSessionIdx < sessions.length - 1) {
        activeSessionIdx += 1;
        render();
      }
    });

    document.getElementById('sessionQuizForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const selectedAnswers = (current.quiz.questions || []).map((_q, i) => Number(fd.get(`q_${i}`)));
      const res = await submitSessionQuiz({
        userId: authSession.user.id,
        programSlug: program.slug,
        session: current,
        selectedAnswers
      });
      quizMap[current.id] = res;
      showToast(
        res.passed
          ? `¡Cuestionario aprobado con ${res.score}%! Siguiente sesión desbloqueada ✓`
          : `Obtuviste ${res.score}%. Intenta nuevamente para aprobar.`,
        res.passed ? 'success' : 'error'
      );
      render();
    });

    animateListEntrance('#sessionStage');
  };

  render();
}

bootClassroom();
