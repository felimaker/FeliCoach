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
      <div class="max-w-xl mx-auto px-4 pt-5 flex items-center justify-between text-xs">
        <a href="https://felicoach.com/" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-obsidian/10 font-display font-bold text-obsidian hover:border-obsidian transition-colors shadow-sm">
          <span>← felicoach.com</span>
        </a>
        <button id="igShareBtn" type="button" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-obsidian text-alabaster font-display font-bold hover:bg-vermilion transition-colors cursor-pointer shadow-sm">
          <span>Compartir / QR</span>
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

          ${
            networks.length > 0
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
              const href = safeUrl(item.url, { allowRelative: true }) || '#';
              const isExternal = href.startsWith('http');
              const imgUrl = safeUrl(item.image_url, { allowRelative: true });
              const isFeatured = Boolean(item.is_featured);

              return `
                <a
                  href="${esc(href)}"
                  ${isExternal ? 'target="_blank" rel="noopener noreferrer"' : ''}
                  data-ig-link-id="${esc(item.id)}"
                  class="ig-link-card group block rounded-2xl p-3.5 sm:p-4 transition-all duration-200 border shadow-sm hover:-translate-y-0.5 hover:shadow-lg ${
                    isFeatured
                      ? 'bg-obsidian text-white border-obsidian ring-2 ring-champagne/50'
                      : 'bg-white text-obsidian border-obsidian/15 hover:border-vermilion/60'
                  }"
                >
                  <div class="flex items-center gap-3.5">
                    ${
                      imgUrl
                        ? `<img src="${esc(imgUrl)}" alt="${esc(item.title)}" loading="lazy" class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover shrink-0 border ${
                            isFeatured ? 'border-white/20' : 'border-obsidian/10'
                          }" />`
                        : `<div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center font-display font-extrabold text-base shrink-0 ${
                            isFeatured ? 'bg-vermilion text-white' : 'bg-paper text-obsidian'
                          }">FC</div>`
                    }
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                        ${
                          item.badge
                            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                isFeatured
                                  ? 'bg-vermilion text-white'
                                  : 'bg-paper text-vermilion border border-vermilion/20'
                              }">${esc(item.badge)}</span>`
                            : ''
                        }
                      </div>
                      <h2 class="font-display font-bold text-sm sm:text-base leading-snug ${
                        isFeatured ? 'text-white' : 'text-obsidian group-hover:text-vermilion transition-colors'
                      }">
                        ${esc(item.title)}
                      </h2>
                      ${
                        item.subtitle
                          ? `<p class="text-[11px] sm:text-xs mt-0.5 line-clamp-2 ${
                              isFeatured ? 'text-white/75' : 'text-obsidian/65'
                            }">${esc(item.subtitle)}</p>`
                          : ''
                      }
                    </div>
                    <span class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 ${
                      isFeatured ? 'bg-white/15 text-champagne-light' : 'bg-paper text-obsidian group-hover:bg-obsidian group-hover:text-white'
                    }">→</span>
                  </div>
                </a>
              `;
            })
            .join('')}
        </section>

        <!-- Footer limpio -->
        <footer class="pt-4 text-center space-y-2 text-[11px] text-obsidian/55">
          <div class="flex flex-wrap justify-center gap-3 font-semibold">
            <a href="/portal.html" class="hover:text-vermilion">Campus &amp; Cursos</a>
            <span>·</span>
            <a href="/tienda.html" class="hover:text-vermilion">Tienda</a>
            <span>·</span>
            <a href="/verificar.html" class="hover:text-vermilion">Verificar Certificado</a>
          </div>
          <p>© ${new Date().getFullYear()} FeliCoach · Carlos Molano · felicoach.com/instagram</p>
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
        <button type="button" id="igCopyShareUrl" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex-1 cursor-pointer">Copiar Enlace</button>
        <a href="${qrData}" download="QR-felicoach-instagram.png" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1">Descargar QR</a>
      </div>
    `;
    dialog.querySelector('#igCopyShareUrl')?.addEventListener('click', async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      dialog.querySelector('#igCopyShareUrl').textContent = '¡Copiado! ✓';
    });
    openModal(dialog);
  });
}

bootIgHub();
