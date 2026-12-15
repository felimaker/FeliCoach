// ============================================================================
// FeliCoach Instagram Hub (felicoach.com/instagram) — Linktree 3D Animado
// Motores integrados: Three.js WebGL + Anime.js + Lottie Web + Motion
// Sincronizado con Admin -> Social (perfil, imágenes, títulos, orden y clics)
// ============================================================================
import * as THREE from 'three';
import { animate as animeAnimate, stagger as animeStagger } from 'animejs';
import lottie from 'lottie-web';
import { animate as motionAnimate, inView } from 'motion';
import { initGlobalTheme } from '/js/shared/themeEngine.js';
import { trackMetaEvent } from '/js/shared/metaPixelEngine.js';
import {
  fetchSocialProfile,
  fetchSocialLinks,
  trackSocialLinkClick
} from '/js/shared/socialService.js';
import { esc, safeUrl, openModal } from '/js/shared/dialogUtils.js';
import { generateQrDataUrl } from '/js/shared/qrHelper.js';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LOTTIE_VERIFIED_BEACON = {
  v: '5.7.4',
  fr: 30,
  ip: 0,
  op: 60,
  w: 48,
  h: 48,
  nm: 'IgBeacon',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'Ring',
      sr: 1,
      ks: {
        o: { a: 1, k: [{ t: 0, s: [95] }, { t: 45, s: [0] }, { t: 60, s: [0] }] },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [24, 24, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [38, 38, 100] }, { t: 45, s: [130, 130, 100] }, { t: 60, s: [130, 130, 100] }] }
      },
      shapes: [
        { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [34, 34] }, nm: 'Ellipse' },
        { ty: 'st', c: { a: 0, k: [0.875, 0.729, 0.322, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 3 }, nm: 'Stroke' }
      ],
      ip: 0,
      op: 60,
      st: 0
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: 'Core',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [24, 24, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [90, 90, 100] }, { t: 30, s: [115, 115, 100] }, { t: 60, s: [90, 90, 100] }] }
      },
      shapes: [
        { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [14, 14] }, nm: 'Dot' },
        { ty: 'fl', c: { a: 0, k: [0.902, 0.224, 0.149, 1] }, o: { a: 0, k: 100 }, nm: 'Fill' }
      ],
      ip: 0,
      op: 60,
      st: 0
    }
  ]
};

const LOTTIE_GOLD_SPARK = {
  ...LOTTIE_VERIFIED_BEACON,
  nm: 'IgGoldSpark',
  layers: LOTTIE_VERIFIED_BEACON.layers.map((layer, idx) =>
    idx === 1
      ? {
          ...layer,
          shapes: [
            { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [14, 14] }, nm: 'Dot' },
            { ty: 'fl', c: { a: 0, k: [0.984, 0.749, 0.141, 1] }, o: { a: 0, k: 100 }, nm: 'Fill' }
          ]
        }
      : layer
  )
};

function mountIgLottieIcons() {
  document.querySelectorAll('[data-ig-lottie]').forEach((el) => {
    if (el.dataset.lottieDone) return;
    el.dataset.lottieDone = '1';
    el.style.display = 'inline-block';
    el.style.borderRadius = '9999px';
    el.style.overflow = 'hidden';
    const isGold = el.dataset.igLottie === 'gold';
    try {
      lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: !prefersReducedMotion(),
        autoplay: true,
        animationData: isGold ? LOTTIE_GOLD_SPARK : LOTTIE_VERIFIED_BEACON
      });
    } catch {
      // Fallback limpio
    }
  });
}

function createSoftGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function mountIgThreeScene(container) {
  if (!container || prefersReducedMotion()) return () => {};

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return () => {};
  }

  const scene = new THREE.Scene();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
  camera.position.z = 27;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.inset = '0';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.pointerEvents = 'none';
  container.prepend(renderer.domElement);

  // Constelación de partículas multicolor (Oro, Bermellón, Sky, Blanco)
  const count = 220;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#DFBA52'),
    new THREE.Color('#E63926'),
    new THREE.Color('#38BDF8'),
    new THREE.Color('#F8FAFC')
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 34;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
    const pick = palette[i % palette.length];
    colors[i * 3] = pick.r;
    colors[i * 3 + 1] = pick.g;
    colors[i * 3 + 2] = pick.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const glowTexture = createSoftGlowTexture();
  const pMat = new THREE.PointsMaterial({
    size: 0.72,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const particleField = new THREE.Points(pGeo, pMat);
  scene.add(particleField);

  // Grupo Giroscopio 3D Ejecutivo
  const heroGroup = new THREE.Group();
  heroGroup.position.set(0, 1.5, -5);
  scene.add(heroGroup);

  const icoGeo = new THREE.IcosahedronGeometry(7.2, 1);
  const icoMat = new THREE.MeshBasicMaterial({
    color: '#DFBA52',
    wireframe: true,
    transparent: true,
    opacity: 0.16
  });
  const icoMesh = new THREE.Mesh(icoGeo, icoMat);
  heroGroup.add(icoMesh);

  const coreGeo = new THREE.OctahedronGeometry(3.4, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: '#E63926',
    wireframe: true,
    transparent: true,
    opacity: 0.24
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  heroGroup.add(coreMesh);

  const ring1Geo = new THREE.TorusGeometry(9.6, 0.045, 16, 110);
  const ring1Mat = new THREE.MeshBasicMaterial({
    color: '#DFBA52',
    transparent: true,
    opacity: 0.28
  });
  const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
  ring1.rotation.x = Math.PI / 2.6;
  heroGroup.add(ring1);

  const ring2Geo = new THREE.TorusGeometry(11.4, 0.035, 16, 110);
  const ring2Mat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.22
  });
  const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
  ring2.rotation.y = Math.PI / 3;
  heroGroup.add(ring2);

  let targetX = 0;
  let targetY = 0;
  let smoothX = 0;
  let smoothY = 0;

  const onPointerMove = (e) => {
    targetX = (e.clientX / window.innerWidth - 0.5) * 2;
    targetY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  let rafId = 0;
  const start = performance.now();
  const renderLoop = () => {
    const t = (performance.now() - start) * 0.001;
    const scrollFactor = (window.scrollY || 0) * 0.0014;
    smoothX += (targetX - smoothX) * 0.05;
    smoothY += (targetY - smoothY) * 0.05;

    particleField.rotation.y = t * 0.045 + smoothX * 0.22;
    particleField.rotation.x = Math.sin(t * 0.25) * 0.08 + smoothY * 0.14 + scrollFactor;

    heroGroup.rotation.y = -t * 0.12 + smoothX * 0.28;
    heroGroup.rotation.x = t * 0.07 + smoothY * 0.16;
    heroGroup.position.y = 1.5 - scrollFactor * 2.5 + Math.sin(t * 0.9) * 0.45;

    coreMesh.rotation.y = t * 0.35;
    coreMesh.rotation.z = -t * 0.22;
    ring1.rotation.z = t * 0.18;
    ring2.rotation.z = -t * 0.14;

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(renderLoop);
  };
  renderLoop();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    pGeo.dispose();
    pMat.dispose();
    glowTexture.dispose();
    icoGeo.dispose();
    icoMat.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    ring1Geo.dispose();
    ring1Mat.dispose();
    ring2Geo.dispose();
    ring2Mat.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

function runIgChoreography() {
  if (prefersReducedMotion()) return;

  try {
    animeAnimate('[data-ig-top]', {
      opacity: [0, 1],
      translateY: [-14, 0],
      duration: 550,
      ease: 'outExpo'
    });

    animeAnimate('[data-ig-hero]', {
      opacity: [0.92, 1],
      translateY: [10, 0],
      scale: [0.985, 1],
      duration: 580,
      ease: 'outExpo'
    });

    animeAnimate('.ig-social-pill', {
      opacity: [0, 1],
      translateY: [10, 0],
      scale: [0.9, 1],
      duration: 500,
      delay: animeStagger(55, { start: 220 }),
      ease: 'outBack'
    });

    animeAnimate('#igLinksStack .ig-link-card', {
      opacity: [0, 1],
      translateY: [28, 0],
      scale: [0.96, 1],
      duration: 680,
      delay: animeStagger(85, { start: 260 }),
      ease: 'outExpo'
    });

    // Contadores numéricos en vivo con Anime.js
    document.querySelectorAll('[data-ig-count]').forEach((el) => {
      const target = Number(el.dataset.igCount || 0);
      const prefix = el.dataset.igPrefix || '';
      const suffix = el.dataset.igSuffix || '';
      const state = { val: 0 };
      animeAnimate(state, {
        val: target,
        duration: 1200,
        delay: 280,
        ease: 'outCubic',
        onUpdate: () => {
          el.textContent = `${prefix}${Math.round(state.val)}${suffix}`;
        }
      });
    });

    // Flotación suave continua en el ícono de la tarjeta destacada
    const featuredIcon = document.querySelector('[data-ig-featured-icon]');
    if (featuredIcon) {
      animeAnimate(featuredIcon, {
        translateY: [-2, 3],
        duration: 2100,
        direction: 'alternate',
        loop: true,
        ease: 'inOutSine'
      });
    }
  } catch {
    // Fallback sin animaciones bloqueantes
  }

  // Interacciones físicas tipo resorte con Motion.dev
  document.querySelectorAll('#igLinksStack .ig-link-card').forEach((card) => {
    const iconBadge = card.querySelector('[data-ig-card-icon]');
    const arrowPill = card.querySelector('[data-ig-arrow]');

    card.addEventListener('pointerenter', () => {
      motionAnimate(card, { y: -4, scale: 1.015 }, { type: 'spring', stiffness: 360, damping: 24 });
      if (iconBadge) motionAnimate(iconBadge, { scale: 1.08, rotate: -3 }, { type: 'spring', stiffness: 380, damping: 20 });
      if (arrowPill) motionAnimate(arrowPill, { x: 4, scale: 1.08 }, { type: 'spring', stiffness: 400, damping: 20 });
    });

    card.addEventListener('pointerleave', () => {
      motionAnimate(card, { y: 0, scale: 1 }, { type: 'spring', stiffness: 320, damping: 26 });
      if (iconBadge) motionAnimate(iconBadge, { scale: 1, rotate: 0 }, { type: 'spring', stiffness: 340, damping: 22 });
      if (arrowPill) motionAnimate(arrowPill, { x: 0, scale: 1 }, { type: 'spring', stiffness: 360, damping: 24 });
    });

    card.addEventListener('pointerdown', () => {
      motionAnimate(card, { scale: 0.98 }, { duration: 0.12 });
    });

    card.addEventListener('pointerup', () => {
      motionAnimate(card, { scale: 1.01 }, { type: 'spring', stiffness: 400, damping: 20 });
    });
  });

  // Revelado elegante por scroll con Motion inView
  document.querySelectorAll('[data-ig-scroll-reveal]').forEach((section) => {
    section.style.opacity = '0';
    section.style.transform = 'translateY(22px)';
    inView(
      section,
      () => {
        motionAnimate(section, { opacity: 1, y: 0 }, { duration: 0.65, easing: [0.22, 1, 0.36, 1] });
      },
      { amount: 0.18 }
    );
  });
}

function normalizeIgLinkUrl(rawUrl) {
  const safe = safeUrl(rawUrl, { allowRelative: true }) || '#';
  return safe.replace(/^\/lp\//i, '/instagram/').replace(/^https:\/\/felicoach\.com\/lp\//i, '/instagram/');
}

function resolveIgThumbUrl(rawImgUrl) {
  const safe = safeUrl(rawImgUrl, { allowRelative: true }) || '';
  if (!safe || /\/images\/gallery\/Entrenamientos\//i.test(safe)) return '';
  return safe;
}

function getLinkIconBadge(item, isFeatured) {
  const key = `${item.slug || ''} ${item.title || ''} ${item.url || ''}`.toLowerCase();

  let badgeTone = 'bg-white/10 text-champagne-light border border-white/15 shadow-lg shadow-black/40';
  let svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;

  if (isFeatured || key.includes('entrenamiento') || key.includes('liderazgo') || key.includes('transform')) {
    badgeTone = isFeatured
      ? 'bg-gradient-to-br from-amber-400 via-orange-400 to-vermilion text-slate-950 shadow-xl shadow-orange-500/35 ring-1 ring-amber-200/50'
      : 'bg-amber-400/15 text-amber-300 border border-amber-400/30 shadow-lg shadow-amber-500/15';
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`;
  } else if (key.includes('video') || key.includes('pack')) {
    badgeTone = 'bg-rose-500/20 text-rose-300 border border-rose-400/30 shadow-lg shadow-rose-500/15';
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>`;
  } else if (key.includes('ia') || key.includes('curso') || key.includes('academy')) {
    badgeTone = 'bg-sky-500/20 text-sky-300 border border-sky-400/30 shadow-lg shadow-sky-500/15';
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/><path d="M16 10v1a4 4 0 0 1-8 0v-1"/><path d="M12 15v7"/><path d="M8 19h8"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="5" r="2"/></svg>`;
  } else if (key.includes('libro') || key.includes('book')) {
    badgeTone = 'bg-amber-500/20 text-amber-200 border border-amber-400/30 shadow-lg shadow-amber-500/15';
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;
  } else if (key.includes('whatsapp') || key.includes('wa.me')) {
    badgeTone = 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 shadow-lg shadow-emerald-500/20';
    svg = `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.05c-.24.68-1.39 1.29-1.93 1.37-.5.07-1.13.1-1.83-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.17 1.4Z"/></svg>`;
  }

  return `<div data-ig-card-icon ${isFeatured ? 'data-ig-featured-icon' : ''} class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform ${badgeTone}">${svg}</div>`;
}

async function bootIgHub() {
  initGlobalTheme();
  const root = document.getElementById('igLinktreeRoot');
  if (!root) return;

  const [profile, links] = await Promise.all([
    fetchSocialProfile(),
    fetchSocialLinks({ includeInactive: false })
  ]);

  const orderedLinks = [...links].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const networks = Array.isArray(profile.social_networks) ? profile.social_networks : [];
  const avatarSrc = safeUrl(profile.avatar_url, { allowRelative: true }) || '/images/site/carlos_molano.jpg';

  root.innerHTML = `
    <div class="relative min-h-screen overflow-hidden pb-16 ig-stage">
      <!-- Capas de Fondo Animadas: Aurora Mesh + Grid Arquitectónica + Escena 3D Three.js -->
      <div class="ig-aurora-orb ig-aurora-orb-1" aria-hidden="true"></div>
      <div class="ig-aurora-orb ig-aurora-orb-2" aria-hidden="true"></div>
      <div class="ig-aurora-orb ig-aurora-orb-3" aria-hidden="true"></div>
      <div class="pointer-events-none fixed inset-0 ig-grid-pattern" aria-hidden="true"></div>
      <div id="igThreeBg" class="pointer-events-none fixed inset-0 z-0 opacity-85" aria-hidden="true"></div>

      <!-- Barra superior minimalista con botones concretos en móvil -->
      <div data-ig-top class="relative z-10 max-w-xl mx-auto px-4 pt-5 flex items-center justify-between text-xs gap-2">
        <a href="https://felicoach.com/" class="inline-flex items-center justify-center whitespace-nowrap gap-1.5 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 font-display font-bold text-white hover:bg-white/20 transition-all shadow-lg shadow-black/40 shrink-0">
          <span class="sm:hidden">Volver</span><span class="hidden sm:inline">← felicoach.com</span>
        </a>
        <button id="igShareBtn" type="button" class="inline-flex items-center justify-center whitespace-nowrap gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 font-display font-extrabold transition-all cursor-pointer shadow-lg shadow-amber-500/25 shrink-0">
          <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3h-1M14 20h6"/></svg>
          <span class="sm:hidden">QR</span><span class="hidden sm:inline">Compartir / QR</span>
        </button>
      </div>

      <!-- Contenedor Central Glassmorphic -->
      <main class="relative z-10 max-w-xl mx-auto px-4 pt-6 space-y-6">
        <!-- Hero Profile Card con Halo Rotatorio Independiente, Sello Verificado Lottie & Métricas Animadas -->
        <header data-ig-hero class="ig-hero-panel rounded-[2rem] p-6 sm:p-7 text-center space-y-4">
          <div class="relative inline-block">
            <div class="absolute -inset-1 rounded-full ig-avatar-halo" aria-hidden="true"></div>
            <img
              src="${esc(avatarSrc)}"
              alt="${esc(profile.display_name)}"
              width="112"
              height="112"
              fetchpriority="high"
              class="relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover object-top mx-auto border-[3px] border-[#07080D]"
            />
            <span title="Cuenta Oficial Verificada" class="z-20 w-8 h-8 sm:w-9 sm:h-9 absolute -bottom-1 -right-1 flex items-center justify-center">
              <svg viewBox="0 0 40 40" class="w-full h-full drop-shadow-[0_4px_10px_rgba(0,149,246,0.55)]" role="img" aria-label="Cuenta verificada">
                <path d="M20,4.6Q27.81,1.15 30.89,9.11Q38.85,12.19 35.4,20Q38.85,27.81 30.89,30.89Q27.81,38.85 20,35.4Q12.19,38.85 9.11,30.89Q1.15,27.81 4.6,20Q1.15,12.19 9.11,9.11Q12.19,1.15 20,4.6Z" fill="#0095F6" stroke="#07080D" stroke-width="2.6" paint-order="stroke" />
                <path d="M14.2 20.5l4 4 7.8-8.2" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
          </div>

          <div>
            <h1 class="font-display font-extrabold text-2xl sm:text-3xl text-transparent bg-clip-text bg-gradient-to-r from-white via-amber-100 to-amber-300 tracking-tight">
              ${esc(profile.display_name)}
            </h1>
            <div class="mt-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 border border-white/15">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <p class="font-mono text-[11px] font-bold text-champagne-light">${esc(profile.handle || '@felicoach')}</p>
            </div>
            <p class="text-xs sm:text-sm text-white/75 max-w-md mx-auto mt-2.5 leading-relaxed">
              ${esc(profile.bio)}
            </p>
          </div>

          <!-- Cinta de Autoridad Animada (Anime.js Counters) -->
          <div class="grid grid-cols-3 gap-2 pt-1 max-w-sm mx-auto">
            <div class="rounded-2xl bg-white/[0.06] border border-white/10 py-2 px-2 shadow-inner">
              <strong data-ig-count="15" data-ig-prefix="+" class="block font-display text-sm sm:text-base text-white">+15</strong>
              <span class="block text-[10px] text-white/60 uppercase tracking-wider">Años</span>
            </div>
            <div class="rounded-2xl bg-white/[0.06] border border-white/10 py-2 px-2 shadow-inner">
              <strong data-ig-count="500" data-ig-prefix="+" class="block font-display text-sm sm:text-base text-champagne-light">+500</strong>
              <span class="block text-[10px] text-white/60 uppercase tracking-wider">Líderes</span>
            </div>
            <div class="rounded-2xl bg-white/[0.06] border border-white/10 py-2 px-2 shadow-inner">
              <strong data-ig-count="3" class="block font-display text-sm sm:text-base text-emerald-300">3</strong>
              <span class="mt-0.5 flex items-center justify-center gap-1.5" aria-label="Estados Unidos, Colombia y México">
                <span title="Estados Unidos" class="inline-flex w-[18px] h-[18px] rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.65)] ring-1 ring-white/30 overflow-hidden hover:scale-110 transition-transform">
                  <svg viewBox="0 0 24 24" class="w-full h-full" aria-hidden="true">
                    <defs>
                      <radialGradient id="igFlagShine" cx="30%" cy="25%" r="75%">
                        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.58"/>
                        <stop offset="45%" stop-color="#ffffff" stop-opacity="0.06"/>
                        <stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>
                      </radialGradient>
                    </defs>
                    <rect width="24" height="24" fill="#ffffff"/>
                    <rect y="0" width="24" height="3.5" fill="#DC2626"/>
                    <rect y="7" width="24" height="3.5" fill="#DC2626"/>
                    <rect y="14" width="24" height="3.5" fill="#DC2626"/>
                    <rect y="20.5" width="24" height="3.5" fill="#DC2626"/>
                    <rect width="12.5" height="12.5" fill="#1E3A8A"/>
                    <circle cx="4" cy="3.8" r="1" fill="#ffffff"/>
                    <circle cx="8.5" cy="3.8" r="1" fill="#ffffff"/>
                    <circle cx="6.25" cy="6.4" r="1" fill="#ffffff"/>
                    <circle cx="4" cy="9" r="1" fill="#ffffff"/>
                    <circle cx="8.5" cy="9" r="1" fill="#ffffff"/>
                    <rect width="24" height="24" fill="url(#igFlagShine)"/>
                  </svg>
                </span>
                <span title="Colombia" class="inline-flex w-[18px] h-[18px] rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.65)] ring-1 ring-white/30 overflow-hidden hover:scale-110 transition-transform">
                  <svg viewBox="0 0 24 24" class="w-full h-full" aria-hidden="true">
                    <rect y="0" width="24" height="12" fill="#FACC15"/>
                    <rect y="12" width="24" height="6" fill="#1D4ED8"/>
                    <rect y="18" width="24" height="6" fill="#DC2626"/>
                    <rect width="24" height="24" fill="url(#igFlagShine)"/>
                  </svg>
                </span>
                <span title="México" class="inline-flex w-[18px] h-[18px] rounded-full shadow-[0_3px_8px_rgba(0,0,0,0.65)] ring-1 ring-white/30 overflow-hidden hover:scale-110 transition-transform">
                  <svg viewBox="0 0 24 24" class="w-full h-full" aria-hidden="true">
                    <rect x="0" width="8" height="24" fill="#15803D"/>
                    <rect x="8" width="8" height="24" fill="#F8FAFC"/>
                    <rect x="16" width="8" height="24" fill="#DC2626"/>
                    <circle cx="12" cy="12" r="2.2" fill="#92400E"/>
                    <circle cx="12" cy="11.6" r="1.1" fill="#D97706"/>
                    <rect width="24" height="24" fill="url(#igFlagShine)"/>
                  </svg>
                </span>
              </span>
            </div>
          </div>

          ${
            networks.length > 0
              ? `<nav aria-label="Redes oficiales" class="flex flex-wrap items-center justify-center gap-2 pt-1">
                  ${networks
                    .map((net) => {
                      const href = safeUrl(net.url, { allowRelative: true });
                      if (!href) return '';
                      return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="ig-social-pill px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 hover:border-amber-300/60 text-[11px] font-display font-bold text-white transition-colors shadow-md shadow-black/40">${esc(net.label)}</a>`;
                    })
                    .join('')}
                </nav>`
              : ''
          }
        </header>

        <!-- Lista Dinámica de Enlaces (Linktree Glassmorphic con Sombras Profundas) -->
        <section id="igLinksStack" class="space-y-3.5" aria-label="Enlaces oficiales de Carlos Molano">
          ${orderedLinks
            .map((item) => {
              const href = normalizeIgLinkUrl(item.url);
              const isExternal = href.startsWith('http');
              const imgUrl = resolveIgThumbUrl(item.image_url);
              const isFeatured = Boolean(item.is_featured);

              return `
                <a
                  href="${esc(href)}"
                  ${isExternal ? 'target="_blank" rel="noopener noreferrer"' : ''}
                  data-ig-link-id="${esc(item.id)}"
                  class="ig-link-card group block rounded-2xl p-4 ${
                    isFeatured ? 'ig-glass-featured text-white' : 'ig-glass-card text-white'
                  }"
                >
                  ${isFeatured ? '<div class="ig-shimmer-beam" aria-hidden="true"></div>' : ''}
                  <div class="relative flex items-center gap-3.5">
                    ${
                      imgUrl
                        ? `<img data-ig-card-icon src="${esc(imgUrl)}" alt="${esc(item.title)}" loading="lazy" class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover shrink-0 border ${
                            isFeatured ? 'border-amber-300/60 shadow-lg shadow-orange-500/30' : 'border-white/20 shadow-md shadow-black/50'
                          }" />`
                        : getLinkIconBadge(item, isFeatured)
                    }
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-1.5 mb-1">
                        ${
                          item.badge
                            ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                isFeatured
                                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold shadow-sm'
                                  : 'bg-white/10 text-champagne-light border border-white/15'
                              }">
                                ${isFeatured ? '<span data-ig-lottie="gold" class="w-3.5 h-3.5 inline-block shrink-0"></span>' : ''}
                                <span>${esc(item.badge)}</span>
                              </span>`
                            : ''
                        }
                      </div>
                      <h2 class="font-display font-bold text-sm sm:text-base leading-snug text-white group-hover:text-champagne-light transition-colors">
                        ${esc(item.title)}
                      </h2>
                      ${
                        item.subtitle
                          ? `<p class="text-[11px] sm:text-xs mt-0.5 line-clamp-2 ${
                              isFeatured ? 'text-white/80' : 'text-white/65'
                            }">${esc(item.subtitle)}</p>`
                          : ''
                      }
                    </div>
                    <span data-ig-arrow class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-md ${
                      isFeatured
                        ? 'bg-amber-400 text-slate-950 font-extrabold shadow-amber-500/30'
                        : 'bg-white/10 text-white group-hover:bg-white/20 border border-white/10'
                    }">→</span>
                  </div>
                </a>
              `;
            })
            .join('')}
        </section>

        <!-- Contexto E-E-A-T y Preguntas Frecuentes -->
        <section data-ig-scroll-reveal aria-label="Preguntas frecuentes sobre FeliCoach" class="ig-glass-card rounded-2xl p-5 space-y-2.5 text-left">
          <h2 class="font-display font-bold text-xs uppercase tracking-widest text-champagne-light">Sobre Carlos Molano · FeliCoach Academy</h2>
          <p class="text-xs text-white/75 leading-relaxed">
            Más de 15 años formando líderes, médicos y dueños de negocio en EE. UU., Colombia y México en arquitectura empresarial, automatizaciones con IA y liderazgo transformacional certificable.
          </p>
          <div class="grid grid-cols-1 gap-2 pt-1">
            <details class="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs">
              <summary class="font-display font-bold cursor-pointer text-white">¿Dónde puedo ver el temario completo de AI NextGen y talleres?</summary>
              <p class="mt-1.5 text-white/70">En <a href="/instagram/curso-ia.html" class="underline font-semibold text-champagne-light">Curso de IA</a>, <a href="/instagram/entrenamientos.html" class="underline font-semibold text-champagne-light">Entrenamientos</a> o en <a href="/portal.html" class="underline font-semibold text-champagne-light">FeliCoach Academy Portal</a>.</p>
            </details>
            <details class="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs">
              <summary class="font-display font-bold cursor-pointer text-white">¿Los certificados son verificables oficialmente?</summary>
              <p class="mt-1.5 text-white/70">Sí, cada diploma emitido cuenta con código único validable en <a href="/verificar.html" class="underline font-semibold text-champagne-light">felicoach.com/verificar.html</a>.</p>
            </details>
          </div>
        </section>

        <!-- Footer limpio -->
        <footer data-ig-scroll-reveal class="pt-4 text-center space-y-2 text-[11px] text-white/55">
          <div class="flex flex-wrap justify-center gap-3 font-semibold">
            <a href="/" class="hover:text-champagne-light transition-colors">Inicio</a>
            <span>·</span>
            <a href="/portal.html" class="hover:text-champagne-light transition-colors">Campus &amp; Cursos</a>
            <span>·</span>
            <a href="/tienda.html" class="hover:text-champagne-light transition-colors">Tienda</a>
            <span>·</span>
            <a href="/verificar.html" class="hover:text-champagne-light transition-colors">Verificar Certificado</a>
          </div>
          <p>© ${new Date().getFullYear()} FeliCoach · felicoach.com/instagram</p>
        </footer>
      </main>
    </div>
  `;

  mountIgThreeScene(document.getElementById('igThreeBg'));
  mountIgLottieIcons();
  runIgChoreography();
  trackMetaEvent('InstagramHubView', {
    source: 'instagram_bio',
    links_count: orderedLinks.length,
    social_count: networks.length
  });

  root.querySelectorAll('[data-ig-link-id]').forEach((anchor) => {
    anchor.addEventListener('click', () => {
      const found = orderedLinks.find((l) => String(l.id) === anchor.dataset.igLinkId);
      if (found) trackSocialLinkClick(found);
    });
  });

  document.getElementById('igShareBtn')?.addEventListener('click', async () => {
    trackMetaEvent('InstagramShareQR', { url: window.location.href });
    let dialog = document.getElementById('igShareQrDialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'igShareQrDialog';
      dialog.setAttribute('closedby', 'any');
      dialog.className = 'rounded-3xl border border-obsidian/15 bg-white text-obsidian p-6 max-w-sm w-[calc(100%-1.5rem)] shadow-2xl text-center';
      document.body.appendChild(dialog);
    }
    const shareUrl = window.location.href;
    const qrData = await generateQrDataUrl(shareUrl);
    dialog.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <strong class="font-display text-sm">Compartir felicoach.com/instagram</strong>
        <form method="dialog"><button class="w-7 h-7 rounded-full bg-paper font-bold text-xs cursor-pointer">✕</button></form>
      </div>
      <img src="${qrData}" alt="QR felicoach.com/instagram" class="w-52 h-52 mx-auto rounded-2xl border border-obsidian/10 p-2 bg-white" />
      <p class="text-xs text-obsidian/70 mt-3">Escanea o copia el enlace oficial de Instagram Bio.</p>
      <div class="mt-3 flex gap-2">
        <button type="button" id="igCopyShareUrl" class="shadcn-btn shadcn-btn-primary rounded-full text-xs flex-1 cursor-pointer whitespace-nowrap"><span class="sm:hidden">Copiar</span><span class="hidden sm:inline">Copiar Enlace</span></button>
        <a href="${qrData}" download="QR-felicoach-instagram.png" class="shadcn-btn shadcn-btn-outline rounded-full text-xs flex-1 whitespace-nowrap"><span class="sm:hidden">Descargar</span><span class="hidden sm:inline">Descargar QR</span></a>
      </div>
    `;
    dialog.querySelector('#igCopyShareUrl')?.addEventListener('click', async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      const copyBtn = dialog.querySelector('#igCopyShareUrl');
      if (copyBtn) copyBtn.textContent = '¡Copiado! ✓';
    });
    openModal(dialog);
  });
}

bootIgHub();
