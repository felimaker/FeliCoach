// Register GSAP ScrollTrigger
gsap.registerPlugin(ScrollTrigger);

// Hero cinematic entrance timeline
const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
heroTl
  .from('.recipient-badge', { y: -20, opacity: 0, duration: 0.6 })
  .from('.hero-title span', { y: 40, opacity: 0, duration: 0.7, stagger: 0.14 }, '-=0.3')
  .from('.hero-sub', { y: 20, opacity: 0, duration: 0.5 }, '-=0.3')
  .from('.hero-quote', { x: -25, opacity: 0, duration: 0.65 }, '-=0.25')
  .from('.hero-cta-row a', { y: 20, opacity: 0, duration: 0.5, stagger: 0.12 }, '-=0.3');

// Video theater reveal
gsap.from('.video-section', {
  scrollTrigger: { trigger: '.video-section', start: 'top 85%', once: true },
  y: 35,
  opacity: 0,
  duration: 0.8,
  ease: 'power2.out',
});

// Section headers & staggered cards
document.querySelectorAll('.section').forEach((section) => {
  const headerEls = section.querySelectorAll('.section-label, h2, .lead');
  if (headerEls.length) {
    gsap.from(headerEls, {
      scrollTrigger: { trigger: section, start: 'top 84%', once: true },
      y: 25,
      opacity: 0,
      duration: 0.65,
      stagger: 0.1,
      ease: 'power2.out',
    });
  }

  const cards = section.querySelectorAll('.card:not(.approval-box):not(.price-table):not(.workbook-box)');
  if (cards.length) {
    gsap.from(cards, {
      scrollTrigger: { trigger: section, start: 'top 78%', once: true },
      y: 32,
      opacity: 0,
      scale: 0.96,
      duration: 0.6,
      stagger: 0.1,
      ease: 'power2.out',
    });
  }
});

// Workbook checklist stagger
gsap.from('.checklist div', {
  scrollTrigger: { trigger: '.workbook-box', start: 'top 80%', once: true },
  x: 24,
  opacity: 0,
  duration: 0.45,
  stagger: 0.08,
  ease: 'power2.out',
});

// Price table rows stagger
gsap.from('.price-row', {
  scrollTrigger: { trigger: '.price-table', start: 'top 82%', once: true },
  x: -20,
  opacity: 0,
  duration: 0.45,
  stagger: 0.08,
  ease: 'power2.out',
});

// Approval box pop-in
gsap.from('.approval-box', {
  scrollTrigger: { trigger: '.approval-box', start: 'top 85%', once: true },
  y: 28,
  scale: 0.97,
  opacity: 0,
  duration: 0.65,
  ease: 'back.out(1.4)',
});

// View mode switcher: Todo / Solo Video / Solo Contenido
const viewButtons = document.querySelectorAll('.pill-btn');
const videoSection = document.querySelector('[data-section="video"]');
const contentWrapper = document.querySelector('[data-section="content"]');

viewButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    viewButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const mode = btn.dataset.view;

    if (mode === 'all') {
      videoSection.classList.remove('hidden');
      contentWrapper.classList.remove('hidden');
    } else if (mode === 'video') {
      videoSection.classList.remove('hidden');
      contentWrapper.classList.add('hidden');
      videoSection.scrollIntoView({ behavior: 'smooth' });
    } else if (mode === 'content') {
      videoSection.classList.add('hidden');
      contentWrapper.classList.remove('hidden');
    }
    ScrollTrigger.refresh();
  });
});

// Approval Modal
const modal = document.getElementById('approveModal');
const openBtn = document.getElementById('openApproveBtn');
const closeBtn = document.getElementById('closeModalBtn');
const confirmBtn = document.getElementById('confirmApproveBtn');
const modalForm = document.getElementById('modalForm');
const modalSuccess = document.getElementById('modalSuccess');
const whatsappLink = document.getElementById('whatsappLink');

openBtn.addEventListener('click', () => {
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
  gsap.fromTo('.modal-card', { y: 24, scale: 0.95, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.35, ease: 'power2.out' });
});

const closeModal = () => {
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
};

closeBtn.addEventListener('click', closeModal);
modal.querySelector('.modal-backdrop').addEventListener('click', closeModal);

confirmBtn.addEventListener('click', () => {
  const name = document.getElementById('approverName').value.trim() || 'Vilma Ocampo';
  const notes = document.getElementById('approverNotes').value.trim();
  const msg = encodeURIComponent(
    `Hola Carlos, soy ${name} (Starmedica). Apruebo la propuesta "Executive Communication Experience" por $2.400.000 COP.${notes ? ` Notas: ${notes}` : ''}`
  );
  whatsappLink.href = `https://wa.me/?text=${msg}`;

  modalForm.classList.add('hidden');
  modalSuccess.classList.remove('hidden');
  gsap.fromTo('#modalSuccess', { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.6)' });
});
