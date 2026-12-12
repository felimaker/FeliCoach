// ============================================================================
// FeliCoach Admin CRM · Módulo Inicio CRM (Overview Ejecutivo Cross-Módulo)
// ============================================================================
import {
  DELIVERY_MODE_META,
  getProgramDeliveryMode,
  isProgramInActivePeriod,
  isSelectOrWorkshopProgram
} from '/js/shared/lmsService.js';
import { getAcademyProductionStats } from '/js/shared/aiAcademyData.js';
import { formatBillingCurrency } from '/js/shared/billingDocsService.js';
import { esc, formatDateShort } from '/js/shared/dialogUtils.js';

export function renderOverviewModule(host, ctx) {
  const programs = ctx.programs || [];
  const accessReqs = ctx.accessRequests || [];
  const certReqs = ctx.certRequests || [];
  const orders = ctx.orders || [];
  const storeOrders = ctx.storeOrders || [];
  const billingDocs = ctx.billingDocuments || [];
  const socialLeads = ctx.socialLeads || [];
  const workshopLogs = ctx.workshopLogs || [];
  const auditLogs = ctx.auditLogs || [];
  const users = ctx.users || [];

  const activePrograms = programs.filter((p) => isProgramInActivePeriod(p));
  const selectPrograms = programs.filter((p) => isSelectOrWorkshopProgram(p));
  const virtualPrograms = programs.filter((p) => !isSelectOrWorkshopProgram(p));

  const pendingAccess = accessReqs.filter((r) => r.status === 'pending').length;
  const pendingCerts = certReqs.filter((c) => c.status === 'pending').length;
  const signedCerts = certReqs.filter((c) => c.status === 'approved_signed').length;
  const newLeads = socialLeads.filter((l) => l.status === 'new').length;

  const usdOrdersPaid = orders
    .filter((o) => (o.status === 'paid' || o.status === 'active_subscription') && (o.currency || 'USD') === 'USD')
    .reduce((acc, o) => acc + Number(o.amount || 0), 0);
  const storeTotal = storeOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
  const workshopCollectedUsd = workshopLogs.reduce((acc, l) => acc + Number(l.amount_paid || 0), 0);
  const copBillingDocs = billingDocs
    .filter((d) => d.currency !== 'USD' && d.status !== 'cancelled')
    .reduce((acc, d) => acc + Number(d.total_amount || 0), 0);

  const flagshipWorkshop =
    programs.find((p) => p.slug === 'liderazgo-transformacional-basico-32h') ||
    programs.find((p) => isSelectOrWorkshopProgram(p) && p.is_flagship) ||
    selectPrograms[0];

  const flagshipCourse =
    programs.find((p) => p.slug === 'ai-nextgen-2026') ||
    programs.find((p) => !isSelectOrWorkshopProgram(p) && p.is_flagship) ||
    virtualPrograms[0];

  const aiStats = flagshipCourse ? getAcademyProductionStats(flagshipCourse.syllabus || []) : null;

  const renderFlagshipCard = (prog, kindBadge, extraBodyHtml, targetTab) => {
    if (!prog) return '';
    const mode = getProgramDeliveryMode(prog);
    const meta = DELIVERY_MODE_META[mode];
    const enrolled = accessReqs.filter(
      (r) => (r.program_id === prog.id || r.program_slug === prog.slug) && r.status === 'approved'
    ).length;
    const pr = prog.pricing_config || {};
    const priceLabel =
      pr.billing_type === 'corporate_code'
        ? 'Convenio B2B'
        : pr.billing_type === 'free'
          ? 'FREE'
          : `${pr.currency || 'USD'} $${Number(pr.price_amount || 0)}${pr.billing_type === 'subscription' ? '/mes' : ''}`;

    return `
      <article class="shadcn-card overflow-hidden flex flex-col border-2 border-obsidian/10 hover:border-vermilion/40 transition-all shadow-sm">
        <div class="relative h-40 bg-obsidian overflow-hidden">
          <img src="${esc(prog.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="${esc(prog.title)}" class="w-full h-full object-cover opacity-90" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>
          <div class="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <span class="px-2.5 py-1 rounded-full bg-vermilion text-white text-[10px] font-extrabold uppercase tracking-wider shadow">${esc(kindBadge)}</span>
            <span class="px-2.5 py-1 rounded-full bg-white/90 text-obsidian text-[10px] font-bold">${esc(meta.shortLabel)}</span>
          </div>
          <div class="absolute bottom-3 left-4 right-4 text-white">
            <h3 class="font-display font-extrabold text-base sm:text-lg leading-snug line-clamp-1">${esc(prog.title)}</h3>
            <p class="text-[11px] text-white/80 line-clamp-1">${esc(prog.subtitle || prog.client_name)}</p>
          </div>
        </div>
        <div class="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between bg-card text-xs">
          <div class="grid grid-cols-3 gap-2 text-center bg-alabaster rounded-2xl p-2.5">
            <div><span class="text-[10px] text-obsidian/55 block">Duración</span><strong>${prog.duration_hours}h</strong></div>
            <div><span class="text-[10px] text-obsidian/55 block">Inscritos</span><strong>${enrolled}${prog.max_capacity ? ` / ${prog.max_capacity}` : ''}</strong></div>
            <div><span class="text-[10px] text-obsidian/55 block">Cobro</span><strong class="text-vermilion">${esc(priceLabel)}</strong></div>
          </div>
          ${extraBodyHtml}
          <div class="flex flex-wrap gap-2 pt-1">
            <button type="button" data-open-prog="${esc(prog.id)}" data-prog-tab="${esc(targetTab)}" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex-1 cursor-pointer">
              Abrir Workspace →
            </button>
            <a href="/taller.html?slug=${encodeURIComponent(prog.slug)}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">
              Landing ↗
            </a>
          </div>
        </div>
      </article>
    `;
  };

  host.innerHTML = `
    <div class="space-y-6">
      <!-- Banner CRM Contextual -->
      <section class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-obsidian via-charcoal to-obsidian text-white p-6 sm:p-7 border border-white/10 shadow-xl">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-champagne-light mb-2">
              <span>Centro de Comando CRM · Arquitectura Dual</span>
            </div>
            <h1 class="font-display font-extrabold text-xl sm:text-2xl tracking-tight">FeliCoach Academy &amp; Business CRM</h1>
            <p class="text-xs sm:text-sm text-white/75 mt-1 max-w-2xl">
              Control integral de tus dos estructuras: <strong>Talleres &amp; Grupos Selectos</strong> (asistencia, ejercicios diarios y pago completo) y <strong>Cursos Virtuales 1-a-1</strong> (módulos, videos, quizzes y suscripciones).
            </p>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <button type="button" id="ovNewProgBtn" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full px-4 py-2.5 text-xs font-bold cursor-pointer">+ Nuevo Curso / Taller</button>
            <button type="button" data-ov-nav="documents" class="shadcn-btn bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-full px-4 py-2.5 text-xs font-bold cursor-pointer">+ Cuenta de Cobro</button>
            <a href="/instagram/index.html" target="_blank" rel="noopener" class="shadcn-btn bg-white/10 hover:bg-white/20 text-champagne-light border border-white/15 rounded-full px-4 py-2.5 text-xs font-bold">felicoach.com/instagram ↗</a>
          </div>
        </div>
      </section>

      <!-- KPIs Consolidados Cross-Módulo -->
      <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="shadcn-card p-4 sm:p-5 cursor-pointer hover:border-obsidian/30 transition-all" data-ov-nav="programs">
          <span class="text-[11px] font-bold uppercase tracking-wider text-obsidian/55 block">Ecosistema Formativo</span>
          <strong class="font-display text-2xl font-extrabold text-obsidian mt-1 block">${activePrograms.length} <span class="text-xs font-normal text-obsidian/55">/ ${programs.length} activos</span></strong>
          <span class="text-[11px] text-obsidian/65 mt-1 block">${selectPrograms.length} Selectos/Talleres · ${virtualPrograms.length} Virtuales</span>
        </div>

        <div class="shadcn-card p-4 sm:p-5 border-l-4 border-l-emerald-600 cursor-pointer hover:border-emerald-700 transition-all" data-ov-nav="billing">
          <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">Ingresos &amp; Cobros</span>
          <strong class="font-display text-xl sm:text-2xl font-extrabold text-obsidian mt-1 block">$${(usdOrdersPaid + storeTotal + workshopCollectedUsd).toLocaleString('en-US')} USD</strong>
          <span class="text-[11px] text-obsidian/65 mt-1 block">+ ${esc(formatBillingCurrency(copBillingDocs, 'COP'))} en Cuentas Cobro</span>
        </div>

        <div class="shadcn-card p-4 sm:p-5 border-l-4 border-l-sky-600 cursor-pointer hover:border-sky-700 transition-all" data-ov-nav="social">
          <span class="text-[11px] font-bold uppercase tracking-wider text-sky-700 block">Embudo Social &amp; CRM</span>
          <strong class="font-display text-2xl font-extrabold text-obsidian mt-1 block">${socialLeads.length} <span class="text-xs font-bold text-vermilion">(${newLeads} nuevos)</span></strong>
          <span class="text-[11px] text-obsidian/65 mt-1 block">${users.length} usuario(s) en directorio CRM</span>
        </div>

        <div class="shadcn-card p-4 sm:p-5 border-l-4 border-l-vermilion cursor-pointer hover:border-vermilion transition-all" data-ov-nav="${pendingAccess > 0 ? 'access' : 'cert-requests'}">
          <span class="text-[11px] font-bold uppercase tracking-wider text-vermilion block">Pendientes de Gestión</span>
          <strong class="font-display text-2xl font-extrabold text-obsidian mt-1 block">${pendingAccess + pendingCerts}</strong>
          <span class="text-[11px] text-obsidian/65 mt-1 block">${pendingAccess} accesos · ${pendingCerts} firmas · ${signedCerts} emitidos</span>
        </div>
      </section>

      <!-- Los 2 Programas Insignia de FeliCoach -->
      <section class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Programas Insignia</span>
            <h2 class="font-display font-bold text-lg text-obsidian">Tus 2 Columnas Estratégicas (Taller Selecto vs Curso Virtual)</h2>
          </div>
          <button type="button" data-ov-nav="programs" class="text-xs font-bold text-vermilion hover:underline cursor-pointer">Ver todos los cursos y talleres (${programs.length}) →</button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          ${renderFlagshipCard(
            flagshipWorkshop,
            '🏆 Taller Insignia · Presencial 32h',
            `<div class="text-[11px] text-obsidian/70 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
               <strong>Control en Vivo:</strong> ${(flagshipWorkshop?.training_days || []).length || 4} jornadas con ejercicios diarios interactivos, asistencia por día y pago completo del taller.
             </div>`,
            'participantes'
          )}
          ${renderFlagshipCard(
            flagshipCourse,
            '🏆 Curso Insignia · IA Online',
            aiStats
              ? `<div class="space-y-1.5 bg-indigo-50/70 border border-indigo-200 rounded-xl px-3 py-2">
                   <div class="flex items-center justify-between text-[11px]">
                     <strong class="text-indigo-950">AI Content Hub (6 Meses · 24 Semanas)</strong>
                     <span class="font-bold text-vermilion">${aiStats.loadedVideos}/${aiStats.totalLessons} videos (${aiStats.percent}%)</span>
                   </div>
                   <div class="w-full h-2 rounded-full bg-indigo-200/70 overflow-hidden">
                     <div class="h-full bg-vermilion rounded-full" style="width:${aiStats.percent}%"></div>
                   </div>
                 </div>`
              : '',
            'contenido'
          )}
        </div>
      </section>

      <!-- Feed CRM: Leads + Actividad Reciente -->
      <section class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="shadcn-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-display font-bold text-sm text-obsidian">Últimos Leads Capturados (/instagram &amp; LPs)</h3>
            <button type="button" data-ov-nav="social" class="text-xs font-bold text-vermilion hover:underline cursor-pointer">Gestionar Leads →</button>
          </div>
          ${
            socialLeads.length === 0
              ? `<p class="text-xs text-obsidian/60 py-4">Aún no hay leads registrados desde las landing pages (/instagram/*.html).</p>`
              : `<div class="space-y-2">
                  ${socialLeads
                    .slice(0, 5)
                    .map(
                      (l) => `
                    <div class="p-3 rounded-2xl bg-alabaster/70 flex items-center justify-between gap-3 text-xs">
                      <div class="min-w-0">
                        <strong class="block truncate text-obsidian">${esc(l.full_name)}</strong>
                        <span class="text-[11px] text-obsidian/60 truncate block">${esc(l.interest || l.source_page)} · ${esc(l.email)}</span>
                      </div>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${l.status === 'new' ? 'bg-sky-100 text-sky-900' : 'bg-emerald-100 text-emerald-900'}">${esc(l.status)}</span>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
        </div>

        <div class="shadcn-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-display font-bold text-sm text-obsidian">Bitácora Operativa Reciente</h3>
            <button type="button" data-ov-nav="audit" class="text-xs font-bold text-vermilion hover:underline cursor-pointer">Ver Bitácora Completa →</button>
          </div>
          ${
            auditLogs.length === 0
              ? `<p class="text-xs text-obsidian/60 py-4">Sin registros de actividad reciente.</p>`
              : `<div class="space-y-2">
                  ${auditLogs
                    .slice(0, 5)
                    .map(
                      (log) => `
                    <div class="p-3 rounded-2xl bg-alabaster/70 flex items-center justify-between gap-2 text-xs">
                      <div class="min-w-0">
                        <strong class="block truncate text-obsidian">${esc(log.summary)}</strong>
                        <span class="text-[11px] text-obsidian/55">${esc(log.actor_email)} · ${formatDateShort(log.created_at)}</span>
                      </div>
                      <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-obsidian/10 shrink-0">${esc(log.action)}</span>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
        </div>
      </section>
    </div>
  `;

  host.querySelector('#ovNewProgBtn')?.addEventListener('click', () => ctx.onNewProgram?.());
  host.querySelectorAll('[data-ov-nav]').forEach((el) => {
    el.addEventListener('click', () => ctx.onNavigate?.(el.dataset.ovNav));
  });
  host.querySelectorAll('[data-open-prog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.onOpenProgramDetail?.(btn.dataset.openProg, btn.dataset.progTab || 'resumen');
    });
  });
}
