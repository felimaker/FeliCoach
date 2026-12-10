// ============================================================================
// Starmedica · 09-DICIEMBRE — Executive Communication Workbook (Solo Participante)
// 100% Workbook Llenable + Rúbrica + Generador PDF Plantilla Única FeliCoach
// (El Flow Diario del Facilitador vive por separado en flow-admin.html)
// ============================================================================
import { getCurrentSession, getUserProfile, isAdminUser } from '/js/portal/authService.js';
import { checkProgramAccess } from '/js/shared/lmsService.js';
import { bindDialogLightDismissFallback } from '/js/shared/dialogUtils.js';
import {
  renderWorkbook,
  clearWorkbookData,
  hydrateWorkbookFromCloud,
  downloadWorkbookPdf,
  escapeHtml
} from './workbook.js';

const PROGRAM_SLUG = 'taller-starmedica-09-diciembre';
let toastTimer = null;

function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function updateSyncStatus(text) {
  const el = document.getElementById('cloud-sync-status');
  if (el) el.textContent = text;
}

function showAccessGate(reason, isLoggedIn) {
  const gate = document.getElementById('access-gate-wrap');
  const app = document.getElementById('workshop-app');
  const roleIndicator = document.getElementById('role-indicator');
  if (roleIndicator) roleIndicator.textContent = 'Acceso restringido';
  app.hidden = true;
  gate.hidden = false;

  gate.innerHTML = `
    <div class="access-gate">
      <span class="brand-badge">Taller Corporativo · Starmedica (09-DICIEMBRE)</span>
      <h2>${isLoggedIn ? 'Acceso sujeto a aprobación en lista' : 'Inicia sesión para ingresar al taller'}</h2>
      <p>${escapeHtml(reason)}</p>
      <div class="gate-actions">
        <a class="btn btn-primary" href="/portal.html?program=${encodeURIComponent(PROGRAM_SLUG)}" style="text-decoration:none;">
          ${isLoggedIn ? 'Solicitar / Verificar Acceso en Mi Panel →' : 'Iniciar Sesión o Crear Cuenta →'}
        </a>
        <a class="btn btn-outline" href="/" style="text-decoration:none;">Ir al Inicio FeliCoach</a>
      </div>
    </div>
  `;
}

function renderWorkbookView() {
  const main = document.getElementById('main-content');
  const wbNav = [
    { id: 'wb-prep', label: '1. Prep. Rápida' },
    { id: 'wb-feedback', label: '2. Feedback' },
    { id: 'wb-tecnica', label: '3. Técnica' },
    { id: 'wb-reingenieria', label: '4. Reingeniería' },
    { id: 'wb-herramientas', label: '5. Herramientas IA' },
    { id: 'wb-cierre-d1', label: '6. Cierre & Tarea' },
    { id: 'wb-d2-s1', label: '7. Día 2 · S1' },
    { id: 'wb-d2-s2', label: '8. Día 2 · S2' },
    { id: 'wb-papeletas', label: '9. Papeletas ✂' }
  ];
  const nav = document.getElementById('jump-nav');
  if (nav) {
    nav.innerHTML = wbNav
      .map((item) => `<button class="jump-pill" data-wb-target="${item.id}">${item.label}</button>`)
      .join('');
    nav.querySelectorAll('[data-wb-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.dataset.wbTarget);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  renderWorkbook(main, showToast, updateSyncStatus);
}

function bindControls() {
  document.getElementById('print-workbook-btn')?.addEventListener('click', () => {
    const file = downloadWorkbookPdf();
    showToast(`PDF generado: ${file} ✓`);
  });

  document.getElementById('reset-all-btn')?.addEventListener('click', () => {
    clearWorkbookData(updateSyncStatus);
    showToast('Campos del Workbook limpiados');
    renderWorkbookView();
  });

  const rubricDialog = document.getElementById('rubric-modal');
  bindDialogLightDismissFallback(rubricDialog);
  document.getElementById('rubric-btn')?.addEventListener('click', () => {
    rubricDialog?.showModal();
  });
}

async function bootstrap() {
  bindControls();
  const session = await getCurrentSession().catch(() => null);
  if (!session?.user) {
    showAccessGate(
      'Este Workbook personalizado para Starmedica requiere ingresar con tu cuenta registrada en FeliCoach Academy.',
      false
    );
    return;
  }

  const profile = await getUserProfile(session.user);
  const admin = isAdminUser(profile, session.user);
  const access = await checkProgramAccess(session.user.id, PROGRAM_SLUG, admin);

  if (!access.allowed) {
    const msg =
      access.status === 'pending'
        ? 'Tu solicitud para unirte a Starmedica · 09-DICIEMBRE ya fue recibida y está pendiente de aprobación por el Administrador Master.'
        : 'Para acceder al Workbook de Starmedica · 09-DICIEMBRE debes solicitar unirte al taller desde tu Panel de Usuario.';
    showAccessGate(msg, true);
    return;
  }

  const roleIndicator = document.getElementById('role-indicator');
  if (roleIndicator) {
    roleIndicator.textContent = admin ? 'Admin · Vista Workbook' : 'Participante Aprobado';
  }

  const backLink = document.getElementById('back-portal-link');
  if (backLink && admin) {
    backLink.href = '/admin.html';
    backLink.textContent = '← Panel Admin Master';
  }

  await hydrateWorkbookFromCloud(session.user, profile, updateSyncStatus);

  document.getElementById('access-gate-wrap').hidden = true;
  document.getElementById('workshop-app').hidden = false;
  renderWorkbookView();
}

bootstrap();
