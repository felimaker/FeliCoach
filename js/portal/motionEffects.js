// ============================================================================
// FeliCoach Academy · Motor de Animaciones con Motion (Paquete NPM 'motion')
// Transiciones fluidas aceleradas por GPU con respeto a prefers-reduced-motion
// ============================================================================
import { animate, stagger, inView } from 'motion';

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function animateViewEnter(container) {
  if (!container || reducedMotion()) return;
  animate(
    container,
    { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0px)'] },
    { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
  );
  const cards = container.querySelectorAll('[data-motion-card]');
  if (cards.length > 0) {
    animate(
      cards,
      {
        opacity: [0, 1],
        transform: ['translateY(18px) scale(0.98)', 'translateY(0px) scale(1)']
      },
      { duration: 0.42, delay: stagger(0.05), ease: [0.22, 1, 0.36, 1] }
    );
  }
}

export function animateSectionScrollReveals(selector = '[data-motion-reveal]') {
  if (reducedMotion()) return;
  const els = document.querySelectorAll(selector);
  if (!els.length) return;

  inView(
    els,
    (element) => {
      animate(
        element,
        { opacity: [0, 1], transform: ['translateY(24px)', 'translateY(0px)'] },
        { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
      );
    },
    { amount: 0.15 }
  );
}

export function pulseSuccess(el) {
  if (!el || reducedMotion()) return;
  animate(
    el,
    { transform: ['scale(0.97)', 'scale(1.02)', 'scale(1)'] },
    { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
  );
}
