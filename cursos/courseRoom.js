// ============================================================================
// Aula Interactiva para Cursos Personalizados en /cursos/<cliente>/<version>/
// Protegida por Lista de Acceso Master + Guardado de Entregables en Supabase
// ============================================================================
import { getCurrentSession, getUserProfile, isAdminUser } from '/js/portal/authService.js';
import { checkProgramAccess, fetchPrograms } from '/js/shared/lmsService.js';
import { supabase } from '/js/portal/supabaseClient.js';
import { initGlobalTheme } from '/js/shared/themeEngine.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function mountCourseRoom(programSlug, fallbackData) {
  initGlobalTheme();
  const root = document.getElementById('course-room-root');
  if (!root) return;

  const session = await getCurrentSession().catch(() => null);
  if (!session?.user) {
    root.innerHTML = `
      <div class="max-w-lg mx-auto my-20 bg-white border border-obsidian/10 rounded-3xl p-8 text-center shadow-lg">
        <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Curso Personalizado Protegido</span>
        <h1 class="font-display font-bold text-2xl text-obsidian mt-2">${esc(fallbackData.title)}</h1>
        <p class="text-sm text-obsidian/70 mt-2 mb-6">Inicia sesión en tu Panel de Usuario para solicitar o abrir tu acceso aprobado a este curso.</p>
        <a href="/portal.html?program=${encodeURIComponent(programSlug)}" class="inline-flex items-center justify-center px-6 py-3 rounded-full bg-obsidian text-alabaster font-display font-bold text-xs hover:bg-vermilion transition-colors">
          Ir a Mi Panel →
        </a>
      </div>
    `;
    return;
  }

  const profile = await getUserProfile(session.user);
  const admin = isAdminUser(profile, session.user);
  const access = await checkProgramAccess(session.user.id, programSlug, admin);

  if (!access.allowed) {
    root.innerHTML = `
      <div class="max-w-lg mx-auto my-20 bg-white border border-obsidian/10 rounded-3xl p-8 text-center shadow-lg">
        <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Control de Lista de Acceso</span>
        <h1 class="font-display font-bold text-2xl text-obsidian mt-2">${esc(fallbackData.title)}</h1>
        <p class="text-sm text-obsidian/70 mt-2 mb-6">
          ${access.status === 'pending'
            ? 'Tu solicitud ya está registrada y pendiente de aprobación por el Administrador Master.'
            : 'Este curso funciona por periodo y lista aprobada. Solicita unirte desde tu Panel de Usuario.'}
        </p>
        <a href="/portal.html?program=${encodeURIComponent(programSlug)}" class="inline-flex items-center justify-center px-6 py-3 rounded-full bg-obsidian text-alabaster font-display font-bold text-xs hover:bg-vermilion transition-colors">
          Solicitar / Ver Estado en Mi Panel →
        </a>
      </div>
    `;
    return;
  }

  const programs = await fetchPrograms({ includeHidden: true });
  const program = programs.find((p) => p.slug === programSlug) || fallbackData;
  const storageKey = `fc_course_progress_${programSlug}_${session.user.id}`;
  let state = { completed: {}, notes: {} };
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) state = JSON.parse(raw);
  } catch {
    // ignore
  }

  try {
    const { data } = await supabase
      .from('workbook_submissions')
      .select('answers')
      .eq('user_id', session.user.id)
      .eq('program_slug', programSlug)
      .maybeSingle();
    if (data?.answers) state = { ...state, ...data.answers };
  } catch {
    // fallback local
  }

  const saveState = async () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      await supabase.from('workbook_submissions').upsert(
        {
          user_id: session.user.id,
          program_slug: programSlug,
          answers: state,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id,program_slug' }
      );
    } catch {
      // ignore
    }
  };

  const modules = Array.isArray(program.syllabus) && program.syllabus.length > 0
    ? program.syllabus
    : fallbackData.syllabus;

  const render = () => {
    const doneCount = modules.filter((m) => state.completed?.[m.id]).length;
    const pct = modules.length ? Math.round((doneCount / modules.length) * 100) : 0;

    root.innerHTML = `
      <header class="bg-obsidian text-alabaster border-b border-white/10 sticky top-0 z-30">
        <div class="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <a href="${admin ? '/admin.html' : '/portal.html'}" class="text-xs font-bold text-champagne hover:underline">
              ← ${admin ? 'Panel Admin Master' : 'Mi Panel'}
            </a>
            <span class="text-white/25">|</span>
            <span class="text-xs text-white/75">${esc(program.client_name || 'FeliCoach')} · <strong>${esc(program.version_folder)}</strong></span>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-xs font-bold text-champagne">${pct}% completado (${doneCount}/${modules.length})</span>
            <a href="/portal.html?tab=certificates" class="px-3.5 py-1.5 rounded-full bg-vermilion text-white text-xs font-bold hover:opacity-90 transition-opacity">
              Certificado →
            </a>
          </div>
        </div>
      </header>

      <main class="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <section class="bg-white rounded-3xl p-6 sm:p-8 border border-obsidian/10 shadow-sm">
          <span class="inline-block px-3 py-1 rounded-full bg-champagne/40 text-obsidian text-[11px] font-bold uppercase tracking-wider">
            Carpeta: cursos/${esc(program.client_slug)}/${esc(program.version_folder)}
          </span>
          <h1 class="font-display font-bold text-2xl sm:text-3xl text-obsidian mt-3">${esc(program.title)}</h1>
          <p class="text-sm sm:text-base text-obsidian/70 mt-2">${esc(program.description || program.subtitle)}</p>
          <div class="mt-4 w-full h-2.5 rounded-full bg-obsidian/10 overflow-hidden">
            <div class="h-full bg-vermilion transition-all duration-300" style="width:${pct}%"></div>
          </div>
        </section>

        <section class="space-y-4">
          ${modules
            .map((m) => {
              const isDone = Boolean(state.completed?.[m.id]);
              const note = state.notes?.[m.id] || '';
              return `
                <article class="bg-white rounded-2xl p-5 sm:p-6 border ${isDone ? 'border-emerald-500/40' : 'border-obsidian/10'} shadow-sm">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span class="text-[11px] font-bold uppercase tracking-wider text-vermilion">${esc(m.duration || 'Módulo Aplicado')}</span>
                      <h2 class="font-display font-bold text-lg text-obsidian mt-0.5">${esc(m.title)}</h2>
                      <p class="text-sm text-obsidian/70 mt-1">${esc(m.summary)}</p>
                    </div>
                    <label class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full ${isDone ? 'bg-emerald-50 text-emerald-800' : 'bg-alabaster text-obsidian'} text-xs font-bold cursor-pointer select-none">
                      <input type="checkbox" data-mod-check="${esc(m.id)}" ${isDone ? 'checked' : ''} class="accent-emerald-600 w-4 h-4" />
                      <span>${isDone ? 'Completado' : 'Marcar avance'}</span>
                    </label>
                  </div>
                  <div class="mt-4">
                    <label class="block text-xs font-bold text-obsidian/65 mb-1">Plan de acción / Notas ejecutivas del participante:</label>
                    <textarea data-mod-note="${esc(m.id)}" rows="2" placeholder="Escribe tus acuerdos, métricas o hallazgos de este módulo..." class="w-full rounded-xl border border-obsidian/15 bg-alabaster/50 px-3.5 py-2.5 text-sm text-obsidian focus:outline-none focus:border-obsidian">${esc(note)}</textarea>
                  </div>
                </article>
              `;
            })
            .join('')}
        </section>
      </main>
    `;

    root.querySelectorAll('[data-mod-check]').forEach((cb) => {
      cb.addEventListener('change', () => {
        state.completed = state.completed || {};
        state.completed[cb.dataset.modCheck] = cb.checked;
        saveState();
        render();
      });
    });

    root.querySelectorAll('[data-mod-note]').forEach((ta) => {
      ta.addEventListener('input', () => {
        state.notes = state.notes || {};
        state.notes[ta.dataset.modNote] = ta.value;
        saveState();
      });
    });
  };

  render();
}
