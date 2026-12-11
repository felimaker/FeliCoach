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
  BottomNavigation,
  BottomNavigationAction,
  Paper,
  useMediaQuery
} from '@mui/material';
import {
  BookOpen,
  Compass,
  Award,
  UserCheck,
  ShieldCheck,
  LogOut,
  Search,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  CheckCircle2
} from 'lucide-react';
import { createFeliCoachMuiTheme } from './FeliCoachMuiTheme.js';
import { getStoredThemeKey, getThemeMeta } from '/js/shared/themeEngine.js';
import { MASTER_ADMIN_EMAILS } from '/js/portal/config.js';

function readStoredPortalHint() {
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
    const name = meta.full_name || meta.name || email.split('@')[0] || 'Participante';
    const isAdmin =
      MASTER_ADMIN_EMAILS.includes(email.toLowerCase()) ||
      meta.role === 'admin' ||
      appMeta.role === 'admin';
    return { loggedIn: true, isAdmin, userName: name, userEmail: email };
  } catch {
    return null;
  }
}

const SIDEBAR_WIDTH = 260;

const PORTAL_TABS = [
  { id: 'my-programs', label: 'Mis Cursos', fullLabel: 'Mis Cursos y Talleres', icon: BookOpen },
  { id: 'available', label: 'Disponibles', fullLabel: 'Disponibles', icon: Compass },
  { id: 'certificates', label: 'Certificados', fullLabel: 'Certificados y Solicitudes', icon: Award },
  { id: 'profile', label: 'Mi Perfil', fullLabel: 'Mi Perfil', icon: UserCheck },
  { id: 'account', label: 'Seguridad', fullLabel: 'Cuenta, Seguridad y Conexiones', icon: ShieldCheck }
];

