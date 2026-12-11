import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ThemeProvider,
  AppBar,
  Toolbar,
  Box,
  Button,
  Chip,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Avatar,
  InputBase,
  Divider,
  useMediaQuery
} from '@mui/material';
import {
  BarChart3,
  LayoutGrid,
  Sparkles,
  CreditCard,
  UserCheck,
  Award,
  Palette,
  Plug,
  Users,
  ShoppingBag,
  FileText,
  Share2,
  Paintbrush,
  History,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut,
  ExternalLink
} from 'lucide-react';
import { createFeliCoachMuiTheme } from './FeliCoachMuiTheme.js';
import { getStoredThemeKey, getThemeMeta } from '/js/shared/themeEngine.js';
import { MASTER_ADMIN_EMAILS } from '/js/portal/config.js';

function readStoredAdminHint() {
  try {
    const raw = localStorage.getItem('felicoach_supabase_auth');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const session = parsed?.currentSession || parsed;
    if (!session?.access_token || !session?.user) return null;
    const u = session.user;
    const email = String(u.email || '').trim();
    const meta = u.user_metadata || {};
    const appMeta = u.app_metadata || {};
    const isAdmin =
      MASTER_ADMIN_EMAILS.includes(email.toLowerCase()) ||
      meta.role === 'admin' ||
      appMeta.role === 'admin';
    return { isAdmin, identity: email || 'Master' };
  } catch {
    return null;
  }
}

const SIDEBAR_WIDTH = 264;

const ADMIN_MODULE_GROUPS = [
  {
    title: 'CRM & Comando',
    items: [
      { id: 'overview', label: 'Inicio CRM', icon: BarChart3 },
      { id: 'programs', label: 'Cursos y Talleres', icon: LayoutGrid },
      { id: 'generated', label: 'Generados (JSON + Horarios)', icon: Sparkles },
      { id: 'billing', label: 'Pagos y Suscripciones', icon: CreditCard },
      { id: 'documents', label: 'Documentos y Cobros', icon: FileText },
      { id: 'store', label: 'Tienda / Store (Shopify)', icon: ShoppingBag }
    ]
  },
  {
    title: 'Participantes & Certificados',
    items: [
      { id: 'access', label: 'Solicitudes de Acceso', icon: UserCheck, badgeKey: 'pendingAccess' },
      { id: 'cert-requests', label: 'Aprobar Certificados', icon: Award, badgeKey: 'pendingCerts' },
      { id: 'cert-studio', label: 'Estudio Certificados', icon: Palette }
    ]
  },
  {
    title: 'Sistema & Seguridad',
    items: [
      { id: 'social', label: 'Social (Linktree & SMTP)', icon: Share2 },
      { id: 'theme', label: 'Theme (5 Diseños)', icon: Paintbrush },
      { id: 'connections', label: 'Conexiones (SMTP/IA)', icon: Plug },
      { id: 'users', label: 'Usuarios y Roles', icon: Users },
      { id: 'audit', label: 'Bitácora y Auditoría', icon: History }
    ]
  }
];

const ADMIN_MODULES = ADMIN_MODULE_GROUPS.flatMap((g) => g.items);

