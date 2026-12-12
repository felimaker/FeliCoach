// ============================================================================
// FeliCoach Instagram Hub (felicoach.com/instagram) — Linktree Público Dinámico
// Sincronizado con Admin -> Social (perfil, imágenes, títulos, orden y clics)
// ============================================================================
import { initGlobalTheme } from '/js/shared/themeEngine.js';
import {
  fetchSocialProfile,
  fetchSocialLinks,
  trackSocialLinkClick
} from '/js/shared/socialService.js';
import { esc, safeUrl, openModal } from '/js/shared/dialogUtils.js';
import { generateQrDataUrl } from '/js/shared/qrHelper.js';
import { mountThreeHeroCanvas, animateListEntrance, initAllLottieBadges } from '/js/shared/disruptiveMotion.js';

function normalizeIgLinkUrl(rawUrl) {
  const safe = safeUrl(rawUrl, { allowRelative: true }) || '#';
  return safe.replace(/^\/lp\//i, '/instagram/').replace(/^https:\/\/felicoach\.com\/lp\//i, '/instagram/');
}

function resolveIgThumbUrl(rawImgUrl) {
  const safe = safeUrl(rawImgUrl, { allowRelative: true }) || '';
  if (!safe || /\/images\/gallery\/Entrenamientos\//i.test(safe)) return '';
  return safe;
}

function getLinkIconBadge(item, isFeatured) {
  const key = `${item.slug || ''} ${item.title || ''} ${item.url || ''}`.toLowerCase();
  const baseClass = isFeatured
    ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-md shadow-amber-500/20'
    : 'bg-slate-950/5 text-slate-900 border border-slate-900/10 group-hover:bg-vermilion group-hover:text-white group-hover:border-vermilion transition-colors';

  let svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
  if (key.includes('video') || key.includes('pack')) {
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>`;
  } else if (key.includes('ia') || key.includes('curso') || key.includes('academy')) {
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/><path d="M16 10v1a4 4 0 0 1-8 0v-1"/><path d="M12 15v7"/><path d="M8 19h8"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="5" r="2"/></svg>`;
  } else if (key.includes('libro') || key.includes('book')) {
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;
  } else if (key.includes('entrenamiento') || key.includes('liderazgo') || key.includes('transform')) {
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`;
  } else if (key.includes('whatsapp') || key.includes('wa.me')) {
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`;
  }
  return `<div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 ${baseClass}">${svg}</div>`;
}

async function bootIgHub() {
  initGlobalTheme();
  const root = document.getElementById('igLinktreeRoot');
  if (!root) return;

  const [profile, links] = await Promise.all([
    fetchSocialProfile(),
    fetchSocialLinks({ includeInactive: false })
  ]);

  const orderedLinks = [...links].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const networks = Array.isArray(profile.social_networks) ? profile.social_networks : [];
  const avatarSrc = safeUrl(profile.avatar_url, { allowRelative: true }) || '/images/site/carlos_molano.jpg';

  root.innerHTML = `
    <div class="relative min-h-screen overflow-hidden pb-14">
      <div id="igThreeBg" class="pointer-events-none fixed inset-0 -z-10 opacity-25"></div>

      <!-- Barra superior minimalista -->
      <div class="max-w-xl mx-auto px-4 pt-5 flex items-center justify-between text-xs gap-2">
        <a href="https://felicoach.com/" class="inline-flex items-center justify-center whitespace-nowrap gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-900/15 font-display font-bold text-slate-900 hover:border-slate-900 transition-colors shadow-sm shrink-0">
          <span class="sm:hidden">Volver</span><span class="hidden sm:inline">← felicoach.com</span>
        </a>
        <button id="igShareBtn" type="button" style="background-color:#0f172a;color:#ffffff;" class="inline-flex items-center justify-center whitespace-nowrap gap-2 px-4 py-2 rounded-full border border-white/15 font-display font-bold hover:opacity-90 transition-all cursor-pointer shadow-md shrink-0">
          <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3h-1M14 20h6"/></svg>
          <span class="sm:hidden">QR</span><span class="hidden sm:inline">Compartir / QR</span>
        </button>
      </div>

      <!-- Tarjeta de Perfil Tipo Linktree -->
      <main class="max-w-xl mx-auto px-4 pt-6 space-y-6">
        <header class="text-center space-y-3">
          <div class="relative inline-block">
            <img
              src="${esc(avatarSrc)}"
              alt="${esc(profile.display_name)}"
              class="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover object-top mx-auto border-4 border-white shadow-xl ring-2 ring-vermilion/40"
            />
            <span data-lottie-beacon title="Perfil Oficial Verificado" class="w-6 h-6 absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 shadow"></span>
          </div>

          <div>
            <div class="inline-flex items-center gap-1.5">
              <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-obsidian tracking-tight">
                ${esc(profile.display_name)}
              </h1>
            </div>
            <p class="font-mono text-xs font-bold text-vermilion mt-0.5">${esc(profile.handle || '@felicoach')}</p>
            <p class="text-xs sm:text-sm text-obsidian/75 max-w-md mx-auto mt-2 leading-relaxed">
              ${esc(profile.bio)}
            </p>
          </div>

          ${networks.length > 0
      ? `<div class="flex flex-wrap items-center justify-center gap-2 pt-1">
                  ${networks
        .map((net) => {
          const href = safeUrl(net.url, { allowRelative: true });
          if (!href) return '';
          return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1 rounded-full bg-white border border-obsidian/15 hover:border-obsidian text-[11px] font-display font-bold text-obsidian transition-colors shadow-sm">${esc(net.label)}</a>`;
        })
        .join('')}
                </div>`
      : ''
    }
        </header>

        <!-- Lista Dinámica de Enlaces (Linktree) -->
        <section id="igLinksStack" class="space-y-3.5" aria-label="Enlaces oficiales de Carlos Molano">
          ${orderedLinks
      .map((item) => {
        const href = normalizeIgLinkUrl(item.url);
        const isExternal = href.startsWith('http');
        const imgUrl = resolveIgThumbUrl(item.image_url);
        const isFeatured = Boolean(item.is_featured);

        return `
                <a
                  href="${esc(href)}"
                  ${isExternal ? 'target="_blank" rel="noopener noreferrer"' : ''}
                  data-ig-link-id="${esc(item.id)}"
                  class="ig-link-card group block rounded-2xl p-3.5 sm:p-4 transition-all duration-200 border shadow-sm hover:-translate-y-0.5 hover:shadow-lg ${isFeatured
            ? 'bg-obsidian text-white border-obsidian ring-2 ring-champagne/60 shadow-lg'
            : 'bg-white text-obsidian border-obsidian/15 hover:border-vermilion/60'
          }"
                >
                  <div class="flex items-center gap-3.5">
                    ${imgUrl
            ? `<img src="${esc(imgUrl)}" alt="${esc(item.title)}" loading="lazy" class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover shrink-0 border ${isFeatured ? 'border-white/20' : 'border-obsidian/10'
            }" />`
            : getLinkIconBadge(item, isFeatured)
          }
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                        ${item.badge
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${isFeatured
              ? 'bg-vermilion text-white'
              : 'bg-paper text-vermilion border border-vermilion/20'
            }">${esc(item.badge)}</span>`
            : ''
          }
                      </div>
                      <h2 class="font-display font-bold text-sm sm:text-base leading-snug ${isFeatured ? 'text-white' : 'text-obsidian group-hover:text-vermilion transition-colors'
          }">
                        ${esc(item.title)}
                      </h2>
                      ${item.subtitle
            ? `<p class="text-[11px] sm:text-xs mt-0.5 line-clamp-2 ${isFeatured ? 'text-white/75' : 'text-obsidian/65'
            }">${esc(item.subtitle)}</p>`
            : ''
          }
                    </div>
                    <span class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 ${isFeatured ? 'bg-white/15 text-champagne-light' : 'bg-paper text-obsidian group-hover:bg-obsidian group-hover:text-white'
          }">→</span>
                  </div>
                </a>
              `;
      })
      .join('')}
        </section>

        <!-- Contexto E-E-A-T y Preguntas Frecuentes -->
        <section aria-label="Preguntas frecuentes sobre FeliCoach" class="rounded-2xl bg-white/85 border border-obsidian/10 p-4 sm:p-5 space-y-2.5 text-left shadow-sm">
          <h2 class="font-display font-bold text-xs uppercase tracking-widest text-vermilion">Sobre Carlos Molano · FeliCoach Academy</h2>
          <p class="text-xs text-obsidian/75 leading-relaxed">
            Más de 15 años formando líderes, médicos y dueños de negocio en EE. UU., Colombia y México en arquitectura empresarial, automatizaciones con IA y liderazgo transformacional certificable.
          </p>
          <div class="grid grid-cols-1 gap-2 pt-1">
            <details class="rounded-xl bg-alabaster/70 border border-obsidian/10 px-3 py-2 text-xs">
              <summary class="font-display font-bold cursor-pointer text-obsidian">¿Dónde puedo ver el temario completo de AI NextGen y talleres?</summary>
              <p class="mt-1.5 text-obsidian/70">En <a href="/instagram/curso-ia.html" class="underline font-semibold text-vermilion">Curso de IA</a>, <a href="/instagram/entrenamientos.html" class="underline font-semibold text-vermilion">Entrenamientos</a> o en <a href="/portal.html" class="underline font-semibold text-vermilion">FeliCoach Academy Portal</a>.</p>
            </details>
            <details class="rounded-xl bg-alabaster/70 border border-obsidian/10 px-3 py-2 text-xs">
              <summary class="font-display font-bold cursor-pointer text-obsidian">¿Los certificados son verificables oficialmente?</summary>
              <p class="mt-1.5 text-obsidian/70">Sí, cada diploma emitido cuenta con código único validable en <a href="/verificar.html" class="underline font-semibold text-vermilion">felicoach.com/verificar.html</a>.</p>
            </details>
          </div>
        </section>

        <!-- Footer limpio -->
        <footer class="pt-4 text-center space-y-2 text-[11px] text-obsidian/55">
          <div class="flex flex-wrap justify-center gap-3 font-semibold">
            <a href="/" class="hover:text-vermilion">Inicio</a>
            <span>·</span>
            <a href="/portal.html" class="hover:text-vermilion">Campus &amp; Cursos</a>
            <span>·</span>
            <a href="/tienda.html" class="hover:text-vermilion">Tienda</a>
            <span>·</span>
            <a href="/verificar.html" class="hover:text-vermilion">Verificar Certificado</a>
          </div>
          <p>© ${new Date().getFullYear()} FeliCoach · felicoach.com/instagram</p>
        </footer>
      </main>
    </div>
  `;

  mountThreeHeroCanvas(document.getElementById('igThreeBg'), { subtle: true });
  initAllLottieBadges();
  animateListEntrance('#igLinksStack .ig-link-card');

  root.querySelectorAll('[data-ig-link-id]').forEach((anchor) => {
    anchor.addEventListener('click', () => {
      const found = orderedLinks.find((l) => String(l.id) === anchor.dataset.igLinkId);
      if (found) trackSocialLinkClick(found);
    });
  });

  document.getElementById('igShareBtn')?.addEventListener('click', async () => {
    let dialog = document.getElementById('igShareQrDialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'igShareQrDialog';
      dialog.setAttribute('closedby', 'any');
      dialog.className = 'rounded-3xl border border-obsidian/15 bg-white text-obsidian p-6 max-w-sm w-[calc(100%-1.5rem)] shadow-2xl text-center';
      document.body.appendChild(dialog);
    }
    const shareUrl = window.location.href;
    const qrData = await generateQrDataUrl(shareUrl);
    dialog.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <strong class="font-display text-sm">Compartir felicoach.com/instagram</strong>
        <form method="dialog"><button class="w-7 h-7 rounded-full bg-paper font-bold text-xs cursor-pointer">✕</button></form>
      </div>
      <img src="${qrData}" alt="QR felicoach.com/instagram" class="w-52 h-52 mx-auto rounded-2xl border border-obsidian/10 p-2 bg-white" />
      <p class="text-xs text-obsidian/70 mt-3">Escanea o copia el enlace oficial de Instagram Bio.</p>
      <div class="mt-3 flex gap-2">
        <button type="button" id="igCopyShareUrl" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex-1 cursor-pointer whitespace-nowrap"><span class="sm:hidden">Copiar</span><span class="hidden sm:inline">Copiar Enlace</span></button>
        <a href="${qrData}" download="QR-felicoach-instagram.png" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1 whitespace-nowrap"><span class="sm:hidden">Descargar</span><span class="hidden sm:inline">Descargar QR</span></a>
      </div>
    `;
    dialog.querySelector('#igCopyShareUrl')?.addEventListener('click', async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => { });
      dialog.querySelector('#igCopyShareUrl').textContent = '¡Copiado! ✓';
    });
    openModal(dialog);
  });
}

bootIgHub();
