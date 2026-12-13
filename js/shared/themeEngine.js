// ============================================================================
// FeliCoach Global Theme Engine — 5 Diseños Profesionales Sincronizados
// Aplica tokens CSS globales + MUI + persistencia en Supabase (site_settings)
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';
import { logAudit } from './lmsService.js';
import { initMetaPixelTracking } from './metaPixelEngine.js';

export const THEME_STORAGE_KEY = 'fc_active_theme';

export const FELICOACH_THEMES = [
  {
    key: 'editorial-obsidian',
    name: '1. Editorial Obsidiana & Vermilion',
    tagline: 'Signature FeliCoach · Alto contraste arquitectónico',
    description:
      'Estética ejecutiva original con alabastro cálido, negro obsidiana, acento vermilion vibrante y detalles oro champagne.',
    colors: {
      bg: '#FAFAFA',
      paper: '#F4F4F5',
      card: '#FFFFFF',
      primary: '#09090B',
      charcoal: '#18181B',
      accent: '#E63926',
      gold: '#C59B27',
      goldLight: '#DFBA52',
      border: '#E4E4E7',
      mutedText: '#71717A'
    }
  },
  {
    key: 'executive-azure',
    name: '2. Corporativo Azul & Blanco',
    tagline: 'Empresarial · Financiero · Alta Dirección',
    description:
      'Blanco limpio y hielo corporativo combinados con azul marino profundo, azul real y destellos azul cielo.',
    colors: {
      bg: '#F8FAFC',
      paper: '#EFF6FF',
      card: '#FFFFFF',
      primary: '#0F2942',
      charcoal: '#1E3A5F',
      accent: '#1D4ED8',
      gold: '#0284C7',
      goldLight: '#38BDF8',
      border: '#CBD5E1',
      mutedText: '#475569'
    }
  },
  {
    key: 'ivory-gold',
    name: '3. Luxury Marfil & Oro Viejo',
    tagline: 'Editorial · Libros · Mentoría Premium',
    description:
      'Marfil editorial cálido con espresso profundo, bronce ámbar y dorado clásico para autoridad y publicaciones.',
    colors: {
      bg: '#FBF8F1',
      paper: '#F3ECE0',
      card: '#FFFDF9',
      primary: '#1C1917',
      charcoal: '#292524',
      accent: '#B45309',
      gold: '#C59B27',
      goldLight: '#EAB308',
      border: '#E7DFD1',
      mutedText: '#78716C'
    }
  },
  {
    key: 'emerald-slate',
    name: '4. Salud & Impacto Esmeralda',
    tagline: 'Clínico · Bienestar · Convenios Corporativos',
    description:
      'Blanco clínico puro, pizarra profunda y acentos esmeralda/teal diseñados para instituciones y entrenamientos.',
    colors: {
      bg: '#F6FAF8',
      paper: '#ECFDF5',
      card: '#FFFFFF',
      primary: '#0B2522',
      charcoal: '#133833',
      accent: '#059669',
      gold: '#0D9488',
      goldLight: '#2DD4BF',
      border: '#D1E7DD',
      mutedText: '#475569'
    }
  },
  {
    key: 'cyber-indigo',
    name: '5. AI Academy Índigo & Cian',
    tagline: 'Innovación · Inteligencia Artificial · Futuro',
    description:
      'Platino claro, azul medianoche tecnológico, índigo brillante y cian eléctrico ideal para lanzamientos de IA.',
    colors: {
      bg: '#F4F6FB',
      paper: '#EEF2FF',
      card: '#FFFFFF',
      primary: '#0B1026',
      charcoal: '#161E42',
      accent: '#4F46E5',
      gold: '#06B6D4',
      goldLight: '#38BDF8',
      border: '#D7DEF0',
      mutedText: '#475569'
    }
  }
];

export function getThemeMeta(themeKey) {
  return FELICOACH_THEMES.find((t) => t.key === themeKey) || FELICOACH_THEMES[0];
}

export function getStoredThemeKey() {
  if (typeof window === 'undefined') return 'editorial-obsidian';
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val && FELICOACH_THEMES.some((t) => t.key === val)) return val;
  } catch {
    // ignore
  }
  return 'editorial-obsidian';
}

export function applyThemeToDom(themeKey) {
  const meta = getThemeMeta(themeKey);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-fc-theme', meta.key);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, meta.key);
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('fc-theme-changed', { detail: meta }));
  }
  return meta;
}

export async function fetchSiteTheme() {
  const localKey = getStoredThemeKey();
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('active_theme')
      .eq('id', 'default')
      .maybeSingle();
    if (!error && data?.active_theme && FELICOACH_THEMES.some((t) => t.key === data.active_theme)) {
      return data.active_theme;
    }
  } catch {
    // fallback local
  }
  return localKey;
}

export async function saveSiteTheme(themeKey, actor) {
  const meta = applyThemeToDom(themeKey);
  try {
    await supabase
      .from('site_settings')
      .upsert({ id: 'default', active_theme: meta.key, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  } catch {
    // fallback local activo
  }
  await logAudit(actor, 'update_site_theme', 'site_settings', meta.key, `Tema global cambiado a: ${meta.name}`);
  return meta;
}

export async function initGlobalTheme() {
  const initial = getStoredThemeKey();
  applyThemeToDom(initial);
  initMetaPixelTracking().catch(() => {});
  const remote = await fetchSiteTheme();
  if (remote && remote !== initial) {
    applyThemeToDom(remote);
  }
  return remote;
}
