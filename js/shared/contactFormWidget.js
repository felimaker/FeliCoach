// ============================================================================
// FeliCoach Direct WhatsApp Selector Widget — Landings /instagram/*.html
// Sin formularios innecesarios: selección en 1 clic -> WhatsApp directo
// ============================================================================
import { esc } from './dialogUtils.js';

const WA_ICON =
  '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.05c-.24.68-1.39 1.29-1.93 1.37-.5.07-1.13.1-1.83-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.17 1.4Z"/></svg>';

export function mountContactFormWidget(
  containerId = 'fc-contact-form',
  {
    sourcePage = 'instagram/landing',
    defaultInterest = 'Información General',
    interests = [],
    heading = '¿Listo para dar el siguiente paso?',
    subheading = 'Elige tu opción y abre WhatsApp directamente con el mensaje correspondiente.',
    whatsappNumber = '14695596166'
  } = {}
) {
  const host = document.getElementById(containerId);
  if (!host) return;

  const interestOptions = interests.length ? interests : [defaultInterest];
  let selectedInterest = defaultInterest || interestOptions[0];

  const buildWaUrl = (interest) =>
    `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
      `Hola Carlos, vengo desde ${sourcePage} y quiero más información sobre: ${interest}.`
    )}`;

  const render = () => {
    const waHref = buildWaUrl(selectedInterest);
    host.innerHTML = `
      <div class="pro-depth-card bg-slate-950 text-white rounded-[2rem] p-6 sm:p-10 border border-white/10 shadow-2xl">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div class="lg:col-span-6 space-y-4">
            <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-display text-[11px] font-bold uppercase tracking-widest">
              ${WA_ICON}
              <span>Atención Directa · WhatsApp</span>
            </span>
            <h2 class="font-display font-bold text-2xl sm:text-4xl text-white leading-tight">${esc(heading)}</h2>
            <p class="text-sm text-white/80 leading-relaxed">${esc(subheading)}</p>
          </div>

          <div class="lg:col-span-6 bg-white/5 border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
            <span class="block text-[11px] font-bold uppercase tracking-widest text-champagne-light">
              1. Selecciona tu interés
            </span>
            <div class="flex flex-wrap gap-2">
              ${interestOptions
                .map(
                  (opt) => `
                <button
                  type="button"
                  data-wa-opt="${esc(opt)}"
                  class="px-3.5 py-2 rounded-2xl text-xs font-display font-bold border transition-all cursor-pointer text-left ${
                    opt === selectedInterest
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg'
                      : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/15'
                  }"
                >
                  ${esc(opt)}
                </button>
              `
                )
                .join('')}
            </div>

            <div class="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span class="text-xs text-white/70">Opción: <strong class="text-white">${esc(selectedInterest)}</strong></span>
              <a
                href="${esc(waHref)}"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center justify-center whitespace-nowrap gap-2 px-5 sm:px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-extrabold text-xs sm:text-sm transition-all shadow-lg shadow-emerald-500/25 shrink-0"
              >
                ${WA_ICON}
                <span class="sm:hidden">WhatsApp</span><span class="hidden sm:inline">Contactar por WhatsApp →</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    `;

    host.querySelectorAll('[data-wa-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedInterest = btn.dataset.waOpt || defaultInterest;
        render();
      });
    });
  };

  render();
}
