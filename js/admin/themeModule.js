// ============================================================================
// FeliCoach Admin · Módulo Theme (5 Diseños Profesionales Globales)
// Permite previsualizar y cambiar toda la interfaz UI de FeliCoach en vivo.
// ============================================================================
import {
  FELICOACH_THEMES,
  applyThemeToDom,
  getStoredThemeKey,
  getThemeMeta,
  saveSiteTheme
} from '/js/shared/themeEngine.js';
import { esc, showToast } from '/js/shared/dialogUtils.js';

export function renderThemeModule(host, ctx) {
  const activeKey = ctx.siteTheme || getStoredThemeKey();
  const activeMeta = getThemeMeta(activeKey);

  host.innerHTML = `
    <div class="space-y-6">
      <div class="shadcn-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Sistema Global de Diseño · 5 Temas UI</p>
          <h2 class="text-xl font-bold tracking-tight mt-0.5">Theme Corporativo FeliCoach</h2>
          <p class="text-xs text-muted-foreground mt-1">
            El diseño seleccionado se guarda en Supabase (<code>site_settings</code>) y transforma toda la interfaz pública y privada
            (Home, En/Home, /instagram, Landing Pages SEO, Portal, Classroom y Admin).
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <div class="px-3.5 py-2 rounded-xl border border-border bg-muted/50 text-xs">
            <span class="text-muted-foreground">Activo ahora:</span>
            <strong class="ml-1 text-foreground">${esc(activeMeta.name)}</strong>
          </div>
          <a href="/index.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">Ver Web ↗</a>
          <a href="/instagram/index.html" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs">Ver Instagram Hub ↗</a>
        </div>
      </div>

      <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        ${FELICOACH_THEMES.map((theme) => {
          const isCurrent = theme.key === activeKey;
          const c = theme.colors;
          return `
            <article class="shadcn-card overflow-hidden flex flex-col transition-all ${
              isCurrent ? 'ring-2 ring-vermilion border-vermilion shadow-xl' : 'hover:shadow-md'
            }">
              <!-- Mini Mockup Visual de la Interfaz -->
              <div style="background:${c.bg}; color:${c.primary}; border-bottom:1px solid ${c.border};" class="p-4">
                <div style="background:${c.primary}; color:#FFFFFF;" class="rounded-xl px-3 py-2 flex items-center justify-between mb-3">
                  <div class="flex items-center gap-2">
                    <span style="background:${c.accent};" class="w-2.5 h-2.5 rounded-full inline-block"></span>
                    <span class="text-[11px] font-bold tracking-wider uppercase">FeliCoach</span>
                  </div>
                  <div class="flex items-center gap-1.5 text-[9px] opacity-80">
                    <span>Academia</span>
                    <span>·</span>
                    <span>Cursos</span>
                  </div>
                </div>

                <div style="background:${c.card}; border:1px solid ${c.border};" class="rounded-xl p-3 shadow-sm">
                  <div class="flex items-center justify-between mb-1.5">
                    <span style="background:${c.paper}; color:${c.accent}; border:1px solid ${c.border};" class="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">Edición 2026</span>
                    <span style="color:${c.gold};" class="text-[10px] font-bold">★ Pro UI</span>
                  </div>
                  <p style="color:${c.primary};" class="text-xs font-extrabold leading-tight">Liderazgo, IA & Comunicación</p>
                  <p style="color:${c.mutedText};" class="text-[10px] mt-1 leading-snug">Interfaz, contraste tipográfico y acentos sincronizados.</p>
                  <div class="mt-2.5 flex items-center gap-2">
                    <span style="background:${c.accent}; color:#FFFFFF;" class="text-[10px] font-bold px-2.5 py-1 rounded-lg">Botón Primario</span>
                    <span style="background:${c.paper}; color:${c.primary}; border:1px solid ${c.border};" class="text-[10px] font-semibold px-2.5 py-1 rounded-lg">Secundario</span>
                  </div>
                </div>
              </div>

              <!-- Ficha del Tema + Swatches + Acciones -->
              <div class="p-5 flex-1 flex flex-col justify-between gap-4 bg-card">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <h3 class="text-sm font-bold text-foreground">${esc(theme.name)}</h3>
                      <p class="text-[11px] font-semibold text-vermilion mt-0.5">${esc(theme.tagline)}</p>
                    </div>
                    ${
                      isCurrent
                        ? `<span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 shrink-0">Activo ✓</span>`
                        : ''
                    }
                  </div>
                  <p class="text-xs text-muted-foreground mt-2 leading-relaxed">${esc(theme.description)}</p>

                  <!-- Paleta de tokens -->
                  <div class="mt-3 flex items-center gap-1.5">
                    ${[c.bg, c.paper, c.primary, c.accent, c.gold]
                      .map(
                        (hex) =>
                          `<span title="${esc(hex)}" style="background:${hex}; border:1px solid rgba(0,0,0,0.12);" class="w-6 h-6 rounded-lg inline-block"></span>`
                      )
                      .join('')}
                    <span class="text-[10px] font-mono text-muted-foreground ml-1">${esc(theme.key)}</span>
                  </div>
                </div>

                <div class="flex items-center gap-2 pt-3 border-t border-border">
                  <button type="button" data-preview-theme="${esc(theme.key)}" class="shadcn-btn shadcn-btn-outline h-9 px-3 text-xs flex-1">
                    Previsualizar
                  </button>
                  <button type="button" data-apply-theme="${esc(theme.key)}" class="shadcn-btn shadcn-btn-primary h-9 px-3.5 text-xs font-bold flex-1">
                    ${isCurrent ? 'Reaplicar Global ✓' : 'Aplicar Globalmente'}
                  </button>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;

  host.querySelectorAll('[data-preview-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.previewTheme;
      applyThemeToDom(key);
      showToast(`Vista previa temporal: ${getThemeMeta(key).name}. Pulsa "Aplicar Globalmente" para guardar.`, 'info');
    });
  });

  host.querySelectorAll('[data-apply-theme]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.dataset.applyTheme;
      btn.disabled = true;
      try {
        const saved = await saveSiteTheme(key, ctx.profile);
        ctx.siteTheme = saved;
        showToast(`Tema global actualizado: ${getThemeMeta(saved).name}`, 'success');
        renderThemeModule(host, ctx);
      } catch (err) {
        showToast(err.message || 'No se pudo guardar el tema.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });
}