function PortalMuiApp() {
  const [uiState, setUiState] = useState(() => {
    const cached = typeof window !== 'undefined' ? window.__fcPortalLastMuiState : null;
    if (cached) return { activeTab: 'my-programs', searchQuery: '', ...cached };
    const hint = readStoredPortalHint();
    return {
      loggedIn: Boolean(hint?.loggedIn),
      isAdmin: Boolean(hint?.isAdmin),
      activeTab: 'my-programs',
      userName: hint?.userName || 'Participante',
      userEmail: hint?.userEmail || '',
      searchQuery: ''
    };
  });
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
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
    document.body.classList.toggle('fc-portal-sidebar-open', Boolean(uiState.loggedIn && isDesktop && desktopOpen));
    return () => document.body.classList.remove('fc-portal-sidebar-open');
  }, [uiState.loggedIn, isDesktop, desktopOpen]);

  useEffect(() => {
    const handler = (e) => {
      if (e.detail) {
        setUiState((prev) => ({ ...prev, ...e.detail }));
      }
    };
    window.addEventListener('fc-portal-mui-sync', handler);
    return () => window.removeEventListener('fc-portal-mui-sync', handler);
  }, []);

  const handleTabChange = (nextTab) => {
    setUiState((prev) => ({ ...prev, activeTab: nextTab }));
    setMobileOpen(false);
    if (typeof window.__fcPortalSetTab === 'function') {
      window.__fcPortalSetTab(nextTab);
    }
  };

  const handleSearchChange = (value) => {
    setUiState((prev) => ({ ...prev, searchQuery: value }));
    if (typeof window.__fcPortalSearch === 'function') {
      window.__fcPortalSearch(value);
    }
  };

  const initials = (uiState.userName || uiState.userEmail || 'FC')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const sidebarContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#FFFFFF' }}>
      <Box sx={{ p: 2.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #E4E4E7' }}>
        <Box component="a" href="/" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, textDecoration: 'none', color: 'inherit' }}>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              bgcolor: themeColors.primary,
              color: themeColors.goldLight,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontWeight: 800,
              fontSize: '0.85rem'
            }}
          >
            FC
          </Box>
          <Box>
            <Box sx={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: '0.92rem', lineHeight: 1.1 }}>
              FeliCoach
            </Box>
            <Box sx={{ fontSize: '0.7rem', color: '#71717A' }}>Academy Portal</Box>
          </Box>
        </Box>
        {!isDesktop && (
          <IconButton
            size="small"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú lateral"
            sx={{ border: '1px solid #E4E4E7', borderRadius: '8px' }}
          >
            <X size={16} />
          </IconButton>
        )}
      </Box>

      <Box sx={{ px: 2, pt: 2, pb: 1 }}>
        <Box sx={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#71717A', px: 1, mb: 1 }}>
          Navegación Principal
        </Box>
        <List disablePadding>
          {PORTAL_TABS.map((t) => {
            const Icon = t.icon;
            const selected = uiState.activeTab === t.id;
            return (
              <ListItemButton
                key={t.id}
                data-dash-tab={t.id}
                selected={selected}
                onClick={() => handleTabChange(t.id)}
                sx={{
                  borderRadius: '10px',
                  mb: 0.5,
                  py: 1.1,
                  bgcolor: selected ? themeColors.primary : 'transparent',
                  color: selected ? '#FAFAFA' : '#3F3F46',
                  '&.Mui-selected': { bgcolor: themeColors.primary, color: '#FAFAFA' },
                  '&.Mui-selected:hover': { bgcolor: themeColors.charcoal },
                  '&:hover': { bgcolor: selected ? '#18181B' : '#F4F4F5' }
                }}
              >
                <ListItemIcon sx={{ minWidth: 34, color: 'inherit' }}>
                  <Icon size={17} />
                </ListItemIcon>
                <ListItemText
                  primary={t.fullLabel}
                  slotProps={{ primary: { sx: { fontSize: '0.82rem', fontWeight: selected ? 700 : 600 } } }}
                />
                {t.id === 'profile' && Number(uiState.missingProfileCount || 0) > 0 && (
                  <Chip
                    label={uiState.missingProfileCount}
                    size="small"
                    color="warning"
                    sx={{ height: 20, fontSize: '0.68rem', fontWeight: 800 }}
                  />
                )}
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      <Divider sx={{ my: 1.5 }} />

      <Box sx={{ px: 2 }}>
        <Box sx={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#71717A', px: 1, mb: 1 }}>
          Accesos Directos
        </Box>
        <List disablePadding>
          <ListItemButton component="a" href="/verificar.html" sx={{ borderRadius: '10px', py: 0.9, color: '#3F3F46' }}>
            <ListItemIcon sx={{ minWidth: 34, color: '#059669' }}>
              <CheckCircle2 size={16} />
            </ListItemIcon>
            <ListItemText primary="Verificar Certificado" slotProps={{ primary: { sx: { fontSize: '0.8rem', fontWeight: 600 } } }} />
          </ListItemButton>
          <ListItemButton component="a" href="/" sx={{ borderRadius: '10px', py: 0.9, color: '#3F3F46' }}>
            <ListItemIcon sx={{ minWidth: 34, color: '#71717A' }}>
              <ExternalLink size={16} />
            </ListItemIcon>
            <ListItemText primary="Ir al Sitio Principal" slotProps={{ primary: { sx: { fontSize: '0.8rem', fontWeight: 600 } } }} />
          </ListItemButton>
        </List>
      </Box>

      <Box sx={{ mt: 'auto', p: 2, borderTop: '1px solid #E4E4E7', bgcolor: '#FAFAFA' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5 }}>
          <Avatar sx={{ width: 34, height: 34, bgcolor: themeColors.primary, color: themeColors.goldLight, fontSize: '0.78rem', fontWeight: 700 }}>
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {uiState.userName || 'Participante'}
            </Box>
            <Box sx={{ fontSize: '0.68rem', color: '#71717A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {uiState.userEmail}
            </Box>
          </Box>
        </Box>
        {uiState.isAdmin && (
          <Button
            fullWidth
            component="a"
            href="/admin.html"
            variant="contained"
            color="secondary"
            size="small"
            startIcon={<ShieldCheck size={14} />}
            sx={{ mb: 1, fontSize: '0.75rem' }}
          >
            Ir a Admin Master
          </Button>
        )}
        <Button
          id="signOutBtn"
          fullWidth
          variant="outlined"
          size="small"
          startIcon={<LogOut size={14} />}
          onClick={() => window.__fcPortalSignOut && window.__fcPortalSignOut()}
          sx={{ borderColor: '#E4E4E7', color: '#09090B', fontSize: '0.75rem' }}
        >
          Cerrar Sesión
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
                borderRight: '1px solid #E4E4E7',
                bgcolor: '#FFFFFF',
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
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          transitionDuration={{ enter: 320, exit: 240 }}
          ModalProps={{ keepMounted: true }}
          slotProps={{
            backdrop: { sx: { backdropFilter: 'blur(4px)', bgcolor: 'rgba(9,9,11,0.45)' } },
            paper: { sx: { width: 274 } }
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
          bgcolor: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #E4E4E7'
        }}
      >
        <Toolbar
          sx={{
            px: { xs: 2, sm: 3 },
            minHeight: 64,
            justifyContent: 'space-between',
            gap: 1.5
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: 1, minWidth: 0 }}>
            {uiState.loggedIn && (
              <IconButton
                id="portalSidebarToggleBtn"
                onClick={() => (isDesktop ? setDesktopOpen((v) => !v) : setMobileOpen((v) => !v))}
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
              <Box component="a" href="/" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, textDecoration: 'none', color: 'inherit' }}>
                <Box sx={{ width: 34, height: 34, borderRadius: '10px', bgcolor: themeColors.primary, color: themeColors.goldLight, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.82rem' }}>
                  FC
                </Box>
                <Box sx={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 700, fontSize: '0.95rem' }}>
                  FeliCoach Academy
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
                  maxWidth: 380
                }}
              >
                <Search size={16} color="#71717A" />
                <InputBase
                  id="portalSearchInput"
                  placeholder="Buscar curso, taller o certificado..."
                  value={uiState.searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  sx={{ fontSize: '0.82rem', flex: 1 }}
                  inputProps={{ 'aria-label': 'Buscar en mi panel' }}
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
            {uiState.loggedIn && Number(uiState.missingProfileCount || 0) > 0 && (
              <Button
                size="small"
                variant="contained"
                color="warning"
                onClick={() => handleTabChange('profile')}
                sx={{ fontSize: '0.72rem', fontWeight: 800, borderRadius: '999px', px: 1.5 }}
              >
                {isDesktop ? `Completa tu perfil (${uiState.missingProfileCount})` : 'Perfil !'}
              </Button>
            )}
            {uiState.loggedIn && uiState.isAdmin && (
              <Button
                id="adminSwitchBtn"
                component="a"
                href="/admin.html"
                variant="contained"
                color="secondary"
                size="small"
                startIcon={<ShieldCheck size={14} />}
                sx={{ fontSize: '0.75rem' }}
              >
                {isDesktop ? 'Panel Admin Master' : 'Admin'}
              </Button>
            )}
            {!uiState.loggedIn && (
              <Button component="a" href="/" variant="outlined" size="small" sx={{ borderColor: '#E4E4E7', color: '#09090B', fontSize: '0.75rem' }}>
                Volver al Inicio
              </Button>
            )}
            {uiState.loggedIn && (
              isDesktop ? (
                <Chip
                  avatar={<Avatar sx={{ bgcolor: themeColors.primary, color: themeColors.goldLight }}>{initials}</Avatar>}
                  label={uiState.userName || 'Participante'}
                  variant="outlined"
                  sx={{ borderColor: '#E4E4E7', fontWeight: 600, fontSize: '0.76rem' }}
                />
              ) : (
                <Avatar
                  aria-label={uiState.userName || 'Participante'}
                  sx={{ width: 32, height: 32, bgcolor: themeColors.primary, color: themeColors.goldLight, fontSize: '0.74rem', fontWeight: 700 }}
                >
                  {initials}
                </Avatar>
              )
            )}
          </Box>
        </Toolbar>
      </AppBar>

      {uiState.loggedIn && !isDesktop && (
        <Paper
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            borderTop: '1px solid #E4E4E7',
            bgcolor: 'rgba(255,255,255,0.96)',
            backdropFilter: 'blur(12px)'
          }}
        >
          <BottomNavigation
            showLabels
            value={uiState.activeTab}
            onChange={(_e, v) => handleTabChange(v)}
            sx={{ height: 64, bgcolor: 'transparent' }}
          >
            {PORTAL_TABS.map((t) => {
              const Icon = t.icon;
              return (
                <BottomNavigationAction
                  key={t.id}
                  value={t.id}
                  label={t.label}
                  icon={<Icon size={18} />}
                  sx={{
                    minWidth: 0,
                    px: 0.5,
                    '& .MuiBottomNavigationAction-label': { fontSize: '0.68rem', fontWeight: 600, mt: 0.4 },
                    '&.Mui-selected': { color: themeColors.accent }
                  }}
                />
              );
            })}
          </BottomNavigation>
        </Paper>
      )}
    </ThemeProvider>
  );
}

const mount = document.getElementById('muiPortalNavMount');
if (mount) {
  createRoot(mount).render(<PortalMuiApp />);
}
