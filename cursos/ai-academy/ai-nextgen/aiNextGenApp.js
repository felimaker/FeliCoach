// ============================================================================
// FeliCoach AI Academy — AI NextGen Hub & Currículo Interactivo
// Muestra el Ecosistema, 12 Pilares, 6 Meses, 24 Semanas, 120 Microlecciones
// y el estado en vivo de producción desde Supabase / LMS Seed.
// ============================================================================
import {
  AI_ACADEMY_ECOSYSTEM,
  AI_NEXTGEN_METRICS,
  AI_NEXTGEN_PILLARS,
  AI_NEXTGEN_MONTHS,
  getAcademyProductionStats
} from '/js/shared/aiAcademyData.js';
import { fetchPrograms } from '/js/shared/lmsService.js';
import { esc } from '/js/shared/dialogUtils.js';
import { animateListEntrance } from '/js/shared/disruptiveMotion.js';
import { openQrDialogForProgram } from '/js/shared/qrHelper.js';
import { initGlobalTheme } from '/js/shared/themeEngine.js';

let activeMonthFilter = 0; // 0 = todos

async function bootAiNextGen() {
  initGlobalTheme();
  const root = document.getElementById('ai-academy-root');
  if (!root) return;

  const programs = await fetchPrograms({ includeHidden: true }).catch(() => []);
  const program = programs.find((p) => p.slug === 'ai-nextgen-2026');
  const syllabus = Array.isArray(program?.syllabus) ? program.syllabus : [];
  const stats = getAcademyProductionStats(syllabus);

  const syllabusByWeek = new Map();
  syllabus.forEach((s) => {
    const wNum = Number(s.week_number || 0);
    if (wNum) syllabusByWeek.set(wNum, s);
  });

  const render = () => {
    const monthsToShow =
      activeMonthFilter === 0
        ? AI_NEXTGEN_MONTHS
        : AI_NEXTGEN_MONTHS.filter((m) => m.month === activeMonthFilter);

    root.innerHTML = `
      <header class="sticky top-0 z-30 bg-obsidian/95 backdrop-blur border-b border-white/10 text-white">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <a href="/" class="text-xs font-bold text-champagne-light hover:underline shrink-0">← FeliCoach</a>
            <span class="text-white/25">|</span>
            <span class="font-display font-bold text-xs sm:text-sm truncate">${esc(AI_ACADEMY_ECOSYSTEM.brand)} · ${esc(AI_NEXTGEN_METRICS.title)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="aiNextGenQrBtn" class="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">QR Registro (3010)</button>
            <a href="/classroom.html?slug=ai-nextgen-2026" class="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold">Abrir Aula</a>
            <a href="/portal.html?code=3010&program=ai-nextgen-2026" class="px-3.5 py-1.5 rounded-full bg-vermilion hover:bg-vermilion-dark text-white text-xs font-bold">Registrarme →</a>
          </div>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        <!-- Hero del Programa -->
        <section class="relative overflow-hidden rounded-3xl bg-obsidian text-white p-6 sm:p-10 shadow-2xl border border-white/10">
          <div class="max-w-3xl space-y-4">
            <div class="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest">
              <span class="px-3 py-1 rounded-full bg-vermilion text-white">${esc(AI_ACADEMY_ECOSYSTEM.brand)}</span>
              <span class="px-3 py-1 rounded-full bg-white/10 text-champagne-light">${esc(AI_ACADEMY_ECOSYSTEM.hub.name)}</span>
              <span class="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300">Público: ${esc(AI_NEXTGEN_METRICS.target_audience)}</span>
            </div>
            <h1 class="font-display font-extrabold text-3xl sm:text-5xl tracking-tight leading-tight">
              ${esc(AI_NEXTGEN_METRICS.title)}: ${esc(AI_NEXTGEN_METRICS.subtitle)}
            </h1>
            <p class="text-sm sm:text-base text-white/75 leading-relaxed">${esc(AI_NEXTGEN_METRICS.description)}</p>
            <p class="text-xs text-white/60"><strong>Modalidad:</strong> ${esc(AI_NEXTGEN_METRICS.modality)}</p>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
              <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <strong class="block font-display text-xl text-champagne-light">${AI_NEXTGEN_METRICS.duration_months} meses</strong>
                <span class="text-[11px] text-white/65">${AI_NEXTGEN_METRICS.weeks_count} semanas</span>
              </div>
              <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <strong class="block font-display text-xl text-champagne-light">${AI_NEXTGEN_METRICS.weekly_hours} horas</strong>
                <span class="text-[11px] text-white/65">Dedicación semanal</span>
              </div>
              <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <strong class="block font-display text-xl text-champagne-light">${AI_NEXTGEN_METRICS.total_hours} horas</strong>
                <span class="text-[11px] text-white/65">Formación total</span>
              </div>
              <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <strong class="block font-display text-xl text-champagne-light">${AI_NEXTGEN_METRICS.units_count}</strong>
                <span class="text-[11px] text-white/65">Unidades</span>
              </div>
              <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <strong class="block font-display text-xl text-champagne-light">${AI_NEXTGEN_METRICS.microlessons_count}</strong>
                <span class="text-[11px] text-white/65">Microlecciones</span>
              </div>
              <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <strong class="block font-display text-xl text-emerald-300">${stats.loadedVideos}/${AI_NEXTGEN_METRICS.microlessons_count}</strong>
                <span class="text-[11px] text-white/65">Videos cargados</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 1. Ecosistema General de Formación -->
        <section class="space-y-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-widest text-vermilion">1. Ecosistema General de Formación</span>
            <h2 class="font-display font-bold text-2xl text-obsidian mt-1">${esc(AI_ACADEMY_ECOSYSTEM.brand)} · ${esc(AI_ACADEMY_ECOSYSTEM.tagline)}</h2>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${AI_ACADEMY_ECOSYSTEM.levels
              .map(
                (lvl, i) => `
              <div class="shadcn-card p-5 space-y-1.5">
                <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Nivel ${i + 1} · ${esc(lvl.verb)}</span>
                <h3 class="font-display font-bold text-lg text-obsidian">${esc(lvl.name)}</h3>
                <p class="text-xs text-obsidian/70 leading-relaxed">${esc(lvl.summary)}</p>
              </div>
            `
              )
              .join('')}
          </div>
          <div class="shadcn-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="font-display text-sm text-obsidian">12 Especializaciones del Ecosistema</strong>
              <span class="text-xs text-obsidian/60">${esc(AI_ACADEMY_ECOSYSTEM.hub.description)}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              ${AI_ACADEMY_ECOSYSTEM.specializations
                .map(
                  (sp) => `
                <span class="px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  sp.status === 'active'
                    ? 'bg-obsidian text-white border-obsidian'
                    : 'bg-alabaster text-obsidian/75 border-obsidian/15'
                }">
                  ${esc(sp.name)} · <em class="not-italic opacity-75">${esc(sp.badge)}</em>
                </span>
              `
                )
                .join('')}
            </div>
          </div>
        </section>

        <!-- 3. Los 12 Pilares de Formación -->
        <section class="space-y-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-widest text-vermilion">3. Modelo Pedagógico</span>
            <h2 class="font-display font-bold text-2xl text-obsidian mt-1">Los 12 Pilares de Formación</h2>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${AI_NEXTGEN_PILLARS.map(
              (p) => `
              <div class="shadcn-card p-4 space-y-1">
                <span class="text-[11px] font-bold text-vermilion">Pilar ${esc(p.number)}</span>
                <h3 class="font-display font-bold text-sm text-obsidian">${esc(p.name)}</h3>
                <p class="text-xs text-obsidian/70">${esc(p.competencies)}</p>
              </div>
            `
            ).join('')}
          </div>
        </section>

        <!-- 4. Plan Curricular Completo & Estado de Producción -->
        <section class="space-y-5">
          <div class="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <span class="text-xs font-bold uppercase tracking-widest text-vermilion">4. Plan Curricular & Content Hub</span>
              <h2 class="font-display font-bold text-2xl text-obsidian mt-1">6 Meses · 24 Semanas · 120 Microlecciones</h2>
              <p class="text-xs text-obsidian/65 mt-0.5">Progreso de carga en Content Hub: <strong>${stats.loadedVideos}/${stats.totalLessons || 120} videos</strong> (${stats.percent}%).</p>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" data-month-filter="0" class="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                activeMonthFilter === 0 ? 'bg-obsidian text-white' : 'bg-white border border-obsidian/15 text-obsidian'
              }">Todos (6 Meses)</button>
              ${AI_NEXTGEN_MONTHS.map(
                (m) => `
                <button type="button" data-month-filter="${m.month}" class="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  activeMonthFilter === m.month ? 'bg-obsidian text-white' : 'bg-white border border-obsidian/15 text-obsidian'
                }">${esc(m.code)}: ${esc(m.name)}</button>
              `
              ).join('')}
            </div>
          </div>

          <div class="space-y-6">
            ${monthsToShow
              .map(
                (m) => `
              <div class="shadcn-card p-5 sm:p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-obsidian/10 pb-3">
                  <div>
                    <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">${esc(m.code)} · ${esc(m.level)}</span>
                    <h3 class="font-display font-bold text-xl text-obsidian">${esc(m.name)}</h3>
                    <p class="text-xs text-obsidian/65">${esc(m.goal)}</p>
                  </div>
                  <span class="px-3 py-1 rounded-full bg-alabaster border border-obsidian/10 text-xs font-bold">Semanas ${(m.month - 1) * 4 + 1}–${m.month * 4}</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  ${m.weeks
                    .map((w) => {
                      const liveSess = syllabusByWeek.get(w.week);
                      const liveLessons = Array.isArray(liveSess?.lessons) ? liveSess.lessons : [];
                      const readyCount = liveLessons.filter((l) => Boolean(String(l.video_url || '').trim())).length;
                      return `
                        <article class="p-4 rounded-2xl border border-obsidian/15 bg-alabaster/60 space-y-2.5">
                          <div class="flex items-center justify-between gap-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-obsidian text-white text-[10px] font-bold">Semana ${String(w.week).padStart(2, '0')}</span>
                            <span class="text-[11px] font-bold ${readyCount === 5 ? 'text-emerald-700' : 'text-amber-700'}">
                              ${readyCount}/5 videos
                            </span>
                          </div>
                          <h4 class="font-display font-bold text-base text-obsidian">${esc(w.module)}</h4>
                          <ol class="space-y-1 text-xs text-obsidian/80">
                            ${w.videos
                              .map((vTitle, vIdx) => {
                                const hasVid = Boolean(String(liveLessons[vIdx]?.video_url || '').trim());
                                return `<li class="flex items-center justify-between gap-2">
                                  <span>${vIdx + 1}. ${esc(vTitle)}</span>
                                  <span class="text-[10px] font-bold ${hasVid ? 'text-emerald-700' : 'text-obsidian/45'}">${hasVid ? 'Video ✓' : 'Pendiente'}</span>
                                </li>`;
                              })
                              .join('')}
                          </ol>
                          <div class="pt-2 border-t border-obsidian/10 text-xs">
                            <strong class="text-obsidian/70">Proyecto práctico:</strong>
                            <span class="font-semibold text-obsidian">${esc(w.project)}</span>
                          </div>
                        </article>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </section>
      </main>
    `;

    root.querySelectorAll('[data-month-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMonthFilter = Number(btn.dataset.monthFilter || 0);
        render();
      });
    });

    document.getElementById('aiNextGenQrBtn')?.addEventListener('click', () => {
      openQrDialogForProgram(
        program || {
          slug: 'ai-nextgen-2026',
          access_code: '3010',
          title: 'FeliCoach AI Academy · AI NextGen'
        }
      );
    });

    animateListEntrance('#ai-academy-root .shadcn-card');
  };

  render();
}

bootAiNextGen();
