// ============================================================================
// FeliCoach Landing Page Enhancer (para las 4 Landings SEO de ig.felicoach.com)
// Inicializa: Tema Global (5 diseños), Formulario de Contacto SMTP Gmail,
// animaciones sutiles y menú responsive.
// ============================================================================
import { initGlobalTheme } from '/js/shared/themeEngine.js';
import { mountContactFormWidget } from '/js/shared/contactFormWidget.js';
import { initAllLottieBadges, initGlobalScrollReveals } from '/js/shared/disruptiveMotion.js';

export function bootSeoLanding({
  sourcePage,
  defaultInterest,
  interests,
  heading,
  subheading
}) {
  initGlobalTheme();
  initAllLottieBadges();
  initGlobalScrollReveals();

  mountContactFormWidget('fc-contact-form', {
    sourcePage,
    defaultInterest,
    interests,
    heading,
    subheading
  });
}
