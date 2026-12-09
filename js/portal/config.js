// ============================================================================
// FeliCoach Academy · Configuración Centralizada (Vite + .env Nativo)
// ============================================================================

export const SUPABASE_CONFIG = {
  url:
    import.meta.env.VITE_SUPABASE_URL ||
    'https://mflwozlljcgphtuvkmxj.supabase.co',
  publishableKey:
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    'sb_publishable_5So9iDHJR5J1_zfXUafi9Q_H4jUQeGL'
};

export const MASTER_ADMIN_EMAILS = (
  import.meta.env.VITE_ADMIN_EMAILS ||
  'felicoach@gmail.com,carlos@felicoach.com,info@felicoach.com'
)
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function getPortalUrl(params = '') {
  if (typeof window === 'undefined') return '/portal.html';
  const url = new URL('/portal.html', window.location.origin);
  if (params) {
    url.search = params.startsWith('?') ? params : `?${params}`;
  }
  return url.href;
}

export function getAdminUrl(params = '') {
  if (typeof window === 'undefined') return '/admin.html';
  const url = new URL('/admin.html', window.location.origin);
  if (params) {
    url.search = params.startsWith('?') ? params : `?${params}`;
  }
  return url.href;
}

export function getVerifyUrl(code = '') {
  if (typeof window === 'undefined') return '/verificar.html';
  const url = new URL('/verificar.html', window.location.origin);
  if (code) {
    url.searchParams.set('code', code);
  }
  return url.href;
}
