// ============================================================================
// FeliCoach Direct WhatsApp Request Widget — Landings /instagram/*.html
// Registra la solicitud en Admin -> Social y abre WhatsApp con el mensaje exacto
// ============================================================================
import { submitSocialLeadAndEmail } from './socialService.js';
import { esc } from './dialogUtils.js';

export function mountContactFormWidget(
  containerId = 'fc-contact-form',
  {
    sourcePage = 'instagram/landing',
    defaultInterest = 'Información General',
    interests = [],
    heading = '¿Listo para dar el siguiente paso?',
    subheading = 'Completa tu solicitud y abre WhatsApp al instante con el mensaje listo para Carlos Molano.',
    whatsappNumber = '14695596166'
  } = {}
) {
  const host = document.getElementById(containerId);
  if (!host) return;

  const interestOptions = interests.length ? interests : [defaultInterest];
  const directWaUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Hola Carlos, vengo desde felicoach.com/instagram y me interesa: ${defaultInterest}. Quiero recibir más información.`
  )}`;

  host.innerHTML = `
    <div class="bg-slate-950 text-white rounded-[2rem] p-6 sm:p-10 border border-white/10 shadow-2xl">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-5 space-y-4">
          <span class="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-display text-[11px] font-bold uppercase tracking-widest">
            Solicitud Directa · WhatsApp Oficial
          </span>
          <h2 class="font-display font-bold text-2xl sm:text-4xl text-white leading-tight">${esc(heading)}</h2>
          <p class="text-sm text-white/80 leading-relaxed">${esc(subheading)}</p>
          <div class="pt-2 space-y-2 text-xs text-white/75">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Atención directa vía WhatsApp (+1 469-559-6166)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-champagne-light"></span>
              <span>Tu solicitud queda registrada para seguimiento prioritario</span>
            </div>
          </div>
          <a
            href="${esc(directWaUrl)}"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-display font-bold text-xs transition-colors shadow-lg shadow-emerald-500/20"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.05c-.24.68-1.39 1.29-1.93 1.37-.5.07-1.13.1-1.83-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.17 1.4Z"/></svg>
            <span>Abrir WhatsApp Directo Ahora →</span>
          </a>
        </div>

        <form id="fcLandingContactForm" class="lg:col-span-7 bg-white text-slate-900 rounded-3xl p-5 sm:p-7 space-y-3.5 shadow-xl">
          <input type="text" name="website_trap" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="fc-c-name" class="block text-xs font-bold text-slate-800 mb-1">Nombre completo *</label>
              <input id="fc-c-name" name="full_name" type="text" required autocomplete="name" placeholder="Tu nombre y apellido" class="shadcn-input" />
            </div>
            <div>
              <label for="fc-c-phone" class="block text-xs font-bold text-slate-800 mb-1">Tu WhatsApp / Teléfono *</label>
              <input id="fc-c-phone" name="phone" type="tel" required autocomplete="tel" placeholder="+1 / +57 ..." class="shadcn-input" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="fc-c-email" class="block text-xs font-bold text-slate-800 mb-1">Correo electrónico (opcional)</label>
              <input id="fc-c-email" name="email" type="email" autocomplete="email" placeholder="tu@correo.com" class="shadcn-input" />
            </div>
            <div>
              <label for="fc-c-city" class="block text-xs font-bold text-slate-800 mb-1">Ciudad o Empresa</label>
              <input id="fc-c-city" name="city_company" type="text" autocomplete="organization" placeholder="Ej. Dallas, TX / Cali" class="shadcn-input" />
            </div>
          </div>

          <div>
            <label for="fc-c-interest" class="block text-xs font-bold text-slate-800 mb-1">¿Cuál es tu interés?</label>
            <select id="fc-c-interest" name="interest" class="shadcn-input">
              ${interestOptions
                .map((opt) => `<option value="${esc(opt)}" ${opt === defaultInterest ? 'selected' : ''}>${esc(opt)}</option>`)
                .join('')}
            </select>
          </div>

          <div>
            <label for="fc-c-msg" class="block text-xs font-bold text-slate-800 mb-1">Mensaje rápido para WhatsApp *</label>
            <textarea id="fc-c-msg" name="message" rows="2" required placeholder="Ej. Quiero conocer fechas, inversión y disponibilidad..." class="shadcn-input"></textarea>
          </div>

          <div id="fcContactFeedback" role="status" aria-live="polite" class="hidden rounded-2xl p-3 text-xs font-semibold"></div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button id="fcContactSubmitBtn" type="submit" class="shadcn-btn bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-6 py-3 text-xs sm:text-sm cursor-pointer shadow-md">
              Solicitar por WhatsApp →
            </button>
            <span class="text-[11px] text-slate-500">Se abrirá tu chat con el mensaje listo</span>
          </div>
        </form>
      </div>
    </div>
  `;

  const form = host.querySelector('#fcLandingContactForm');
  const feedback = host.querySelector('#fcContactFeedback');
  const submitBtn = host.querySelector('#fcContactSubmitBtn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (String(fd.get('website_trap') || '').trim()) return;

    submitBtn.disabled = true;
    const origText = submitBtn.textContent;
    submitBtn.textContent = 'Abriendo WhatsApp...';

    const fullName = String(fd.get('full_name') || '').trim();
    const phone = String(fd.get('phone') || '').trim();
    const emailRaw = String(fd.get('email') || '').trim();
    const cityCompany = String(fd.get('city_company') || '').trim();
    const interest = String(fd.get('interest') || defaultInterest).trim();
    const message = String(fd.get('message') || '').trim();

    const waText = [
      `Hola Carlos, vengo desde felicoach.com/instagram.`,
      `Me interesa: *${interest}*`,
      `Nombre: ${fullName}`,
      phone ? `WhatsApp: ${phone}` : '',
      cityCompany ? `Ciudad/Empresa: ${cityCompany}` : '',
      message ? `Consulta: ${message}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(waText)}`;

    try {
      await submitSocialLeadAndEmail({
        source_page: sourcePage,
        interest,
        full_name: fullName,
        email: emailRaw || `whatsapp-${phone.replace(/\D/g, '') || Date.now()}@lead.felicoach.com`,
        phone,
        city_company: cityCompany,
        message
      }).catch(() => {});

      window.open(waHref, '_blank', 'noopener,noreferrer');

      feedback.className = 'rounded-2xl p-3.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2';
      feedback.innerHTML = `
        <p><strong>¡Listo, ${esc(fullName)}!</strong> Tu mensaje de interés sobre <em>${esc(interest)}</em> fue preparado para WhatsApp.</p>
        <a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-bold text-emerald-700 underline">
          Si no se abrió automáticamente, haz clic aquí para abrir WhatsApp →
        </a>
      `;
      feedback.classList.remove('hidden');
    } catch (err) {
      window.open(waHref, '_blank', 'noopener,noreferrer');
      feedback.className = 'rounded-2xl p-3 text-xs font-medium bg-amber-50 border border-amber-200 text-amber-900';
      feedback.innerHTML = `<a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="font-bold underline">Continuar a WhatsApp ahora →</a>`;
      feedback.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  });
}
