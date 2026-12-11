// ============================================================================
// FeliCoach Contact Form Widget — Formulario Unificado para Landings SEO
// Registra el lead en Admin -> Social y despacha por Gmail SMTP (/api/send-contact)
// ============================================================================
import { submitSocialLeadAndEmail } from './socialService.js';
import { esc } from './dialogUtils.js';

export function mountContactFormWidget(
  containerId = 'fc-contact-form',
  {
    sourcePage = 'landing',
    defaultInterest = 'Información General',
    interests = [],
    heading = '¿Listo para dar el siguiente paso?',
    subheading = 'Déjanos tus datos y recibe respuesta directa en tu correo o WhatsApp.',
    whatsappNumber = '14695596166'
  } = {}
) {
  const host = document.getElementById(containerId);
  if (!host) return;

  const interestOptions = interests.length ? interests : [defaultInterest];

  host.innerHTML = `
    <div class="bg-obsidian text-alabaster rounded-[2rem] p-6 sm:p-10 border border-white/10 shadow-2xl">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-5 space-y-4">
          <span class="inline-block px-3 py-1 rounded-full bg-vermilion/20 text-champagne-light font-display text-[11px] font-bold uppercase tracking-widest">
            Contacto Directo · Respuesta Ágil
          </span>
          <h2 class="font-display font-bold text-2xl sm:text-4xl text-white leading-tight">${esc(heading)}</h2>
          <p class="text-sm text-white/75 leading-relaxed">${esc(subheading)}</p>
          <div class="pt-2 space-y-2 text-xs text-white/70">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Notificación inmediata por correo Gmail SMTP</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-champagne-light"></span>
              <span>Atención directa vía WhatsApp +1 (469) 559-6166</span>
            </div>
          </div>
          <a
            href="https://wa.me/${esc(whatsappNumber)}?text=${encodeURIComponent(`Hola Carlos, vengo de la página (${defaultInterest}) y quiero más información.`)}"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-display font-bold text-xs transition-colors"
          >
            <span>Escribir directo por WhatsApp →</span>
          </a>
        </div>

        <form id="fcLandingContactForm" class="lg:col-span-7 bg-white text-obsidian rounded-3xl p-5 sm:p-7 space-y-3.5 shadow-xl">
          <!-- Honeypot anti-spam -->
          <input type="text" name="website_trap" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="fc-c-name" class="block text-xs font-bold text-obsidian/80 mb-1">Nombre completo *</label>
              <input id="fc-c-name" name="full_name" type="text" required autocomplete="name" placeholder="Tu nombre y apellido" class="shadcn-input" />
            </div>
            <div>
              <label for="fc-c-email" class="block text-xs font-bold text-obsidian/80 mb-1">Correo electrónico *</label>
              <input id="fc-c-email" name="email" type="email" required autocomplete="email" placeholder="tu@correo.com" class="shadcn-input" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="fc-c-phone" class="block text-xs font-bold text-obsidian/80 mb-1">WhatsApp / Teléfono *</label>
              <input id="fc-c-phone" name="phone" type="tel" required autocomplete="tel" placeholder="+1 / +57 ..." class="shadcn-input" />
            </div>
            <div>
              <label for="fc-c-city" class="block text-xs font-bold text-obsidian/80 mb-1">Ciudad o Empresa</label>
              <input id="fc-c-city" name="city_company" type="text" autocomplete="organization" placeholder="Ej. Dallas, TX / Mi Empresa" class="shadcn-input" />
            </div>
          </div>

          <div>
            <label for="fc-c-interest" class="block text-xs font-bold text-obsidian/80 mb-1">¿Qué necesitas exactamente?</label>
            <select id="fc-c-interest" name="interest" class="shadcn-input">
              ${interestOptions
                .map((opt) => `<option value="${esc(opt)}" ${opt === defaultInterest ? 'selected' : ''}>${esc(opt)}</option>`)
                .join('')}
            </select>
          </div>

          <div>
            <label for="fc-c-msg" class="block text-xs font-bold text-obsidian/80 mb-1">Cuéntanos brevemente tu objetivo *</label>
            <textarea id="fc-c-msg" name="message" rows="3" required placeholder="Ej. Quiero conocer fechas, inversión o disponibilidad..." class="shadcn-input"></textarea>
          </div>

          <div id="fcContactFeedback" role="status" aria-live="polite" class="hidden rounded-2xl p-3 text-xs font-semibold"></div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button id="fcContactSubmitBtn" type="submit" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full px-6 py-3 text-xs sm:text-sm cursor-pointer">
              Enviar Mensaje por Correo →
            </button>
            <span class="text-[11px] text-obsidian/55">Protegido · Respuesta en menos de 24h</span>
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
    submitBtn.textContent = 'Enviando...';

    try {
      const { lead, emailResult } = await submitSocialLeadAndEmail({
        source_page: sourcePage,
        interest: fd.get('interest'),
        full_name: fd.get('full_name'),
        email: fd.get('email'),
        phone: fd.get('phone'),
        city_company: fd.get('city_company'),
        message: fd.get('message')
      });

      const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hola Carlos, acabo de enviar el formulario (${lead.interest}). Soy ${lead.full_name} (${lead.city_company || lead.email}). ${lead.message}`
      )}`;

      feedback.className = 'rounded-2xl p-3.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2';
      feedback.innerHTML = `
        <p><strong>¡Solicitud recibida, ${esc(lead.full_name)}!</strong> ${
          emailResult.ok
            ? 'Tu mensaje fue enviado directamente al correo de Carlos Molano vía Gmail SMTP.'
            : 'Tu solicitud quedó registrada en nuestro panel administrativo.'
        }</p>
        <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-bold text-vermilion hover:underline">
          ¿Quieres atención inmediata? Continuar en WhatsApp →
        </a>
      `;
      feedback.classList.remove('hidden');
      form.reset();
    } catch (err) {
      feedback.className = 'rounded-2xl p-3 text-xs font-medium bg-red-50 border border-red-200 text-red-800';
      feedback.textContent = err.message || 'No se pudo enviar tu solicitud. Intenta nuevamente o escríbenos por WhatsApp.';
      feedback.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  });
}