function AdminMuiApp() {
  const [uiState, setUiState] = useState(() => {
    const cached = typeof window !== 'undefined' ? window.__fcAdminLastMuiState : null;
    if (cached) return { activeModule: 'overview', pendingAccess: 0, pendingCerts: 0, searchQuery: '', ...cached };
    const hint = readStoredAdminHint();
    return {
      loggedIn: Boolean(hint?.isAdmin),
      identity: hint?.identity || 'Verificando credenciales...',
      activeModule: 'overview',
      pendingAccess: 0,
      pendingCerts: 0,
      searchQuery: ''
    };
  });
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [themeKey, setThemeKey] = useState(() => getStoredThemeKey());
  const isDesktop = useMediaQuery('(min-width:1024px)');
  const activeTheme = React.useMemo(() => createFeliCoachMuiTheme(themeKey), [themeKey]);
  const themeColors = React.useMemo(() => getThemeMeta(themeKey).colors, [themeKey]);

  useEffect(() => {
    const onTheme = (e) => {
      if (e.detail?.key) setThemeKey(e.detail.key);
    };
    window.addEventListener('fc-theme-changed', onTheme);
    return () => window.removeEventListener('fc-theme-changed', onTheme);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('fc-admin-sidebar-open', Boolean(uiState.loggedIn && isDesktop && desktopOpen));
    return () => document.body.classList.remove('fc-admin-sidebar-open');
  }, [uiState.loggedIn, isDesktop, desktopOpen]);

  useEffect(() => {
    const handler = (e) => {
      if (e.detail) setUiState((prev) => ({ ...prev, ...e.detail }));
    };
    window.addEventListener('fc-admin-mui-sync', handler);
    return () => window.removeEventListener('fc-admin-mui-sync', handler);
  }, []);

  const selectModule = (mod) => {
    setUiState((prev) => ({ ...prev, activeModule: mod }));
    setDrawerOpen(false);
    if (typeof window.__fcAdminSetModule === 'function') {
      window.__fcAdminSetModule(mod);
    }
  };

  const handleSearchChange = (value) => {
    setUiState((prev) => ({ ...prev, searchQuery: value }));
    if (typeof window.__fcAdminSearch === 'function') {
      window.__fcAdminSearch(value);
    }
  };

  const sidebarContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: themeColors.primary, color: '#FAFAFA' }}>
      <Box sx={{ p: 2.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <Box component="a" href="/" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, textDecoration: 'none', color: 'inherit' }}>
          <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: themeColors.accent, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: '0.85rem' }}>
            FC
          </Box>
          <Box>
            <Box sx={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: '0.92rem', lineHeight: 1.1 }}>
              Admin Master
            </Box>
            <Box sx={{ fontSize: '0.68rem', color: themeColors.goldLight, fontWeight: 600 }}>Control Total LMS</Box>
          </Box>
        </Box>
        {!isDesktop && (
          <IconButton
            size="small"
            onClick={() => setDrawerOpen(false)}
            sx={{ color: '#FAFAFA', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '8px' }}
            aria-label="Cerrar menú lateral"
          >
            <X size={16} />
          </IconButton>
        )}
      </Box>

      <Box sx={{ px: 1.75, pt: 1.5, pb: 1, overflowY: 'auto', flex: 1 }}>
        {ADMIN_MODULE_GROUPS.map((group, gIdx) => (
          <Box key={group.title} sx={{ mb: gIdx < ADMIN_MODULE_GROUPS.length - 1 ? 1.5 : 0 }}>
            <Box sx={{ fontSize: '0.63rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(250,250,250,0.45)', px: 1, mb: 0.75 }}>
              {group.title}
            </Box>
            <List disablePadding>
              {group.items.map((m) => {
                const Icon = m.icon;
                const count = m.badgeKey ? uiState[m.badgeKey] || 0 : 0;
                const selected = uiState.activeModule === m.id;
                return (
                  <ListItemButton
                    key={m.id}
                    data-admin-mod={m.id}
                    selected={selected}
                    onClick={() => selectModule(m.id)}
                    sx={{
                      borderRadius: '10px',
                      mb: 0.4,
                      py: 0.95,
                      bgcolor: selected ? themeColors.accent : 'transparent',
                      color: selected ? '#FFFFFF' : 'rgba(250,250,250,0.72)',
                      '&.Mui-selected': { bgcolor: themeColors.accent, color: '#FFFFFF' },
                      '&.Mui-selected:hover': { bgcolor: themeColors.accent },
                      '&:hover': { bgcolor: selected ? themeColors.accent : 'rgba(255,255,255,0.08)', color: '#FFFFFF' }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 34, color: 'inherit' }}>
                      <Icon size={17} />
                    </ListItemIcon>
                    <ListItemText
                      primary={m.label}
                      slotProps={{ primary: { sx: { fontSize: '0.8rem', fontWeight: selected ? 700 : 600 } } }}
                    />
                    {count > 0 && (
                      <Chip
                        label={count}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          bgcolor: selected ? '#FFFFFF' : '#E63926',
                          color: selected ? '#09090B' : '#FFFFFF'
                        }}
                      />
                    )}
                  </ListItemButton>
                );
              })}
            </List>
          </Box>
        ))}

        <Divider sx={{ my: 1.5, borderColor: 'rgba(255,255,255,0.1)' }} />

        <Box sx={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(250,250,250,0.45)', px: 1, mb: 1 }}>
          Talleres &amp; Verificación
        </Box>
        <List disablePadding>
          <ListItemButton component="a" href="/talleres/starmedica/09-DICIEMBRE/index.html?tab=flow" sx={{ borderRadius: '10px', py: 0.9, color: '#DFBA52', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}>
            <ListItemIcon sx={{ minWidth: 34, color: '#DFBA52' }}>
              <ExternalLink size={16} />
            </ListItemIcon>
            <ListItemText primary="Taller Starmedica (09-DIC)" slotProps={{ primary: { sx: { fontSize: '0.78rem', fontWeight: 600 } } }} />
          </ListItemButton>
          <ListItemButton component="a" href="/portal.html" sx={{ borderRadius: '10px', py: 0.9, color: 'rgba(250,250,250,0.78)', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}>
            <ListItemIcon sx={{ minWidth: 34, color: 'inherit' }}>
              <ExternalLink size={16} />
            </ListItemIcon>
            <ListItemText primary="Vista Participante" slotProps={{ primary: { sx: { fontSize: '0.78rem', fontWeight: 600 } } }} />
          </ListItemButton>
        </List>
      </Box>

      <Box sx={{ p: 2, borderTop: '1px solid rgba(255,255,255,0.1)', bgcolor: '#18181B' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.25 }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: '#DFBA52', color: '#09090B', fontSize: '0.75rem', fontWeight: 800 }}>
            CM
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Box id="adminIdentityLabel" sx={{ fontSize: '0.76rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {uiState.identity}
            </Box>
          </Box>
        </Box>
        <Button
          id="adminSignOutBtn"
          fullWidth
          size="small"
          startIcon={<LogOut size={14} />}
          onClick={() => window.__fcAdminSignOut && window.__fcAdminSignOut()}
          sx={{ color: '#FAFAFA', bgcolor: 'rgba(255,255,255,0.1)', fontSize: '0.75rem', '&:hover': { bgcolor: '#E63926' } }}
        >
          Cerrar Sesión Master
        </Button>
      </Box>
    </Box>
  );

  const sidebarVisibleDesktop = uiState.loggedIn && isDesktop && desktopOpen;

  return (
    <ThemeProvider theme={activeTheme}>
      {uiState.loggedIn && isDesktop && (
        <Drawer
          variant="persistent"
          anchor="left"
          open={desktopOpen}
          transitionDuration={{ enter: 320, exit: 240 }}
          slotProps={{
            paper: {
              sx: {
                width: SIDEBAR_WIDTH,
                borderRight: 'none',
                bgcolor: themeColors.primary,
                transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1) !important'
              }
            }
          }}
        >
          {sidebarContent}
        </Drawer>
      )}

      {uiState.loggedIn && !isDesktop && (
        <Drawer
          variant="temporary"
          anchor="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          transitionDuration={{ enter: 320, exit: 240 }}
          ModalProps={{ keepMounted: true }}
          slotProps={{
            backdrop: { sx: { backdropFilter: 'blur(4px)', bgcolor: 'rgba(9,9,11,0.5)' } },
            paper: { sx: { width: 274, bgcolor: '#09090B' } }
          }}
        >
          {sidebarContent}
        </Drawer>
      )}

      <AppBar
        position="sticky"
        color="default"
        sx={{
          ml: sidebarVisibleDesktop ? `${SIDEBAR_WIDTH}px` : 0,
          width: sidebarVisibleDesktop ? `calc(100% - ${SIDEBAR_WIDTH}px)` : '100%',
          transition: 'margin-left 320ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          bgcolor: 'rgba(255,255,255,0.94)',
          backdropFilter: 'blur(12px)',
          color: '#09090B',
          borderBottom: '1px solid #E4E4E7'
        }}
      >
        <Toolbar sx={{ px: { xs: 1.5, sm: 3 }, minHeight: 64, justifyContent: 'space-between', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
            {uiState.loggedIn && (
              <IconButton
                id="adminSidebarToggleBtn"
                onClick={() => (isDesktop ? setDesktopOpen((v) => !v) : setDrawerOpen((v) => !v))}
                aria-label="Mostrar u ocultar barra lateral"
                size="small"
                sx={{
                  border: '1px solid #E4E4E7',
                  borderRadius: '10px',
                  bgcolor: '#FFFFFF',
                  transition: 'transform 200ms ease',
                  '&:hover': { bgcolor: '#F4F4F5', transform: 'scale(1.04)' }
                }}
              >
                {isDesktop ? (desktopOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />) : <Menu size={18} />}
              </IconButton>
            )}

            {!uiState.loggedIn && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Box sx={{ width: 34, height: 34, borderRadius: '10px', bgcolor: '#E63926', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.82rem' }}>
                  FC
                </Box>
                <Box sx={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 700, fontSize: '0.95rem' }}>
                  FeliCoach Admin Master
                </Box>
              </Box>
            )}

            {uiState.loggedIn && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  bgcolor: '#F4F4F5',
                  border: '1px solid #E4E4E7',
                  borderRadius: '10px',
                  px: 1.5,
                  py: 0.55,
                  width: '100%',
                  maxWidth: 420
                }}
              >
                <Search size={16} color="#71717A" />
                <InputBase
                  id="adminSearchInput"
                  placeholder="Buscar por nombre, correo, curso, taller o código..."
                  value={uiState.searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  sx={{ fontSize: '0.82rem', flex: 1 }}
                  inputProps={{ 'aria-label': 'Buscador global administrador' }}
                />
                {uiState.searchQuery && (
                  <IconButton size="small" onClick={() => handleSearchChange('')} aria-label="Limpiar búsqueda" sx={{ p: 0.25 }}>
                    <X size={14} />
                  </IconButton>
                )}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
            <Button
              component="a"
              href="/portal.html"
              variant="outlined"
              size="small"
              sx={{ borderColor: '#E4E4E7', color: '#09090B', fontSize: '0.75rem' }}
            >
              {isDesktop ? 'Vista Usuario' : 'Usuario'}
            </Button>
          </Box>
        </Toolbar>
      </AppBar>
    </ThemeProvider>
  );
}

const mount = document.getElementById('muiAdminNavMount');
if (mount) {
  createRoot(mount).render(<AdminMuiApp />);
}
