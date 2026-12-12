// ============================================================================
// FeliCoach Admin CRM · Módulo Cursos y Talleres (Cards + Vista Detalle 6 Tabs)
// Soporta las 2 estructuras:
//   A) Selectos & Talleres Presenciales (Control dinámico, asistencia, ejercicios)
//   B) Cursos Virtuales 1-a-1 (Módulos, videos, Plan AI Academy, quizzes, pagos)
// ============================================================================
import {
  DELIVERY_MODE_META,
  adminGrantDirectAccess,
  deleteProgram,
  getProgramDeliveryMode,
  isProgramInActivePeriod,
  isSelectOrWorkshopProgram,
  reviewAccessRequest,
  saveProgram,
  updateOrderStatus,
  uploadAcademyAsset,
  upsertWorkshopParticipantLog
} from '/js/shared/lmsService.js';
import {
  AI_ACADEMY_ECOSYSTEM,
  AI_NEXTGEN_METRICS,
  AI_NEXTGEN_PILLARS,
  getAcademyProductionStats
} from '/js/shared/aiAcademyData.js';
import { openQrDialogForProgram } from '/js/shared/qrHelper.js';
import { animateSwitchToggle } from '/js/shared/disruptiveMotion.js';
import { esc, formatDateShort, showToast } from '/js/shared/dialogUtils.js';

let catalogFilter = 'all'; // 'all' | 'flagship' | 'select' | 'virtual' | 'active'
let selectedProgramId = null;
let detailTab = 'resumen'; // 'resumen' | 'config' | 'contenido' | 'participantes' | 'pagos' | 'certificado'
let aiMonthFilter = 0;
let quizEditingIdx = null;
let inspectingExercisesUserId = null;

export function openCourseDetailWorkspace(programId, tab = 'resumen') {
  selectedProgramId = programId;
  detailTab = tab || 'resumen';
  inspectingExercisesUserId = null;
  quizEditingIdx = null;
}

export function resetCourseDetailWorkspace() {
  selectedProgramId = null;
}

function toDateInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function toDateTimeLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    r.readAsDataURL(file);
  });
}

function formatPriceTag(prog) {
  const pr = prog.pricing_config || {};
  if (pr.billing_type === 'corporate_code') return 'Convenio B2B';
  if (pr.billing_type === 'free' || Number(pr.price_amount || 0) === 0) return 'FREE';
  return `${pr.currency || 'USD'} $${Number(pr.price_amount || 0)}${pr.billing_type === 'subscription' ? '/mes' : ''}`;
}

