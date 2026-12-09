// ============================================================================
// Tema Unificado Material UI (MUI) alineado con shadcn/ui Design Tokens
// ============================================================================
import { createTheme } from '@mui/material/styles';

export const feliCoachMuiTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#09090B',
      contrastText: '#FAFAFA'
    },
    secondary: {
      main: '#E63926',
      contrastText: '#FFFFFF'
    },
    warning: {
      main: '#C59B27'
    },
    background: {
      default: '#FAFAFA',
      paper: '#FFFFFF'
    },
    text: {
      primary: '#09090B',
      secondary: '#71717A'
    },
    divider: '#E4E4E7'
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
