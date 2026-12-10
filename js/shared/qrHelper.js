// ============================================================================
// FeliCoach QR & Public Registration URL Helper
// Genera la URL directa con código de 4 dígitos + Código QR real escaneable
// ============================================================================
import QRCode from 'qrcode';
import { esc, openModal } from './dialogUtils.js';

export function getProgramLandingUrl(program) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://felicoach.com';
  const url = new URL('/taller.html', origin);
  if (program?.slug) {
    url.searchParams.set('slug', String(program.slug).trim());
  } else if (program?.access_code) {
    url.searchParams.set('code', String(program.access_code).trim());
  }
  return url.href;
}

export function getProgramRegistrationUrl(program) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://felicoach.com';
  const url = new URL('/portal.html', origin);
  if (program?.access_code) {
    url.searchParams.set('code', String(program.access_code).trim());
  }
  if (program?.slug) {
    url.searchParams.set('program', String(program.slug).trim());
  }
  url.searchParams.set('mode', 'signup');
  return url.href;
}

export async function generateQrDataUrl(text) {
  return QRCode.toDataURL(String(text || ''), {
    width: 300,
    margin: 2,
    color: {
      dark: '#09090B',
      light: '#FFFFFF'
    }
  });
}

export async function openQrDialogForProgram(program) {
  let dialog = document.getElementById('fcProgramQrDialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'fcProgramQrDialog';
    dialog.setAttribute('closedby', 'any');
    dialog.className = 'rounded-3xl border border-obsidian/15 bg-white text-obsidian p-6 sm:p-7 max-w-md w-[calc(100%-1.5rem)] shadow-2xl';
    document.body.appendChild(dialog);
  }

  const regUrl = getProgramRegistrationUrl(program);
  const landingUrl = getProgramLandingUrl(program);
  const qrDataUrl = await generateQrDataUrl(regUrl);

  dialog.innerHTML = `
    <div class="flex items-start justify-between gap-3 mb-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Registro Directo · Código ${esc(program.access_code || '—')}</span>
        <h2 class="font-display font-bold text-lg text-obsidian mt-0.5">${esc(program.title || 'Programa FeliCoach')}</h2>
      </div>
      <form method="dialog">
        <button value="cancel" aria-label="Cerrar" class="w-8 h-8 rounded-full bg-alabaster text-obsidian font-bold text-sm cursor-pointer">✕</button>
      </form>
    </div>

    <div class="p-4 rounded-2xl bg-alabaster border border-obsidian/10 flex flex-col items-center gap-3 text-center">
      <img src="${qrDataUrl}" alt="Código QR de Registro" class="w-60 h-60 rounded-xl bg-white p-2.5 border border-obsidian/10 shadow-sm" />
      <p class="text-xs text-obsidian/75">Escanea este QR en pantalla para crear tu cuenta e inscribirte automáticamente con el código <strong>${esc(program.access_code || '')}</strong>.</p>
      <input type="text" readonly value="${esc(regUrl)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white font-mono text-[11px] text-obsidian/80" />
    </div>

    <div class="mt-4 flex flex-wrap gap-2">
      <button type="button" id="fcQrFullscreenBtn" class="shadcn-btn bg-obsidian hover:bg-charcoal text-white rounded-full text-xs flex-1 cursor-pointer">🖥 Proyectar en Pantalla</button>
      <button type="button" id="fcQrCopyBtn" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1 cursor-pointer">Copiar Link Registro</button>
      <a href="${qrDataUrl}" download="QR-${esc(program.access_code || program.slug || 'curso')}.png" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1">Descargar QR</a>
      <a href="${esc(landingUrl)}" target="_blank" rel="noopener" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1">Landing Pública ↗</a>
      <a href="${esc(regUrl)}" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full text-xs flex-1">Ir a Registrarme →</a>
    </div>
  `;

  dialog.querySelector('#fcQrFullscreenBtn')?.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      dialog.requestFullscreen?.().catch(() => {});
    }
  });

  dialog.querySelector('#fcQrCopyBtn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(regUrl);
      dialog.querySelector('#fcQrCopyBtn').textContent = '¡Enlace Copiado! ✓';
    } catch {
      // ignore
    }
  });

  openModal(dialog);
}
