// ============================================================================
// Tema Unificado Material UI (MUI) sincronizado con los 5 Temas Globales
// ============================================================================
import { createTheme } from '@mui/material/styles';
import { getStoredThemeKey, getThemeMeta } from '/js/shared/themeEngine.js';

export function createFeliCoachMuiTheme(themeKey = getStoredThemeKey()) {
  const meta = getThemeMeta(themeKey);
  const c = meta.colors;

  return createTheme({
    palette: {
      mode: 'light',
      primary: {
        main: c.primary,
        contrastText: c.bg
      },
      secondary: {
        main: c.accent,
        contrastText: '#FFFFFF'
      },
      warning: {
        main: c.gold
      },
      background: {
        default: c.bg,
        paper: c.card
      },
      text: {
        primary: c.primary,
        secondary: c.mutedText
      },
      divider: c.border
    },
    shape: {
      borderRadius: 12
    },
    typography: {
      fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
      h1: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 800, letterSpacing: '-0.025em' },
      h2: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 700, letterSpacing: '-0.02em' },
      h3: { fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif', fontWeight: 700, letterSpacing: '-0.015em' },
      button: {
        fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
        fontWeight: 600,
        textTransform: 'none',
        letterSpacing: '-0.01em'
      }
    },
    components: {
      MuiButton: {
        defaultProps: {
          disableElevation: true
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            whiteSpace: 'nowrap',
            lineHeight: 1.2,
            paddingInline: 16,
            paddingBlock: 8
          }
        }
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none'
          }
        }
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 40,
            borderRadius: 10,
            fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
            fontWeight: 600,
            fontSize: '0.8125rem',
            textTransform: 'none',
            whiteSpace: 'nowrap'
          }
        }
      }
    }
  });
}

export const feliCoachMuiTheme = createFeliCoachMuiTheme();
