// ============================================================================
// FeliCoach Shared UI Utilities — Native <dialog> Modals, Sanitization & Toasts
// Cumple Modern Web Guidance: <dialog closedby="any">, showModal() y fallback Safari
// ============================================================================

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeUrl(value, { allowRelative = true } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (allowRelative && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // invalid URL
  }
  return '';
}

export function bindDialogLightDismissFallback(dialog) {
  if (!dialog || dialog._fcLightDismissBound) return;
  dialog._fcLightDismissBound = true;

  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = e.target === dialog && isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && e.target === dialog && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    });
  }
}

export function openModal(dialog) {
  if (!dialog) return;
  bindDialogLightDismissFallback(dialog);
  if (!dialog.open) {
    dialog.showModal();
  }
}

export function closeModal(dialog) {
  if (dialog && dialog.open) {
    dialog.close();
  }
}

export function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function toDateInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function showToast(message, tone = 'info') {
  let host = document.getElementById('fc-toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'fc-toast-host';
    host.className = 'fixed bottom-20 sm:bottom-6 right-4 z-[90] flex flex-col gap-2 max-w-sm pointer-events-none';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }

  const toneClasses =
    tone === 'error'
      ? 'bg-red-950 text-red-100 border-red-500/40'
      : tone === 'success'
        ? 'bg-emerald-950 text-emerald-100 border-emerald-500/40'
        : 'bg-obsidian text-alabaster border-champagne/30';

  const item = document.createElement('div');
  item.className = `pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl text-xs sm:text-sm font-medium transition-all duration-200 ${toneClasses}`;
  item.textContent = message;
  host.appendChild(item);

  setTimeout(() => {
    item.style.opacity = '0';
    item.style.transform = 'translateY(6px)';
    setTimeout(() => item.remove(), 220);
  }, 3400);
}
