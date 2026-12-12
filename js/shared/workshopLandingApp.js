// ============================================================================
// FeliCoach Workshop / Course Public Landing Page (/taller.html?slug=...)
// Controlada desde Admin: solo visible si está activo y show_public_qr !== false
// ============================================================================
import {
  DELIVERY_MODE_META,
  fetchPrograms,
  getProgramDeliveryMode,
  isProgramInActivePeriod,
  isSelectOrWorkshopProgram
} from './lmsService.js';
import { getProgramRegistrationUrl, generateQrDataUrl, openQrDialogForProgram } from './qrHelper.js';
import { esc, formatDateShort, safeUrl } from './dialogUtils.js';
import { WORKSHOP_PHOTO_GALLERY } from './lmsSeedData.js';
import { animateListEntrance } from './disruptiveMotion.js';
import { initGlobalTheme } from './themeEngine.js';

async function bootWorkshopLanding() {
  initGlobalTheme();
  const root = document.getElementById('workshopLandingRoot');
  if (!root) return;

  const params = new URLSearchParams(window.location.search);
  const slugParam = (params.get('slug') || '').trim().toLowerCase();
  const codeParam = (params.get('code') || '').trim();

  const programs = await fetchPrograms({ includeHidden: true });
  const program =
    programs.find((p) => slugParam && String(p.slug || '').toLowerCase() === slugParam) ||
    programs.find((p) => codeParam && String(p.access_code || '') === codeParam) ||
    programs[0];

  if (!program) {
    root.innerHTML = `
      <div class="shadcn-card p-10 text-center max-w-lg mx-auto space-y-3">
        <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Programa no encontrado</span>
        <h1 class="font-display font-bold text-2xl text-obsidian">Este enlace no corresponde a un taller o curso activo</h1>
        <a href="/" class="shadcn-btn shadcn-btn-primary rounded-full text-xs">Volver al Inicio →</a>
      </div>
    `;
    return;
  }

  const isActive = isProgramInActivePeriod(program);
  const isLandingEnabled = program.show_public_qr !== false;

  if (!isActive || !isLandingEnabled) {
    root.innerHTML = `
      <div class="shadcn-card p-10 text-center max-w-lg mx-auto space-y-4">
        <span class="inline-block px-3 py-1 rounded-full bg-obsidian/10 text-obsidian/70 text-xs font-bold uppercase tracking-wider">
          Landing Pública Desactivada
        </span>
        <h1 class="font-display font-bold text-2xl text-obsidian">${esc(program.title)}</h1>
        <p class="text-sm text-obsidian/70">
          ${!isActive
            ? 'Este taller o curso se encuentra fuera de periodo de inscripciones en este momento.'
            : 'El Administrador ha desactivado temporalmente la URL pública de registro de este programa.'}
        </p>
        <div class="flex flex-wrap justify-center gap-2 pt-2">
          <a href="/portal.html" class="shadcn-btn shadcn-btn-primary rounded-full text-xs">Ir a Mi Portal →</a>
          <a href="/" class="shadcn-btn shadcn-btn-outline rounded-full text-xs">Inicio FeliCoach</a>
        </div>
      </div>
    `;
    return;
  }

  document.title = `${program.title} | FeliCoach Academy`;
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl && program.slug) {
    canonicalEl.setAttribute('href', `https://felicoach.com/taller.html?slug=${encodeURIComponent(program.slug)}`);
  }
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl && (program.description || program.subtitle)) {
    descEl.setAttribute('content', `${program.title}: ${program.description || program.subtitle}`);
  }
  const regUrl = getProgramRegistrationUrl(program);
  const qrDataUrl = await generateQrDataUrl(regUrl);
  const sessions = Array.isArray(program.syllabus) ? program.syllabus : [];
  const trainingDays = Array.isArray(program.training_days) ? program.training_days : [];
  const isWorkshop = isSelectOrWorkshopProgram(program);
  const modeMeta = DELIVERY_MODE_META[getProgramDeliveryMode(program)];
  const pr = program.pricing_config || {};
  const priceText =
    pr.billing_type === 'corporate_code'
      ? 'Convenio Corporativo B2B'
      : pr.billing_type === 'free' || Number(pr.price_amount || 0) === 0
        ? 'Acceso Gratuito (Free)'
        : `${pr.currency || 'USD'} $${Number(pr.price_amount || 0)}${pr.billing_type === 'subscription' ? ' / mes' : isWorkshop ? ' (Taller Completo)' : ''}`;

  root.innerHTML = `
    <div class="space-y-8">
      <!-- Hero Principal Unificado + QR de Registro Directo -->
      <section class="relative overflow-hidden rounded-3xl bg-obsidian text-white p-6 sm:p-10 shadow-2xl border border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div class="lg:col-span-7 space-y-4">
          <div class="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
            ${program.is_flagship ? '<span class="px-3 py-1 rounded-full bg-champagne text-obsidian font-extrabold">🏆 Programa Insignia</span>' : ''}
            <span class="px-3 py-1 rounded-full bg-vermilion text-white">${esc(modeMeta.shortLabel)}</span>
            <span class="px-3 py-1 rounded-full bg-white/10 text-champagne-light">${esc(program.client_name)} · ${esc(program.version_folder)}</span>
            <span class="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300">Inscripciones Abiertas ✓</span>
          </div>

          <h1 class="font-display font-extrabold text-3xl sm:text-4xl tracking-tight leading-tight">${esc(program.title)}</h1>
          <p class="text-sm sm:text-base text-white/75 leading-relaxed">${esc(program.description || program.subtitle)}</p>

          <div class="flex flex-wrap gap-2.5 text-xs text-white/85 pt-1">
            <span class="px-3 py-1.5 rounded-xl bg-white/10">📅 ${formatDateShort(program.start_date)} — ${formatDateShort(program.end_date)}</span>
            <span class="px-3 py-1.5 rounded-xl bg-white/10">⏱ ${program.duration_hours} horas</span>
            <span class="px-3 py-1.5 rounded-xl bg-white/10">💳 ${esc(priceText)}</span>
            ${program.max_capacity ? `<span class="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-200">👥 Cupo selecto: ${program.max_capacity} personas</span>` : ''}
            <span class="px-3 py-1.5 rounded-xl bg-white/10">🔑 Código: <strong>${esc(program.access_code || '—')}</strong></span>
            ${program.has_certificate ? '<span class="px-3 py-1.5 rounded-xl bg-champagne/20 text-champagne-light">🎓 Certificado Oficial PDF</span>' : ''}
          </div>

          <div class="pt-3 flex flex-wrap gap-3">
            ${
              program.registration_open
                ? `<a href="${esc(regUrl)}" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full px-6 py-3 text-xs sm:text-sm whitespace-nowrap">
                    <span class="sm:hidden">Registrarse</span><span class="hidden sm:inline">Registrarse ${isWorkshop ? 'al Taller' : 'al Curso'} →</span>
                  </a>
                  <button type="button" id="landingProjectQrBtn" class="shadcn-btn bg-white/10 hover:bg-white/20 text-white rounded-full px-5 py-3 text-xs cursor-pointer whitespace-nowrap">
                    <span class="sm:hidden">QR</span><span class="hidden sm:inline">🖥 Proyectar QR en Pantalla</span>
                  </button>`
                : `<a href="https://wa.me/14695596166?text=${encodeURIComponent(`Hola Carlos, estoy viendo el detalle de "${program.title}" y quiero más información.`)}" target="_blank" rel="noopener noreferrer" class="shadcn-btn bg-emerald-600 hover:bg-emerald-500 text-white rounded-full px-6 py-3 text-xs sm:text-sm font-bold shadow-lg whitespace-nowrap">
                    <span class="sm:hidden">WhatsApp</span><span class="hidden sm:inline">Más información (WhatsApp) →</span>
                  </a>`
            }
            ${
              program.slug === 'ai-nextgen-2026'
                ? `<a href="/cursos/ai-academy/ai-nextgen/index.html" class="shadcn-btn bg-white/15 hover:bg-white/25 text-white rounded-full px-5 py-3 text-xs whitespace-nowrap"><span class="sm:hidden">Temario</span><span class="hidden sm:inline">Ver Currículo Completo (120h) →</span></a>`
                : ''
            }
          </div>
        </div>

        <!-- Portada del Programa + QR opcional cuando registro está abierto -->
        <div class="lg:col-span-5">
          ${
            program.registration_open
              ? `<div class="rounded-3xl bg-white text-obsidian p-6 shadow-xl flex flex-col items-center text-center gap-3">
                  <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Escanea para Registrarte</span>
                  <img src="${qrDataUrl}" alt="Código QR ${esc(program.title)}" class="w-56 h-56 rounded-2xl border border-obsidian/10 p-2 bg-white" />`
              : `<div class="rounded-3xl overflow-hidden border border-white/15 bg-charcoal shadow-xl">
                  <img src="${esc(safeUrl(program.cover_url, { allowRelative: true }) || '/images/programs/cover-arquitectura-empresarial.jpg')}" alt="${esc(program.title)}" class="w-full h-64 sm:h-72 object-cover" />
                  <div class="p-4 text-center space-y-2">
                    <span class="block text-xs font-bold text-champagne-light uppercase tracking-wider">Solicita acceso o fechas vigentes vía WhatsApp</span>`
          }
            <p class="text-xs text-obsidian/70">
              Crea tu cuenta y queda inscrito automáticamente con el código <strong>${esc(program.access_code || '')}</strong>.
            </p>
            <div class="flex flex-wrap gap-2 w-full">
              <button type="button" id="landingCopyUrlBtn" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1 cursor-pointer whitespace-nowrap"><span class="sm:hidden">Copiar</span><span class="hidden sm:inline">Copiar Link</span></button>
              <a href="${qrDataUrl}" download="QR-${esc(program.access_code || program.slug)}.png" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex-1 whitespace-nowrap"><span class="sm:hidden">Descargar</span><span class="hidden sm:inline">Descargar QR</span></a>
            </div>
          </div>
        </div>
      </section>

      ${
        isWorkshop && trainingDays.length > 0
          ? `
        <section class="space-y-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Entrenamiento Presencial &amp; Ejercicios en Vivo</span>
            <h2 class="font-display font-bold text-2xl text-obsidian mt-0.5">Jornadas del Taller (${trainingDays.length} días · ${program.duration_hours} horas)</h2>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${trainingDays
              .map(
                (d, idx) => `
              <article class="shadcn-card p-5 space-y-2">
                <div class="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-vermilion">
                  <span>Jornada ${idx + 1}</span>
                  <span class="text-obsidian/55">${esc(d.hours || '8h')} · ${(d.exercises || []).length} ejercicios en plataforma</span>
                </div>
                <h3 class="font-display font-bold text-base text-obsidian">${esc(d.title)}</h3>
                ${d.focus ? `<p class="text-xs text-obsidian/70">${esc(d.focus)}</p>` : ''}
              </article>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : sessions.length > 0
            ? `
        <section class="space-y-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Estructura Académica</span>
            <h2 class="font-display font-bold text-2xl text-obsidian mt-0.5">Contenido del Programa (${sessions.length} ${sessions.length > 10 ? 'semanas' : 'módulos'})</h2>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${sessions
              .slice(0, 12)
              .map(
                (s, idx) => `
              <article class="shadcn-card p-5 space-y-1.5">
                <div class="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-vermilion">
                  <span>${s.month_label ? esc(s.month_label) : `Unidad ${idx + 1}`}</span>
                  <span class="text-obsidian/55">${esc(s.duration || '2h')}</span>
                </div>
                <h3 class="font-display font-bold text-base text-obsidian">${esc(s.title)}</h3>
                ${s.summary ? `<p class="text-xs text-obsidian/70">${esc(s.summary)}</p>` : ''}
              </article>
            `
              )
              .join('')}
          </div>
        </section>
      `
            : ''
      }

      <!-- Galería de Fotos en Vivo (Solo dentro del detalle del curso/taller) -->
      <section class="shadcn-card p-6 sm:p-8 space-y-4">
        <div>
          <span class="text-xs font-bold uppercase tracking-widest text-vermilion">Evidencia Visual · Experiencia en Sala</span>
          <h2 class="font-display font-bold text-2xl text-obsidian mt-0.5">Galería de Fotos</h2>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          ${WORKSHOP_PHOTO_GALLERY.map(
            (ph) => `
            <figure class="rounded-2xl overflow-hidden border border-obsidian/10 bg-alabaster group">
              <img src="${esc(ph.url)}" alt="${esc(ph.caption)}" loading="lazy" class="w-full h-36 object-cover group-hover:scale-105 transition-transform duration-500" />
              <figcaption class="px-3 py-2 text-[11px] font-semibold text-obsidian/75 truncate">${esc(ph.caption)}</figcaption>
            </figure>
          `
          ).join('')}
        </div>
      </section>
    </div>
  `;

  document.getElementById('landingProjectQrBtn')?.addEventListener('click', () => {
    openQrDialogForProgram(program);
  });

  document.getElementById('landingCopyUrlBtn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      document.getElementById('landingCopyUrlBtn').textContent = '¡Link Copiado! ✓';
    } catch {
      // ignore
    }
  });

  animateListEntrance('#workshopLandingRoot .shadcn-card');
}

bootWorkshopLanding();