// ----------------------------------------------------------------------------
// VISTA 1: GRID DE CARDS PROFESIONALES
// ----------------------------------------------------------------------------
function renderCatalogGrid(host, ctx) {
  const all = ctx.programs || [];
  const q = (ctx.searchQuery || '').trim().toLowerCase();

  const selectCount = all.filter((p) => isSelectOrWorkshopProgram(p)).length;
  const virtualCount = all.filter((p) => !isSelectOrWorkshopProgram(p)).length;
  const flagshipCount = all.filter((p) => p.is_flagship).length;
  const activeCount = all.filter((p) => isProgramInActivePeriod(p)).length;

  const filtered = all.filter((p) => {
    if (catalogFilter === 'flagship' && !p.is_flagship) return false;
    if (catalogFilter === 'select' && !isSelectOrWorkshopProgram(p)) return false;
    if (catalogFilter === 'virtual' && isSelectOrWorkshopProgram(p)) return false;
    if (catalogFilter === 'active' && !isProgramInActivePeriod(p)) return false;
    if (!q) return true;
    return [p.title, p.subtitle, p.client_name, p.version_folder, p.access_code, p.description]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  host.innerHTML = `
    <div class="space-y-5">
      <section class="shadcn-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Catálogo Maestro · Estructura Dual</span>
          <h1 class="font-display font-bold text-xl sm:text-2xl text-obsidian mt-0.5">Cursos Virtuales &amp; Talleres Selectos</h1>
          <p class="text-xs text-obsidian/65 mt-1">
            Haz clic en cualquier tarjeta para abrir su <strong>Workspace Detalle</strong> (configuración, ejercicios diarios o módulos/videos, participantes en vivo, pagos y certificados).
          </p>
        </div>
        <button id="btnNewProgramCard" type="button" class="shadcn-btn bg-obsidian hover:bg-vermilion text-white rounded-full px-5 py-2.5 text-xs font-bold shrink-0 cursor-pointer">
          + Nuevo Curso / Taller
        </button>
      </section>

      <!-- Filtros por Estructura -->
      <section class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          ${[
            { id: 'all', label: `Todos (${all.length})` },
            { id: 'flagship', label: `🏆 Insignia (${flagshipCount})` },
            { id: 'select', label: `Selectos & Talleres Presenciales (${selectCount})` },
            { id: 'virtual', label: `Cursos Virtuales 1-a-1 (${virtualCount})` },
            { id: 'active', label: `● Activos (${activeCount})` }
          ]
            .map(
              (f) => `
            <button type="button" data-cat-filter="${f.id}" class="px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              catalogFilter === f.id
                ? 'bg-obsidian text-white shadow-sm'
                : 'bg-white border border-obsidian/15 text-obsidian hover:border-obsidian/40'
            }">${f.label}</button>
          `
            )
            .join('')}
        </div>
        <span class="text-xs text-obsidian/60">${filtered.length} programa(s) mostrado(s)</span>
      </section>

      <!-- Grid de Cards Profesionales -->
      ${
        filtered.length === 0
          ? `<div class="shadcn-card p-10 text-center text-sm text-obsidian/60">No hay cursos o talleres que coincidan con este filtro.</div>`
          : `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              ${filtered
                .map((p) => {
                  const activeNow = isProgramInActivePeriod(p);
                  const mode = getProgramDeliveryMode(p);
                  const meta = DELIVERY_MODE_META[mode];
                  const approvedCount = (ctx.accessRequests || []).filter(
                    (r) => (r.program_id === p.id || r.program_slug === p.slug) && r.status === 'approved'
                  ).length;
                  const pendingCount = (ctx.accessRequests || []).filter(
                    (r) => (r.program_id === p.id || r.program_slug === p.slug) && r.status === 'pending'
                  ).length;
                  const certCount = (ctx.certRequests || []).filter(
                    (c) => (c.program_id === p.id || c.program_slug === p.slug) && c.status === 'approved_signed'
                  ).length;
                  const isWorkshop = isSelectOrWorkshopProgram(p);
                  const sessions = Array.isArray(p.syllabus) ? p.syllabus : [];
                  const days = Array.isArray(p.training_days) ? p.training_days : [];
                  const aiStats = !isWorkshop ? getAcademyProductionStats(sessions) : null;

                  return `
                    <article class="shadcn-card overflow-hidden flex flex-col justify-between transition-all hover:shadow-lg ${
                      p.is_flagship ? 'ring-2 ring-champagne/60 border-vermilion/40' : ''
                    }">
                      <div>
                        <!-- Portada Profesional -->
                        <div class="relative h-44 bg-obsidian overflow-hidden cursor-pointer" data-enter-prog="${esc(p.id)}">
                          <img src="${esc(p.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="${esc(p.title)}" class="w-full h-full object-cover opacity-90 hover:scale-105 transition-transform duration-500" />
                          <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20"></div>
                          <div class="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-1.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                              ${
                                p.is_flagship
                                  ? `<span class="px-2.5 py-0.5 rounded-full bg-vermilion text-white text-[10px] font-extrabold uppercase tracking-wider shadow">🏆 Insignia</span>`
                                  : ''
                              }
                              <span class="px-2.5 py-0.5 rounded-full bg-white/95 text-obsidian text-[10px] font-bold">${esc(meta.shortLabel)}</span>
                            </div>
                            <div class="flex items-center gap-1.5">
                              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.registration_open ? 'bg-sky-500 text-white' : 'bg-emerald-600 text-white'
                              }">${p.registration_open ? 'Registro Web' : 'WhatsApp Info'}</span>
                              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                activeNow ? 'bg-emerald-500 text-white' : 'bg-black/60 text-white/80'
                              }">${activeNow ? '● Activo' : 'Borrador / Cerrado'}</span>
                            </div>
                          </div>
                          <div class="absolute bottom-3 left-4 right-4 text-white">
                            <span class="text-[10px] font-mono uppercase tracking-wider text-champagne-light block">
                              ${esc(p.client_name)} · Cód: ${esc(p.access_code || '—')}
                            </span>
                            <h2 class="font-display font-extrabold text-base sm:text-lg leading-snug line-clamp-2 mt-0.5">${esc(p.title)}</h2>
                          </div>
                        </div>

                        <!-- Cuerpo de la Card -->
                        <div class="p-4 sm:p-5 space-y-3 text-xs">
                          <p class="text-obsidian/70 line-clamp-2 leading-relaxed">${esc(p.subtitle || p.description || '')}</p>

                          <div class="grid grid-cols-3 gap-2 text-center rounded-2xl bg-alabaster/80 p-2.5 border border-obsidian/5">
                            <div>
                              <span class="text-[10px] text-obsidian/55 block">Inscritos</span>
                              <strong class="text-obsidian">${approvedCount}${p.max_capacity ? ` / ${p.max_capacity}` : ''}</strong>
                              ${pendingCount > 0 ? `<span class="block text-[9px] font-bold text-vermilion">+${pendingCount} pend.</span>` : ''}
                            </div>
                            <div>
                              <span class="text-[10px] text-obsidian/55 block">${isWorkshop ? 'Jornadas' : 'Contenido'}</span>
                              <strong class="text-obsidian">${
                                isWorkshop
                                  ? `${days.length || sessions.length} días · ${p.duration_hours}h`
                                  : aiStats && aiStats.totalLessons > 0
                                    ? `${aiStats.loadedVideos}/${aiStats.totalLessons} vid`
                                    : `${sessions.length} mód · ${p.duration_hours}h`
                              }</strong>
                            </div>
                            <div>
                              <span class="text-[10px] text-obsidian/55 block">Cobro</span>
                              <strong class="text-vermilion">${esc(formatPriceTag(p))}</strong>
                            </div>
                          </div>

                          ${
                            aiStats && aiStats.totalLessons > 0
                              ? `<div class="space-y-1">
                                   <div class="flex justify-between text-[10px] font-semibold text-obsidian/65">
                                     <span>Producción Content Hub</span>
                                     <span>${aiStats.percent}% (${aiStats.publishedWeeks}/${aiStats.totalWeeks} sem)</span>
                                   </div>
                                   <div class="w-full h-1.5 rounded-full bg-obsidian/10 overflow-hidden">
                                     <div class="h-full bg-vermilion rounded-full" style="width:${aiStats.percent}%"></div>
                                   </div>
                                 </div>`
                              : `<div class="flex items-center justify-between text-[11px] text-obsidian/60">
                                   <span>📅 ${formatDateShort(p.start_date)} → ${formatDateShort(p.end_date)}</span>
                                   <span>🎓 ${certCount} emitidos</span>
                                 </div>`
                          }
                        </div>
                      </div>

                      <!-- Pie con Switches rápidos + Botón Detalle -->
                      <div class="px-4 sm:px-5 pb-4 pt-3 border-t border-obsidian/10 space-y-3 bg-white">
                        <div class="flex items-center justify-between gap-2 text-[11px]">
                          <label class="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                            <input type="checkbox" data-card-active="${esc(p.id)}" ${activeNow ? 'checked' : ''} class="sr-only" />
                            <span data-switch-track="${esc(p.id)}" class="relative inline-block w-7 h-4 rounded-full" style="background-color:${activeNow ? '#059669' : 'rgba(9, 9, 11, 0.25)'}">
                              <span data-switch-thumb="${esc(p.id)}" class="absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-sm" style="transform:translateX(${activeNow ? '12px' : '0px'})"></span>
                            </span>
                            <span>${activeNow ? 'Activo' : 'Inactivo'}</span>
                          </label>

                          <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-obsidian/75">
                            <input type="checkbox" data-card-qr-toggle="${esc(p.id)}" ${p.show_public_qr !== false ? 'checked' : ''} class="accent-sky-600" />
                            <span>Landing ON</span>
                          </label>

                          <button type="button" data-card-qr-open="${esc(p.id)}" class="font-bold text-vermilion hover:underline cursor-pointer">QR ↗</button>
                        </div>

                        <div class="flex gap-2">
                          <button type="button" data-enter-prog="${esc(p.id)}" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex-1 cursor-pointer">
                            Entrar al Curso / Detalles →
                          </button>
                          <a href="/taller.html?slug=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener" title="Abrir Landing Pública" class="shadcn-btn shadcn-btn-outline rounded-full text-xs px-3">↗</a>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;

  host.querySelector('#btnNewProgramCard')?.addEventListener('click', () => ctx.onNewProgramModal?.());

  host.querySelectorAll('[data-cat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      catalogFilter = btn.dataset.catFilter;
      renderCatalogGrid(host, ctx);
    });
  });

  host.querySelectorAll('[data-enter-prog]').forEach((el) => {
    el.addEventListener('click', () => {
      openCourseDetailWorkspace(el.dataset.enterProg, 'resumen');
      renderProgramsWorkspaceModule(host, ctx);
    });
  });

  host.querySelectorAll('[data-card-qr-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prog = (ctx.programs || []).find((p) => p.id === btn.dataset.cardQrOpen);
      if (prog) openQrDialogForProgram(prog);
    });
  });

  host.querySelectorAll('[data-card-qr-toggle]').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const prog = (ctx.programs || []).find((p) => p.id === chk.dataset.cardQrToggle);
      if (!prog) return;
      prog.show_public_qr = chk.checked;
      await saveProgram({ ...prog, show_public_qr: chk.checked }, ctx.profile);
      showToast(chk.checked ? 'Landing Pública activada ✓' : 'Landing Pública desactivada ✓');
      renderCatalogGrid(host, ctx);
    });
  });

  host.querySelectorAll('[data-card-active]').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const pid = chk.dataset.cardActive;
      const prog = (ctx.programs || []).find((p) => p.id === pid);
      if (!prog) return;
      if (!chk.checked) {
        const thumb = host.querySelector(`[data-switch-thumb="${pid}"]`);
        const track = host.querySelector(`[data-switch-track="${pid}"]`);
        animateSwitchToggle(thumb, track, false);
        const oneMinAgo = new Date(Date.now() - 60000).toISOString();
        await saveProgram(
          { ...prog, status: 'completed', end_date: oneMinAgo, enrollment_end: oneMinAgo },
          ctx.profile
        );
        showToast('Programa pausado / cerrado ✓');
        await ctx.onRefresh?.();
        return;
      }
      chk.checked = false;
      ctx.onOpenActivatePeriod?.(prog);
    });
  });
}

// ----------------------------------------------------------------------------
// VISTA 2: WORKSPACE DETALLE DEL CURSO / TALLER (6 PESTAÑAS)
// ----------------------------------------------------------------------------
function renderDetailTabResumen(prog, ctx) {
  const mode = getProgramDeliveryMode(prog);
  const meta = DELIVERY_MODE_META[mode];
  const isWorkshop = isSelectOrWorkshopProgram(prog);
  const enrolled = (ctx.accessRequests || []).filter(
    (r) => (r.program_id === prog.id || r.program_slug === prog.slug) && r.status === 'approved'
  );
  const pending = (ctx.accessRequests || []).filter(
    (r) => (r.program_id === prog.id || r.program_slug === prog.slug) && r.status === 'pending'
  );
  const certs = (ctx.certRequests || []).filter(
    (c) => (c.program_id === prog.id || c.program_slug === prog.slug) && c.status === 'approved_signed'
  );
  const logs = (ctx.workshopLogs || []).filter((l) => l.program_id === prog.id);
  const totalExercisesDone = logs.reduce((acc, l) => acc + Number(l.exercises_completed_count || 0), 0);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div class="lg:col-span-2 space-y-4">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div class="shadcn-card p-4">
            <span class="text-[10px] uppercase font-bold text-obsidian/55 block">Inscritos Activos</span>
            <strong class="font-display text-2xl font-extrabold text-obsidian mt-1 block">${enrolled.length}${prog.max_capacity ? ` / ${prog.max_capacity}` : ''}</strong>
            <span class="text-[11px] text-vermilion font-semibold">${pending.length} pendiente(s)</span>
          </div>
          <div class="shadcn-card p-4">
            <span class="text-[10px] uppercase font-bold text-obsidian/55 block">Duración</span>
            <strong class="font-display text-2xl font-extrabold text-obsidian mt-1 block">${prog.duration_hours}h</strong>
            <span class="text-[11px] text-obsidian/60">${isWorkshop ? `${(prog.training_days || []).length || 4} jornadas` : `${(prog.syllabus || []).length} unidades`}</span>
          </div>
          <div class="shadcn-card p-4">
            <span class="text-[10px] uppercase font-bold text-obsidian/55 block">${isWorkshop ? 'Ejercicios en Vivo' : 'Precio / Plan'}</span>
            <strong class="font-display text-xl font-extrabold text-vermilion mt-1 block">${isWorkshop ? `${totalExercisesDone} resp.` : esc(formatPriceTag(prog))}</strong>
            <span class="text-[11px] text-obsidian/60">${isWorkshop ? esc(formatPriceTag(prog)) : 'Venta 1-a-1'}</span>
          </div>
          <div class="shadcn-card p-4">
            <span class="text-[10px] uppercase font-bold text-obsidian/55 block">Certificados</span>
            <strong class="font-display text-2xl font-extrabold text-emerald-700 mt-1 block">${certs.length}</strong>
            <span class="text-[11px] text-obsidian/60">${prog.has_certificate ? 'Habilitado ✓' : 'Sin certificado'}</span>
          </div>
        </div>

        <div class="shadcn-card p-5 space-y-3 text-xs">
          <div class="flex items-center justify-between">
            <h3 class="font-display font-bold text-base text-obsidian">Arquitectura Operativa del Programa</h3>
            <span class="px-2.5 py-1 rounded-full border text-[11px] font-bold ${meta.badgeClass}">${esc(meta.label)}</span>
          </div>
          <p class="text-obsidian/75 leading-relaxed">${esc(prog.description || prog.subtitle || '')}</p>
          <div class="grid sm:grid-cols-2 gap-3 pt-2 border-t border-obsidian/10">
            <div><span class="text-obsidian/50 block">Regla de Cobro &amp; Registro</span><strong>${esc(meta.paymentRule)}</strong></div>
            <div><span class="text-obsidian/50 block">Fechas Vigentes</span><strong>${formatDateShort(prog.start_date)} → ${formatDateShort(prog.end_date)}</strong></div>
          </div>
        </div>
      </div>

      <div class="shadcn-card p-5 space-y-3 text-xs">
        <h3 class="font-display font-bold text-base text-obsidian">Accesos Directos &amp; Landing Unificada</h3>
        <p class="text-obsidian/65">Comparte la landing pública estándar o ingresa directamente al aula del participante.</p>
        <div class="space-y-2 pt-1">
          <a href="/taller.html?slug=${encodeURIComponent(prog.slug)}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs">
            Abrir Landing Pública Unificada ↗
          </a>
          <a href="/classroom.html?slug=${encodeURIComponent(prog.slug)}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline rounded-full w-full text-xs">
            ${isWorkshop ? 'Abrir Sala de Ejercicios Diarios ↗' : 'Abrir Aula de Clases / Quizzes ↗'}
          </a>
          ${
            prog.slug === 'ai-nextgen-2026'
              ? `<a href="/cursos/ai-academy/ai-nextgen/index.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline rounded-full w-full text-xs">Abrir Content Hub Público AI NextGen ↗</a>`
              : ''
          }
          ${
            prog.slug === 'taller-starmedica-09-diciembre'
              ? `<a href="/talleres/starmedica/09-DICIEMBRE/flow-admin.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline rounded-full w-full text-xs">Abrir Flow Facilitador Starmedica ↗</a>`
              : ''
          }
          <button type="button" id="btnDetailQrOpen" class="shadcn-btn shadcn-btn-outline rounded-full w-full text-xs cursor-pointer">
            Proyectar QR de Registro (Cód. ${esc(prog.access_code || '—')})
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderDetailTabConfig(prog, ctx) {
  const mode = getProgramDeliveryMode(prog);
  const selectedAllies = prog.ally_ids || [];
  const selectedSigners = prog.signer_ids || [];

  return `
    <form id="courseDetailConfigForm" class="shadcn-card p-6 space-y-5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-obsidian/10 pb-3">
        <div>
          <h3 class="font-display font-bold text-base text-obsidian">Configuración General, Portada &amp; Modelo</h3>
          <p class="text-obsidian/60">Cambia la estructura, cupo máximo, portada visual, fechas o requisitos de certificado.</p>
        </div>
        <button type="button" id="btnDetailDeleteProg" class="px-3.5 py-2 rounded-full bg-red-50 text-red-700 font-bold cursor-pointer">Eliminar Programa</button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label class="block font-semibold mb-1">Estructura / Modelo Operativo</label>
          <select name="delivery_mode" class="w-full px-3 py-2.5 rounded-xl border border-obsidian/15 bg-alabaster/50 font-semibold">
            <option value="select_workshop" ${mode === 'select_workshop' ? 'selected' : ''}>Taller Selecto / Presencial (1-a-1 · Pago Completo)</option>
            <option value="select_corporate" ${mode === 'select_corporate' ? 'selected' : ''}>Grupo Selecto / Corporativo B2B (Cerrado)</option>
            <option value="virtual_course" ${mode === 'virtual_course' ? 'selected' : ''}>Curso Virtual 1-a-1 (Online / Plataforma)</option>
          </select>
        </div>
        <div>
          <label class="block font-semibold mb-1">Cupo Máximo (vacío = ilimitado)</label>
          <input type="number" name="max_capacity" min="1" value="${prog.max_capacity ?? ''}" placeholder="Ej. 25" class="w-full px-3 py-2.5 rounded-xl border border-obsidian/15" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Código de Acceso (4 dígitos)</label>
          <input type="text" name="access_code" maxlength="4" value="${esc(prog.access_code || '')}" class="w-full px-3 py-2.5 rounded-xl border border-obsidian/15 font-mono" />
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block font-semibold mb-1">Título Oficial *</label>
          <input type="text" name="title" required value="${esc(prog.title || '')}" class="w-full px-3 py-2.5 rounded-xl border border-obsidian/15" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Subtítulo / Promesa</label>
          <input type="text" name="subtitle" value="${esc(prog.subtitle || '')}" class="w-full px-3 py-2.5 rounded-xl border border-obsidian/15" />
        </div>
        <div class="md:col-span-2">
          <label class="block font-semibold mb-1">Descripción</label>
          <textarea name="description" rows="2" class="w-full px-3 py-2 rounded-xl border border-obsidian/15">${esc(prog.description || '')}</textarea>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label class="block font-semibold mb-1">URL Portada (cover_url)</label>
          <input type="text" id="detailCoverUrlInput" name="cover_url" value="${esc(prog.cover_url || '')}" class="w-full px-3 py-2.5 rounded-xl border border-obsidian/15" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Subir nueva imagen de portada</label>
          <input type="file" id="detailCoverFileInput" accept="image/*" class="block w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-obsidian file:text-white file:font-bold" />
        </div>
        <div class="flex items-center gap-3">
          <img id="detailCoverPreviewImg" src="${esc(prog.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="Portada" class="w-20 h-12 rounded-xl object-cover border border-obsidian/15" />
          <label class="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input type="checkbox" name="is_flagship" ${prog.is_flagship ? 'checked' : ''} class="accent-vermilion w-4 h-4" />
            <span>🏆 Marcar como Insignia</span>
          </label>
        </div>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label class="block font-semibold mb-1">Cliente / Cohorte</label>
          <input type="text" name="client_name" value="${esc(prog.client_name || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Horas Totales</label>
          <input type="number" name="duration_hours" min="1" value="${prog.duration_hours || 8}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Fecha Inicio</label>
          <input type="date" name="start_date" value="${toDateInput(prog.start_date)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
        </div>
        <div>
          <label class="block font-semibold mb-1">Fecha Cierre</label>
          <input type="date" name="end_date" value="${toDateInput(prog.end_date)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-alabaster">
        <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
          <input type="checkbox" name="is_public" ${prog.is_public ? 'checked' : ''} class="accent-obsidian" /> Visible en catálogo público
        </label>
        <label class="inline-flex items-center gap-2 font-semibold cursor-pointer text-emerald-900">
          <input type="checkbox" name="registration_open" ${prog.registration_open ? 'checked' : ''} class="accent-emerald-600" /> Registro público activo ("Registrarse")
        </label>
        <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
          <input type="checkbox" name="show_public_qr" ${prog.show_public_qr !== false ? 'checked' : ''} class="accent-obsidian" /> Landing Pública + QR activos
        </label>
        <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
          <input type="checkbox" name="has_certificate" ${prog.has_certificate ? 'checked' : ''} class="accent-obsidian" /> Otorga Certificado
        </label>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <span class="block font-semibold mb-1">Aliados en Certificado (mín. 1)</span>
          <div class="flex flex-wrap gap-2 p-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40">
            ${(ctx.allies || [])
              .map(
                (a) => `<label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
                  <input type="checkbox" name="detail_ally" value="${esc(a.id)}" ${selectedAllies.includes(a.id) || selectedAllies.includes(a.slug) ? 'checked' : ''} />
                  <span>${esc(a.name)}</span>
                </label>`
              )
              .join('')}
          </div>
        </div>
        <div>
          <span class="block font-semibold mb-1">Firmantes Digitales (mín. 1)</span>
          <div class="flex flex-wrap gap-2 p-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40">
            ${(ctx.signers || [])
              .map(
                (s) => `<label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-obsidian/15 cursor-pointer">
                  <input type="checkbox" name="detail_signer" value="${esc(s.id)}" ${selectedSigners.includes(s.id) || selectedSigners.includes(s.slug) ? 'checked' : ''} />
                  <span>${esc(s.full_name)}</span>
                </label>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="flex justify-end pt-2 border-t border-obsidian/10">
        <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full px-6 py-2.5 text-xs font-bold cursor-pointer">Guardar Configuración General ✓</button>
      </div>
    </form>
  `;
}

function renderDetailTabContenido(prog) {
  const isWorkshop = isSelectOrWorkshopProgram(prog);

  if (isWorkshop) {
    const days = Array.isArray(prog.training_days) ? prog.training_days : [];
    return `
      <div class="space-y-4">
        <div class="shadcn-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-base text-obsidian">Jornadas &amp; Ejercicios Diarios en Vivo (${days.length} días)</h3>
            <p class="text-xs text-obsidian/65">Define los días del entrenamiento presencial y los ejercicios que cada participante responderá desde su celular/laptop durante el taller.</p>
          </div>
          <button type="button" id="btnAddTrainingDay" class="shadcn-btn shadcn-btn-outline rounded-full text-xs shrink-0 cursor-pointer">+ Agregar Día / Jornada</button>
        </div>

        <form id="workshopDaysEditorForm" class="space-y-4 text-xs">
          ${
            days.length === 0
              ? `<div class="shadcn-card p-8 text-center text-obsidian/60">Aún no hay jornadas configuradas. Pulsa "+ Agregar Día / Jornada" para crear los ejercicios diarios.</div>`
              : days
                  .map(
                    (day, dIdx) => `
                <article class="shadcn-card p-5 space-y-3" data-day-card="${dIdx}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-3 py-1 rounded-full bg-obsidian text-champagne-light font-bold text-[11px]">Día ${dIdx + 1}</span>
                    <button type="button" data-del-day="${dIdx}" class="text-red-700 font-bold cursor-pointer">Eliminar Día</button>
                  </div>
                  <div class="grid sm:grid-cols-3 gap-3">
                    <div class="sm:col-span-2">
                      <label class="block font-semibold mb-1">Título de la Jornada</label>
                      <input type="text" data-df="title" value="${esc(day.title || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
                    </div>
                    <div>
                      <label class="block font-semibold mb-1">Intensidad (ej. 8h)</label>
                      <input type="text" data-df="hours" value="${esc(day.hours || '8h')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
                    </div>
                  </div>
                  <div>
                    <label class="block font-semibold mb-1">Foco / Dinámica del Día</label>
                    <input type="text" data-df="focus" value="${esc(day.focus || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
                  </div>
                  <div class="pt-2 border-t border-obsidian/10 space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="font-bold uppercase tracking-wider text-[10px] text-vermilion">Ejercicios Interactivos del Participante</span>
                      <button type="button" data-add-ex="${dIdx}" class="text-[11px] font-bold text-obsidian hover:text-vermilion cursor-pointer">+ Agregar Ejercicio</button>
                    </div>
                    <div class="space-y-2" data-ex-list="${dIdx}">
                      ${(day.exercises || [])
                        .map(
                          (ex, eIdx) => `
                        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-alabaster p-2.5 rounded-xl border border-obsidian/10" data-ex-row="${eIdx}">
                          <input type="text" data-ef="label" value="${esc(ex.label || '')}" placeholder="Pregunta o reto del ejercicio..." class="sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-obsidian/15 bg-white" />
                          <input type="text" data-ef="placeholder" value="${esc(ex.placeholder || '')}" placeholder="Texto guía..." class="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-obsidian/15 bg-white" />
                          <button type="button" data-del-ex="${dIdx}:${eIdx}" class="sm:col-span-1 text-red-700 font-bold cursor-pointer">✕</button>
                        </div>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                </article>
              `
                  )
                  .join('')
          }

          <div class="flex justify-end">
            <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full px-6 py-2.5 text-xs font-bold cursor-pointer">Guardar Jornadas y Ejercicios ✓</button>
          </div>
        </form>
      </div>
    `;
  }

  // ESTRUCTURA B: CURSO VIRTUAL (Módulos, Videos, Plan AI Academy, Editor Visual de Quizzes)
  const sessions = Array.isArray(prog.syllabus) ? prog.syllabus : [];
  const prodStats = getAcademyProductionStats(sessions);
  const hasMonths = sessions.some((s) => Number(s.month_number || 0) > 0);
  const visibleSessions = sessions
    .map((s, idx) => ({ s, origIdx: idx }))
    .filter(({ s }) => !hasMonths || aiMonthFilter === 0 || Number(s.month_number) === aiMonthFilter);
  const isAiFlagship = prog.slug === 'ai-nextgen-2026' || Boolean(prog.production_plan?.phases?.length);

  return `
    <div class="space-y-5 text-xs">
      ${
        isAiFlagship
          ? `<section class="shadcn-card p-5 space-y-4 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white border-white/10">
              <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <span class="px-2.5 py-0.5 rounded-full bg-vermilion text-white text-[10px] font-extrabold uppercase tracking-wider">Plan Maestro Integrado · FeliCoach AI Academy</span>
                  <h3 class="font-display font-bold text-lg mt-1">${esc(AI_NEXTGEN_METRICS.title)} · ${AI_NEXTGEN_METRICS.duration_months} Meses · ${AI_NEXTGEN_METRICS.weeks_count} Semanas · ${AI_NEXTGEN_METRICS.microlessons_count} Microlecciones</h3>
                  <p class="text-white/75 text-xs mt-0.5">${AI_ACADEMY_ECOSYSTEM.hub.description}</p>
                </div>
                <div class="min-w-[200px] bg-white/10 rounded-2xl p-3">
                  <div class="flex justify-between text-[11px] font-bold">
                    <span>Videos Cargados</span>
                    <span class="text-champagne-light">${prodStats.loadedVideos} / ${prodStats.totalLessons} (${prodStats.percent}%)</span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-white/15 overflow-hidden mt-1.5">
                    <div class="h-full bg-vermilion rounded-full" style="width:${prodStats.percent}%"></div>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                ${(prog.production_plan?.phases || [])
                  .map(
                    (ph) => `
                  <div class="rounded-2xl bg-white/10 border border-white/10 p-3">
                    <strong class="block text-champagne-light text-[11px]">${esc(ph.phase)}</strong>
                    <p class="text-[11px] text-white/80 mt-1 leading-snug">${esc(ph.detail)}</p>
                  </div>
                `
                  )
                  .join('')}
              </div>

              <details class="rounded-2xl bg-white/5 border border-white/10 p-3">
                <summary class="cursor-pointer font-bold text-champagne-light">Ver 12 Pilares y 12 Especializaciones de AI Academy (${AI_NEXTGEN_PILLARS.length} pilares)</summary>
                <div class="mt-3 grid md:grid-cols-2 gap-3 text-[11px]">
                  <div class="grid grid-cols-2 gap-1.5">
                    ${AI_NEXTGEN_PILLARS.map((pl) => `<div class="bg-white/5 rounded-lg p-1.5"><strong>${pl.number}.</strong> ${esc(pl.name)}</div>`).join('')}
                  </div>
                  <div class="flex flex-wrap gap-1.5 content-start">
                    ${AI_ACADEMY_ECOSYSTEM.specializations.map((sp) => `<span class="px-2.5 py-1 rounded-full ${sp.status === 'active' ? 'bg-vermilion text-white font-bold' : 'bg-white/10 text-white/80'}">${esc(sp.name)}</span>`).join('')}
                  </div>
                </div>
              </details>
            </section>`
          : ''
      }

      ${
        quizEditingIdx !== null && sessions[quizEditingIdx]
          ? (() => {
              const qs = sessions[quizEditingIdx];
              const qz = qs.quiz || { title: `Quiz · ${qs.title}`, passing_score: 70, required_to_advance: false, questions: [] };
              return `
                <form id="visualQuizEditorForm" class="shadcn-card p-5 border-2 border-vermilion/40 space-y-3">
                  <div class="flex items-center justify-between">
                    <div>
                      <span class="text-[10px] font-bold uppercase text-vermilion">Editor Visual de Cuestionario</span>
                      <h4 class="font-display font-bold text-base text-obsidian">${esc(qs.title)}</h4>
                    </div>
                    <button type="button" id="btnCloseQuizEditor" class="shadcn-btn shadcn-btn-outline rounded-full text-xs cursor-pointer">Cerrar</button>
                  </div>
                  <div class="grid sm:grid-cols-3 gap-3">
                    <div class="sm:col-span-2">
                      <label class="block font-semibold mb-1">Título del Quiz</label>
                      <input type="text" name="quiz_title" value="${esc(qz.title || '')}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
                    </div>
                    <div>
                      <label class="block font-semibold mb-1">Nota mínima (%)</label>
                      <input type="number" name="passing_score" min="10" max="100" value="${qz.passing_score || 70}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
                    </div>
                  </div>
                  <div id="quizQuestionsRows" class="space-y-2.5">
                    ${(qz.questions || [])
                      .map(
                        (q, qIdx) => `
                      <div class="p-3 rounded-xl bg-alabaster border border-obsidian/10 space-y-2" data-q-row="${qIdx}">
                        <div class="flex justify-between items-center">
                          <strong>Pregunta ${qIdx + 1}</strong>
                          <button type="button" data-del-q="${qIdx}" class="text-red-700 font-bold cursor-pointer">Quitar</button>
                        </div>
                        <input type="text" data-qf="prompt" value="${esc(q.prompt || '')}" placeholder="Enunciado de la pregunta..." class="w-full px-3 py-1.5 rounded-lg border border-obsidian/15 bg-white" />
                        <div class="grid sm:grid-cols-3 gap-2">
                          ${[0, 1, 2]
                            .map(
                              (optIdx) => `
                            <div class="flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-obsidian/15">
                              <input type="radio" name="correct_${qIdx}" value="${optIdx}" ${Number(q.correct_index) === optIdx ? 'checked' : ''} title="Respuesta correcta" />
                              <input type="text" data-qf="opt_${optIdx}" value="${esc(q.options?.[optIdx] || '')}" placeholder="Opción ${optIdx + 1}" class="w-full text-[11px] focus:outline-none" />
                            </div>
                          `
                            )
                            .join('')}
                        </div>
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                  <div class="flex justify-between items-center pt-2">
                    <button type="button" id="btnAddQuizQuestion" class="shadcn-btn shadcn-btn-outline rounded-full text-xs cursor-pointer">+ Agregar Pregunta</button>
                    <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full text-xs cursor-pointer">Guardar Quiz ✓</button>
                  </div>
                </form>
              `;
            })()
          : ''
      }

      <section class="shadcn-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="font-display font-bold text-base text-obsidian">Unidades, Videos &amp; Despliegue por Fecha (${sessions.length})</h3>
            <p class="text-obsidian/60">Pega las URLs de video por lección, ajusta fechas de despliegue o edita el quiz de cada unidad.</p>
          </div>
          <button type="button" id="btnDetailAddSession" class="shadcn-btn shadcn-btn-outline rounded-full text-xs cursor-pointer">+ Agregar Unidad / Sesión</button>
        </div>

        ${
          hasMonths
            ? `<div class="flex flex-wrap gap-1.5">
                <button type="button" data-ai-month="0" class="px-3 py-1.5 rounded-full font-bold cursor-pointer ${aiMonthFilter === 0 ? 'bg-obsidian text-white' : 'bg-alabaster border border-obsidian/15'}">Todos (${sessions.length})</button>
                ${[1, 2, 3, 4, 5, 6]
                  .map(
                    (m) => `<button type="button" data-ai-month="${m}" class="px-3 py-1.5 rounded-full font-bold cursor-pointer ${aiMonthFilter === m ? 'bg-obsidian text-white' : 'bg-alabaster border border-obsidian/15'}">Mes ${m}</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }

        <form id="courseDetailSessionsForm" class="space-y-3">
          <div class="space-y-3" id="detailSessionsList">
            ${visibleSessions
              .map(
                ({ s, origIdx: idx }) => `
              <div class="p-4 rounded-2xl border border-obsidian/15 bg-white space-y-2.5" data-dsess-idx="${idx}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-obsidian text-white font-bold text-[10px]">${s.month_label ? `${esc(s.month_label)} · ` : ''}Unidad ${idx + 1}</span>
                  <div class="flex items-center gap-3">
                    <button type="button" data-open-quiz-ed="${idx}" class="text-vermilion font-bold cursor-pointer hover:underline">
                      ${s.quiz?.questions?.length ? `✎ Editar Quiz (${s.quiz.questions.length} preg.)` : '+ Crear Quiz'}
                    </button>
                    <button type="button" data-del-dsess="${idx}" class="text-red-700 font-bold cursor-pointer">Quitar</button>
                  </div>
                </div>
                <div class="grid sm:grid-cols-3 gap-2">
                  <input type="text" data-dsf="title" value="${esc(s.title || '')}" placeholder="Título" class="sm:col-span-2 px-3 py-1.5 rounded-xl border border-obsidian/15 font-semibold" />
                  <input type="text" data-dsf="duration" value="${esc(s.duration || '2h')}" placeholder="Duración" class="px-3 py-1.5 rounded-xl border border-obsidian/15" />
                </div>
                <div class="grid sm:grid-cols-2 gap-2">
                  <div>
                    <label class="block text-[10px] text-obsidian/60 mb-0.5">Fecha/Hora Despliegue</label>
                    <input type="datetime-local" data-dsf="release_at" value="${toDateTimeLocal(s.release_at)}" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15" />
                  </div>
                  <div class="flex items-end gap-4 pb-1">
                    <label class="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" data-dsf="release_during_enrollment" ${s.release_during_enrollment ? 'checked' : ''} /> Visible desde inscripción
                    </label>
                    <label class="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" data-dsf="require_previous_quiz" ${s.require_previous_quiz ? 'checked' : ''} /> Exige quiz previo
                    </label>
                  </div>
                </div>
                ${
                  Array.isArray(s.lessons) && s.lessons.length > 0
                    ? `<details class="rounded-xl border border-obsidian/10 bg-alabaster/70 p-3">
                        <summary class="cursor-pointer font-bold text-obsidian text-[11px] flex justify-between">
                          <span>🎬 Microlecciones (${s.lessons.filter((l) => String(l.video_url || '').trim()).length}/${s.lessons.length} videos cargados)</span>
                          <span class="text-vermilion">Pegar URLs</span>
                        </summary>
                        <div class="mt-2.5 space-y-1.5">
                          ${s.lessons
                            .map(
                              (lesson, lIdx) => `
                            <div class="grid sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-obsidian/10">
                              <span class="sm:col-span-5 font-semibold truncate">${esc(lesson.title)}</span>
                              <input type="url" data-dlesson-url="${lIdx}" value="${esc(lesson.video_url || '')}" placeholder="https://youtube.com/... o Vimeo / MP4" class="sm:col-span-7 px-2.5 py-1 rounded-lg border border-obsidian/15" />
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
          <div class="flex justify-end pt-2">
            <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full px-6 py-2.5 text-xs font-bold cursor-pointer">Guardar Sesiones &amp; Videos ✓</button>
          </div>
        </form>
      </section>
    </div>
  `;
}

function renderDetailTabParticipantes(prog, ctx) {
  const isWorkshop = isSelectOrWorkshopProgram(prog);
  const requests = (ctx.accessRequests || []).filter(
    (r) => r.program_id === prog.id || r.program_slug === prog.slug
  );
  const logs = (ctx.workshopLogs || []).filter((l) => l.program_id === prog.id);
  const days = Array.isArray(prog.training_days) && prog.training_days.length > 0
    ? prog.training_days
    : (prog.syllabus || []).map((s, idx) => ({ id: `day_${idx + 1}`, day_number: idx + 1, title: s.title, exercises: [] }));
  const totalExCount = days.reduce((acc, d) => acc + (d.exercises?.length || 0), 0);

  const inspectingReq = inspectingExercisesUserId
    ? requests.find((r) => r.user_id === inspectingExercisesUserId)
    : null;
  const inspectingLog = inspectingExercisesUserId
    ? logs.find((l) => l.user_id === inspectingExercisesUserId) || {}
    : null;

  return `
    <div class="space-y-5 text-xs">
      <!-- Barra Alta Rápida + Importador CSV -->
      <section class="shadcn-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-display font-bold text-base text-obsidian">${isWorkshop ? 'Tablero Dinámico del Taller (Asistencia, Ejercicios y Pago Completo)' : 'Participantes Matriculados en el Curso'}</h3>
            <p class="text-obsidian/60">${isWorkshop ? 'Marca asistencia por jornada, revisa respuestas de ejercicios diarios en vivo y registra el pago completo del taller.' : 'Aprueba accesos pendientes o matricula participantes directamente.'}</p>
          </div>
          ${
            requests.some((r) => r.status === 'pending')
              ? `<button type="button" id="btnBatchApproveCourse" class="shadcn-btn bg-emerald-700 hover:bg-emerald-800 text-white rounded-full text-xs cursor-pointer">Aprobar Todos los Pendientes (${requests.filter((r) => r.status === 'pending').length})</button>`
              : ''
          }
        </div>

        <form id="courseQuickEnrollForm" class="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-obsidian/10">
          <input type="email" name="email" required placeholder="correo@participante.com" class="sm:col-span-4 px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
          <input type="text" name="full_name" placeholder="Nombre completo" class="sm:col-span-4 px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster" />
          <select name="access_mode" class="sm:col-span-2 px-2.5 py-2 rounded-xl border border-obsidian/15 bg-alabaster">
            <option value="participant">Participante</option>
            <option value="facilitator">Facilitador</option>
          </select>
          <button type="submit" class="sm:col-span-2 shadcn-btn shadcn-btn-primary rounded-xl text-xs font-bold cursor-pointer">+ Matricular</button>
        </form>
      </section>

      ${
        inspectingReq
          ? `<section class="shadcn-card p-5 border-2 border-vermilion/50 space-y-4 bg-white">
              <div class="flex items-center justify-between gap-2 border-b border-obsidian/10 pb-3">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Respuestas de Ejercicios en Vivo</span>
                  <h4 class="font-display font-bold text-base text-obsidian">${esc(inspectingReq.profiles?.full_name || inspectingReq.applicant_name)} (${esc(inspectingReq.profiles?.email || inspectingReq.invited_email)})</h4>
                </div>
                <button type="button" id="btnCloseExercisesInspector" class="shadcn-btn shadcn-btn-outline rounded-full text-xs cursor-pointer">Cerrar Visor</button>
              </div>
              <div class="grid md:grid-cols-2 gap-4">
                ${days
                  .map(
                    (day, dIdx) => `
                  <div class="p-4 rounded-2xl bg-alabaster/80 border border-obsidian/10 space-y-2.5">
                    <strong class="block text-sm text-obsidian">${esc(day.title || `Día ${dIdx + 1}`)}</strong>
                    ${
                      (day.exercises || []).length === 0
                        ? `<p class="text-obsidian/55 italic">Sin ejercicios configurados para este día.</p>`
                        : (day.exercises || [])
                            .map((ex) => {
                              const ans = inspectingLog?.exercise_responses?.[ex.id] || '';
                              return `
                                <div class="p-2.5 rounded-xl bg-white border border-obsidian/10">
                                  <p class="font-semibold text-obsidian/80">${esc(ex.label)}</p>
                                  <p class="mt-1 ${ans ? 'text-obsidian' : 'text-obsidian/40 italic'}">${ans ? esc(ans) : 'Sin respuesta registrada aún.'}</p>
                                </div>
                              `;
                            })
                            .join('')
                    }
                  </div>
                `
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }

      <section class="shadcn-card p-4 sm:p-5">
        ${
          requests.length === 0
            ? `<div class="py-8 text-center text-obsidian/60">No hay participantes inscritos en este programa todavía. Usa "+ Matricular" arriba o comparte el QR de registro.</div>`
            : `<div class="fc-table-region">
                <table class="fc-table">
                  <thead>
                    <tr>
                      <th>Participante</th>
                      <th>Acceso</th>
                      ${isWorkshop ? `<th>Pago Taller Completo</th><th>Asistencia (${days.length}d)</th><th>Ejercicios</th>` : ''}
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${requests
                      .map((r) => {
                        const prof = r.profiles || r.applicant_profile || {};
                        const log = logs.find((l) => l.user_id && l.user_id === r.user_id) || {};
                        const paySt = log.payment_status || 'pending';
                        const attMap = log.attendance_by_day || {};
                        const exDone = Number(log.exercises_completed_count || 0);
                        const canTrack = Boolean(r.user_id);
                        return `
                          <tr>
                            <td>
                              <strong class="block text-obsidian">${esc(prof.full_name || r.applicant_name || 'Sin nombre')}</strong>
                              <span class="text-[11px] text-obsidian/60">${esc(prof.email || r.invited_email)}</span>
                            </td>
                            <td>
                              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                r.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : r.status === 'pending'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-red-100 text-red-900'
                              }">${esc(r.status)}</span>
                            </td>
                            ${
                              isWorkshop
                                ? `
                              <td>
                                ${
                                  canTrack
                                    ? `<div class="flex items-center gap-1.5">
                                        <select data-wpl-pay="${esc(r.user_id)}" class="px-2 py-1 rounded-lg border border-obsidian/15 bg-alabaster text-[11px] font-bold">
                                          <option value="pending" ${paySt === 'pending' ? 'selected' : ''}>Pendiente</option>
                                          <option value="partial" ${paySt === 'partial' ? 'selected' : ''}>Abono</option>
                                          <option value="paid" ${paySt === 'paid' ? 'selected' : ''}>Pagado ✓</option>
                                          <option value="corporate_covered" ${paySt === 'corporate_covered' ? 'selected' : ''}>Empresa</option>
                                        </select>
                                        <input type="number" data-wpl-amt="${esc(r.user_id)}" value="${Number(log.amount_paid || 0)}" placeholder="$" class="w-16 px-2 py-1 rounded-lg border border-obsidian/15 text-[11px]" title="Monto pagado" />
                                      </div>`
                                    : `<span class="text-[11px] text-obsidian/45">Pendiente registro</span>`
                                }
                              </td>
                              <td>
                                ${
                                  canTrack
                                    ? `<div class="flex flex-wrap gap-1.5">
                                        ${days
                                          .map(
                                            (d, idx) => `
                                          <label class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-alabaster border border-obsidian/15 cursor-pointer text-[10px] font-bold">
                                            <input type="checkbox" data-wpl-att="${esc(r.user_id)}" data-day-id="${esc(d.id || `day_${idx + 1}`)}" ${attMap[d.id || `day_${idx + 1}`] ? 'checked' : ''} />
                                            <span>D${idx + 1}</span>
                                          </label>
                                        `
                                          )
                                          .join('')}
                                      </div>`
                                    : '—'
                                }
                              </td>
                              <td>
                                ${
                                  canTrack
                                    ? `<button type="button" data-inspect-ex="${esc(r.user_id)}" class="px-2.5 py-1 rounded-full border border-obsidian/20 hover:border-vermilion font-bold text-[11px] cursor-pointer">
                                        ${exDone}${totalExCount ? `/${totalExCount}` : ''} Ver ↗
                                      </button>`
                                    : '—'
                                }
                              </td>
                            `
                                : ''
                            }
                            <td>
                              <div class="flex flex-wrap gap-1.5">
                                ${
                                  r.status !== 'approved'
                                    ? `<button type="button" data-quick-approve-acc="${esc(r.id)}" class="px-2.5 py-1 rounded-full bg-emerald-700 text-white font-bold text-[11px] cursor-pointer">Aprobar</button>`
                                    : `<button type="button" data-quick-revoke-acc="${esc(r.id)}" class="px-2.5 py-1 rounded-full bg-alabaster border border-obsidian/15 text-[11px] cursor-pointer">Pausar</button>`
                                }
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </section>
    </div>
  `;
}

function renderDetailTabPagos(prog, ctx) {
  const isWorkshop = isSelectOrWorkshopProgram(prog);
  const pr = prog.pricing_config || { billing_type: 'free', price_amount: 0, currency: 'USD' };
  const orders = (ctx.orders || []).filter(
    (o) => o.program_id === prog.id || o.program_slug === prog.slug
  );

  return `
    <div class="grid lg:grid-cols-12 gap-5 text-xs items-start">
      <form id="courseDetailPricingForm" class="lg:col-span-5 shadcn-card p-5 space-y-3">
        <h3 class="font-display font-bold text-base text-obsidian">Tarifa &amp; Regla de Cobro</h3>
        <p class="text-obsidian/60">${isWorkshop ? 'En talleres selectos/presenciales este valor corresponde al taller completo (o convenio empresarial).' : 'Valor individual 1-a-1 en plataforma para este curso virtual.'}</p>
        <div>
          <label class="block font-semibold mb-1">Modalidad</label>
          <select name="billing_type" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster">
            <option value="one_time" ${pr.billing_type === 'one_time' ? 'selected' : ''}>Pago Único (Completo)</option>
            <option value="subscription" ${pr.billing_type === 'subscription' ? 'selected' : ''}>Suscripción Mensual</option>
            <option value="corporate_code" ${pr.billing_type === 'corporate_code' ? 'selected' : ''}>Convenio / Grupo Selecto B2B</option>
            <option value="free" ${pr.billing_type === 'free' ? 'selected' : ''}>Gratis (Free)</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-semibold mb-1">Valor</label>
            <input type="number" step="0.01" min="0" name="price_amount" value="${Number(pr.price_amount || 0)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
          </div>
          <div>
            <label class="block font-semibold mb-1">Moneda</label>
            <select name="currency" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-alabaster">
              <option value="USD" ${pr.currency === 'USD' ? 'selected' : ''}>USD</option>
              <option value="COP" ${pr.currency === 'COP' ? 'selected' : ''}>COP</option>
              <option value="MXN" ${pr.currency === 'MXN' ? 'selected' : ''}>MXN</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block font-semibold mb-1">Link de Checkout / Stripe</label>
          <input type="url" name="checkout_url" value="${esc(pr.checkout_url || '')}" placeholder="https://buy.stripe.com/..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15" />
        </div>
        <button type="submit" class="shadcn-btn shadcn-btn-primary rounded-full w-full text-xs font-bold cursor-pointer">Guardar Tarifa ✓</button>
        ${
          isWorkshop
            ? `<button type="button" id="btnGoDocumentsFromCourse" class="shadcn-btn shadcn-btn-outline rounded-full w-full text-xs font-bold cursor-pointer">Emitir Cuenta de Cobro en Documentos →</button>`
            : ''
        }
      </form>

      <div class="lg:col-span-7 shadcn-card p-5 space-y-3">
        <h3 class="font-display font-bold text-base text-obsidian">Órdenes Registradas de este Programa (${orders.length})</h3>
        ${
          orders.length === 0
            ? `<p class="text-obsidian/60 py-4">Sin órdenes registradas aún en plataforma para este curso.</p>`
            : `<div class="fc-table-region">
                <table class="fc-table">
                  <thead><tr><th>Participante</th><th>Monto</th><th>Estado</th><th>Acción</th></tr></thead>
                  <tbody>
                    ${orders
                      .map(
                        (o) => `
                      <tr>
                        <td><strong>${esc(o.profiles?.full_name || 'Participante')}</strong><span class="block text-[11px] text-obsidian/60">${esc(o.profiles?.email || '')}</span></td>
                        <td>${esc(o.currency)} $${o.amount}</td>
                        <td><span class="px-2 py-0.5 rounded-full font-bold ${o.status === 'paid' || o.status === 'active_subscription' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}">${esc(o.status)}</span></td>
                        <td>
                          <button type="button" data-d-ord-paid="${esc(o.id)}" class="px-2.5 py-1 rounded-full bg-emerald-700 text-white font-bold cursor-pointer">Marcar Pagado</button>
                        </td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    </div>
  `;
}

function renderDetailTabCertificado(prog, ctx) {
  const certs = (ctx.certRequests || []).filter(
    (c) => c.program_id === prog.id || c.program_slug === prog.slug
  );
  const cfg = prog.certificate_config || {};

  return `
    <div class="space-y-4 text-xs">
      <section class="shadcn-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 class="font-display font-bold text-base text-obsidian">Certificados &amp; Diseño de este Programa</h3>
          <p class="text-obsidian/65">Diseño activo: <strong>${esc(cfg.design_key || 'editorial')}</strong> · Disposición: <strong>${esc(cfg.layout_mode || 'centered')}</strong> · Ventana: ${prog.cert_grace_days ?? 7} días post-cierre.</p>
        </div>
        <button type="button" id="btnOpenCertStudioForCourse" class="shadcn-btn shadcn-btn-primary rounded-full text-xs font-bold cursor-pointer">
          Personalizar en Estudio de Certificados →
        </button>
      </section>

      <section class="shadcn-card p-5 space-y-3">
        <h4 class="font-display font-bold text-sm text-obsidian">Solicitudes y Certificados Emitidos (${certs.length})</h4>
        ${
          certs.length === 0
            ? `<p class="text-obsidian/60 py-4">Ningún participante ha solicitado certificado en este programa todavía.</p>`
            : `<div class="space-y-2">
                ${certs
                  .map(
                    (c) => `
                  <div class="p-3 rounded-2xl bg-alabaster flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <strong class="block text-obsidian">${esc(c.recipient_name)}</strong>
                      <span class="text-obsidian/60">${esc(c.certificate_code || 'Sin código')} · ${c.hours}h</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="px-2.5 py-0.5 rounded-full font-bold ${c.status === 'approved_signed' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}">${esc(c.status)}</span>
                      <button type="button" data-detail-sign-cert="${esc(c.id)}" class="shadcn-btn shadcn-btn-outline rounded-full text-xs cursor-pointer">Revisar / Firmar</button>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </section>
    </div>
  `;
}

function renderCourseDetailWorkspace(host, ctx, prog) {
  const mode = getProgramDeliveryMode(prog);
  const meta = DELIVERY_MODE_META[mode];
  const isWorkshop = isSelectOrWorkshopProgram(prog);

  const tabs = [
    { id: 'resumen', label: 'Resumen & Landing' },
    { id: 'config', label: 'Configuración & Portada' },
    { id: 'contenido', label: isWorkshop ? 'Jornadas & Ejercicios' : prog.slug === 'ai-nextgen-2026' ? 'Plan AI Academy & Videos' : 'Unidades, Videos & Quizzes' },
    { id: 'participantes', label: isWorkshop ? 'Control en Vivo (Asistencia/Ejercicios)' : 'Participantes' },
    { id: 'pagos', label: 'Pagos & Cobros' },
    { id: 'certificado', label: 'Certificados' }
  ];

  host.innerHTML = `
    <div class="space-y-5">
      <!-- Breadcrumb + Header del Curso -->
      <section class="shadcn-card p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button type="button" id="btnBackToCatalog" class="inline-flex items-center gap-1.5 text-xs font-bold text-obsidian/70 hover:text-vermilion cursor-pointer">
            ← Volver a Cursos y Talleres
          </button>
          <div class="flex flex-wrap items-center gap-2">
            ${prog.is_flagship ? `<span class="px-2.5 py-0.5 rounded-full bg-vermilion text-white text-[10px] font-extrabold uppercase">🏆 Programa Insignia</span>` : ''}
            <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}">${esc(meta.label)}</span>
          </div>
        </div>

        <div class="flex flex-col md:flex-row md:items-center gap-4">
          <img src="${esc(prog.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="${esc(prog.title)}" class="w-full md:w-28 h-24 rounded-2xl object-cover border border-obsidian/10 shrink-0" />
          <div class="min-w-0 flex-1">
            <span class="text-[11px] font-mono text-obsidian/55 uppercase">${esc(prog.client_name)} · ${esc(prog.version_folder)} · Cód: ${esc(prog.access_code || '—')}</span>
            <h1 class="font-display font-extrabold text-xl sm:text-2xl text-obsidian leading-tight mt-0.5">${esc(prog.title)}</h1>
            <p class="text-xs text-obsidian/65 mt-1 line-clamp-2">${esc(prog.subtitle || prog.description)}</p>
          </div>
        </div>

        <!-- Tabs Internas del Workspace -->
        <div class="mt-5 pt-4 border-t border-obsidian/10 flex flex-wrap gap-1.5">
          ${tabs
            .map(
              (t) => `
            <button type="button" data-detail-tab="${t.id}" class="px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              detailTab === t.id
                ? 'bg-obsidian text-white shadow-sm'
                : 'bg-alabaster hover:bg-obsidian/10 text-obsidian/80'
            }">${t.label}</button>
          `
            )
            .join('')}
        </div>
      </section>

      <!-- Cuerpo de la Pestaña Activa -->
      <div id="courseDetailBody">
        ${
          detailTab === 'config'
            ? renderDetailTabConfig(prog, ctx)
            : detailTab === 'contenido'
              ? renderDetailTabContenido(prog)
              : detailTab === 'participantes'
                ? renderDetailTabParticipantes(prog, ctx)
                : detailTab === 'pagos'
                  ? renderDetailTabPagos(prog, ctx)
                  : detailTab === 'certificado'
                    ? renderDetailTabCertificado(prog, ctx)
                    : renderDetailTabResumen(prog, ctx)
        }
      </div>
    </div>
  `;

  // Bindings globales del workspace
  host.querySelector('#btnBackToCatalog')?.addEventListener('click', () => {
    resetCourseDetailWorkspace();
    renderProgramsWorkspaceModule(host, ctx);
  });

  host.querySelectorAll('[data-detail-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      detailTab = btn.dataset.detailTab;
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelector('#btnDetailQrOpen')?.addEventListener('click', () => openQrDialogForProgram(prog));

  // Tab: Config
  host.querySelector('#detailCoverFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let url = '';
    try {
      url = await uploadAcademyAsset(file, 'logos');
    } catch {
      url = await readFileAsDataUrl(file);
    }
    const inp = host.querySelector('#detailCoverUrlInput');
    const img = host.querySelector('#detailCoverPreviewImg');
    if (inp && url) inp.value = url;
    if (img && url) img.src = url;
    showToast('Portada cargada ✓', 'success');
  });

  host.querySelector('#btnDetailDeleteProg')?.addEventListener('click', async () => {
    if (!confirm(`¿Eliminar "${prog.title}"?`)) return;
    await deleteProgram(prog.id, ctx.profile);
    resetCourseDetailWorkspace();
    showToast('Programa eliminado.');
    await ctx.onRefresh?.();
  });

  host.querySelector('#courseDetailConfigForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const allyIds = Array.from(form.querySelectorAll('[name="detail_ally"]:checked')).map((c) => c.value);
    const signerIds = Array.from(form.querySelectorAll('[name="detail_signer"]:checked')).map((c) => c.value);
    try {
      const sd = fd.get('start_date');
      const ed = fd.get('end_date');
      await saveProgram(
        {
          ...prog,
          delivery_mode: fd.get('delivery_mode'),
          kind: fd.get('delivery_mode') === 'virtual_course' ? 'course' : 'workshop',
          max_capacity: fd.get('max_capacity') ? Number(fd.get('max_capacity')) : null,
          access_code: fd.get('access_code'),
          title: fd.get('title'),
          subtitle: fd.get('subtitle'),
          description: fd.get('description'),
          cover_url: fd.get('cover_url') || prog.cover_url,
          is_flagship: fd.get('is_flagship') === 'on',
          client_name: fd.get('client_name'),
          duration_hours: Number(fd.get('duration_hours') || prog.duration_hours),
          start_date: sd ? new Date(`${sd}T00:00:00-05:00`).toISOString() : prog.start_date,
          end_date: ed ? new Date(`${ed}T23:59:59-05:00`).toISOString() : prog.end_date,
          is_public: fd.get('is_public') === 'on',
          registration_open: fd.get('registration_open') === 'on',
          show_public_qr: fd.get('show_public_qr') === 'on',
          has_certificate: fd.get('has_certificate') === 'on',
          ally_ids: allyIds.length ? allyIds : prog.ally_ids,
          signer_ids: signerIds.length ? signerIds : prog.signer_ids
        },
        ctx.profile
      );
      showToast('Configuración guardada ✓', 'success');
      await ctx.onRefresh?.();
    } catch (err) {
      showToast(err.message || 'Error guardando configuración.', 'error');
    }
  });

  // Tab: Contenido — Talleres (Jornadas y Ejercicios Diarios)
  host.querySelector('#btnAddTrainingDay')?.addEventListener('click', () => {
    const days = Array.isArray(prog.training_days) ? [...prog.training_days] : [];
    const nextN = days.length + 1;
    days.push({
      id: `day_${nextN}_${Date.now().toString().slice(-3)}`,
      day_number: nextN,
      title: `Día ${nextN} · Nueva Jornada de Entrenamiento`,
      hours: '8h',
      focus: 'Dinámica práctica y reflexión del día.',
      exercises: [{ id: `d${nextN}_e1_${Date.now().toString().slice(-3)}`, label: 'Principal compromiso o aprendizaje de hoy:', placeholder: 'Escribe tu respuesta...' }]
    });
    prog.training_days = days;
    renderCourseDetailWorkspace(host, ctx, prog);
  });

  host.querySelectorAll('[data-del-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.delDay);
      prog.training_days = (prog.training_days || []).filter((_, i) => i !== idx);
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelectorAll('[data-add-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dIdx = Number(btn.dataset.addEx);
      const day = prog.training_days?.[dIdx];
      if (!day) return;
      day.exercises = [...(day.exercises || []), { id: `ex_${dIdx}_${Date.now().toString().slice(-4)}`, label: 'Nuevo ejercicio:', placeholder: 'Respuesta del participante...' }];
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelectorAll('[data-del-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [dIdx, eIdx] = btn.dataset.delEx.split(':').map(Number);
      const day = prog.training_days?.[dIdx];
      if (!day) return;
      day.exercises = (day.exercises || []).filter((_, i) => i !== eIdx);
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelector('#workshopDaysEditorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cards = Array.from(e.currentTarget.querySelectorAll('[data-day-card]'));
    const nextDays = cards.map((card, dIdx) => {
      const origDay = prog.training_days?.[dIdx] || {};
      const exRows = Array.from(card.querySelectorAll('[data-ex-row]'));
      const exercises = exRows.map((row, eIdx) => {
        const origEx = origDay.exercises?.[eIdx] || {};
        return {
          id: origEx.id || `d${dIdx + 1}_e${eIdx + 1}_${Date.now().toString().slice(-3)}`,
          label: row.querySelector('[data-ef="label"]')?.value.trim() || 'Ejercicio',
          placeholder: row.querySelector('[data-ef="placeholder"]')?.value.trim() || ''
        };
      });
      return {
        id: origDay.id || `day_${dIdx + 1}`,
        day_number: dIdx + 1,
        title: card.querySelector('[data-df="title"]')?.value.trim() || `Día ${dIdx + 1}`,
        hours: card.querySelector('[data-df="hours"]')?.value.trim() || '8h',
        focus: card.querySelector('[data-df="focus"]')?.value.trim() || '',
        exercises
      };
    });
    await saveProgram({ ...prog, training_days: nextDays }, ctx.profile);
    showToast('Jornadas y ejercicios diarios guardados ✓', 'success');
    await ctx.onRefresh?.();
  });

  // Tab: Contenido — Cursos Virtuales (Meses, Videos, Quizzes)
  host.querySelectorAll('[data-ai-month]').forEach((btn) => {
    btn.addEventListener('click', () => {
      aiMonthFilter = Number(btn.dataset.aiMonth || 0);
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelector('#btnDetailAddSession')?.addEventListener('click', () => {
    const list = Array.isArray(prog.syllabus) ? [...prog.syllabus] : [];
    list.push({
      id: `s${list.length + 1}`,
      title: `Unidad ${list.length + 1} · Nueva Sesión`,
      duration: '2h',
      release_at: new Date().toISOString(),
      release_during_enrollment: true,
      summary: ''
    });
    prog.syllabus = list;
    renderCourseDetailWorkspace(host, ctx, prog);
  });

  host.querySelectorAll('[data-del-dsess]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.delDsess);
      prog.syllabus = (prog.syllabus || []).filter((_, i) => i !== idx);
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelectorAll('[data-open-quiz-ed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      quizEditingIdx = Number(btn.dataset.openQuizEd);
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelector('#btnCloseQuizEditor')?.addEventListener('click', () => {
    quizEditingIdx = null;
    renderCourseDetailWorkspace(host, ctx, prog);
  });

  host.querySelector('#btnAddQuizQuestion')?.addEventListener('click', () => {
    const sess = prog.syllabus?.[quizEditingIdx];
    if (!sess) return;
    sess.quiz = sess.quiz || { title: `Quiz · ${sess.title}`, passing_score: 70, questions: [] };
    sess.quiz.questions = [
      ...(sess.quiz.questions || []),
      { id: `q_${Date.now()}`, prompt: 'Nueva pregunta', options: ['Opción A', 'Opción B', 'Opción C'], correct_index: 0 }
    ];
    renderCourseDetailWorkspace(host, ctx, prog);
  });

  host.querySelectorAll('[data-del-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sess = prog.syllabus?.[quizEditingIdx];
      if (!sess?.quiz) return;
      const qIdx = Number(btn.dataset.delQ);
      sess.quiz.questions = sess.quiz.questions.filter((_, i) => i !== qIdx);
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelector('#visualQuizEditorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const sess = prog.syllabus?.[quizEditingIdx];
    if (!sess) return;
    const fd = new FormData(form);
    const questions = Array.from(form.querySelectorAll('[data-q-row]')).map((row, idx) => {
      const prompt = row.querySelector('[data-qf="prompt"]')?.value.trim() || '';
      const options = [0, 1, 2].map((o) => row.querySelector(`[data-qf="opt_${o}"]`)?.value.trim() || `Opción ${o + 1}`);
      const checkedRadio = row.querySelector(`input[name="correct_${idx}"]:checked`);
      return {
        id: sess.quiz?.questions?.[idx]?.id || `q_${idx + 1}`,
        prompt,
        options,
        correct_index: checkedRadio ? Number(checkedRadio.value) : 0
      };
    });
    sess.quiz = {
      title: String(fd.get('quiz_title') || `Quiz · ${sess.title}`),
      passing_score: Number(fd.get('passing_score') || 70),
      required_to_advance: Boolean(sess.quiz?.required_to_advance),
      questions
    };
    await saveProgram({ ...prog, syllabus: prog.syllabus }, ctx.profile);
    quizEditingIdx = null;
    showToast('Cuestionario guardado ✓', 'success');
    await ctx.onRefresh?.();
  });

  host.querySelector('#courseDetailSessionsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sessions = prog.syllabus || [];
    const editedMap = new Map();
    e.currentTarget.querySelectorAll('[data-dsess-idx]').forEach((row) => {
      const idx = Number(row.dataset.dsessIdx);
      const orig = sessions[idx] || { id: `s${idx + 1}` };
      const rel = row.querySelector('[data-dsf="release_at"]')?.value;
      const lessonInputs = Array.from(row.querySelectorAll('[data-dlesson-url]'));
      const updatedLessons = Array.isArray(orig.lessons)
        ? orig.lessons.map((lesson, lIdx) => {
            const inp = lessonInputs.find((el) => Number(el.dataset.dlessonUrl) === lIdx);
            const urlVal = inp ? inp.value.trim() : lesson.video_url || '';
            return { ...lesson, video_url: urlVal, status: urlVal ? 'published' : 'pending_video' };
          })
        : orig.lessons;

      editedMap.set(idx, {
        ...orig,
        title: row.querySelector('[data-dsf="title"]')?.value.trim() || orig.title,
        duration: row.querySelector('[data-dsf="duration"]')?.value.trim() || orig.duration,
        release_at: rel ? new Date(rel).toISOString() : orig.release_at,
        release_during_enrollment: Boolean(row.querySelector('[data-dsf="release_during_enrollment"]')?.checked),
        require_previous_quiz: Boolean(row.querySelector('[data-dsf="require_previous_quiz"]')?.checked),
        lessons: updatedLessons
      });
    });
    const nextSyllabus = sessions.map((orig, idx) => editedMap.get(idx) || orig);
    await saveProgram({ ...prog, syllabus: nextSyllabus }, ctx.profile);
    showToast('Unidades y URLs de video guardadas ✓', 'success');
    await ctx.onRefresh?.();
  });

  // Tab: Participantes & Control Dinámico del Taller
  host.querySelector('#courseQuickEnrollForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await adminGrantDirectAccess({
      email: String(fd.get('email')),
      fullName: String(fd.get('full_name') || ''),
      program: prog,
      accessMode: String(fd.get('access_mode') || 'participant'),
      actor: ctx.profile
    });
    showToast('Participante matriculado ✓', 'success');
    await ctx.onRefresh?.();
  });

  host.querySelector('#btnBatchApproveCourse')?.addEventListener('click', async () => {
    const pendings = (ctx.accessRequests || []).filter(
      (r) => (r.program_id === prog.id || r.program_slug === prog.slug) && r.status === 'pending'
    );
    for (const r of pendings) {
      await reviewAccessRequest({ requestId: r.id, status: 'approved', accessMode: r.access_mode || 'participant', actor: ctx.profile });
    }
    showToast(`${pendings.length} participante(s) aprobados ✓`, 'success');
    await ctx.onRefresh?.();
  });

  host.querySelectorAll('[data-quick-approve-acc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await reviewAccessRequest({ requestId: btn.dataset.quickApproveAcc, status: 'approved', actor: ctx.profile });
      showToast('Acceso aprobado ✓', 'success');
      await ctx.onRefresh?.();
    });
  });

  host.querySelectorAll('[data-quick-revoke-acc]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await reviewAccessRequest({ requestId: btn.dataset.quickRevokeAcc, status: 'rejected', actor: ctx.profile });
      showToast('Acceso pausado.', 'info');
      await ctx.onRefresh?.();
    });
  });

  host.querySelectorAll('[data-wpl-pay]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const uid = sel.dataset.wplPay;
      await upsertWorkshopParticipantLog({ program_id: prog.id, user_id: uid, payment_status: sel.value }, ctx.profile);
      showToast('Estado de pago del taller actualizado ✓', 'success');
      await ctx.onRefresh?.();
    });
  });

  host.querySelectorAll('[data-wpl-amt]').forEach((inp) => {
    inp.addEventListener('change', async () => {
      const uid = inp.dataset.wplAmt;
      await upsertWorkshopParticipantLog({ program_id: prog.id, user_id: uid, amount_paid: Number(inp.value || 0) }, ctx.profile);
      showToast('Monto abonado actualizado ✓', 'success');
    });
  });

  host.querySelectorAll('[data-wpl-att]').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const uid = chk.dataset.wplAtt;
      const dayId = chk.dataset.dayId;
      await upsertWorkshopParticipantLog(
        { program_id: prog.id, user_id: uid, attendance_by_day: { [dayId]: chk.checked } },
        ctx.profile
      );
      showToast('Asistencia actualizada ✓', 'success');
    });
  });

  host.querySelectorAll('[data-inspect-ex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      inspectingExercisesUserId = btn.dataset.inspectEx;
      renderCourseDetailWorkspace(host, ctx, prog);
    });
  });

  host.querySelector('#btnCloseExercisesInspector')?.addEventListener('click', () => {
    inspectingExercisesUserId = null;
    renderCourseDetailWorkspace(host, ctx, prog);
  });

  // Tab: Pagos
  host.querySelector('#courseDetailPricingForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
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
      ctx.profile
    );
    showToast('Tarifa del programa actualizada ✓', 'success');
    await ctx.onRefresh?.();
  });

  host.querySelector('#btnGoDocumentsFromCourse')?.addEventListener('click', () => {
    ctx.onNavigate?.('documents');
  });

  host.querySelectorAll('[data-d-ord-paid]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await updateOrderStatus(btn.dataset.dOrdPaid, 'paid', ctx.profile);
      showToast('Orden marcada como pagada ✓', 'success');
      await ctx.onRefresh?.();
    });
  });

  // Tab: Certificados
  host.querySelector('#btnOpenCertStudioForCourse')?.addEventListener('click', () => {
    ctx.onOpenCertStudio?.(prog.id);
  });

  host.querySelectorAll('[data-detail-sign-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.onOpenSignCertModal?.(btn.dataset.detailSignCert);
    });
  });
}

export function renderProgramsWorkspaceModule(host, ctx) {
  const target = selectedProgramId
    ? (ctx.programs || []).find((p) => p.id === selectedProgramId)
    : null;

  if (target) {
    renderCourseDetailWorkspace(host, ctx, target);
    return;
  }
  selectedProgramId = null;
  renderCatalogGrid(host, ctx);
}
