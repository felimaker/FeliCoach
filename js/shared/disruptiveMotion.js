// ============================================================================
// FELICOACH DISRUPTIVE MOTION ENGINE (4 Motores Unificados)
// 1. Three.js   -> Escena 3D WebGL interactiva visible (Esfera Neural + Partículas)
// 2. Anime.js   -> Coreografía DOM/SVG y contadores numéricos al hacer scroll
// 3. Lottie Web -> Iconografía vectorial animada JSON (SVG escalable)
// 4. Motion     -> Animaciones de entrada al desplazar en TODA la web
// ============================================================================
import * as THREE from 'three';
import { animate as animeAnimate, stagger as animeStagger } from 'animejs';
import lottie from 'lottie-web';
import { animate as motionAnimate, inView, stagger as motionStagger } from 'motion';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ----------------------------------------------------------------------------
// 1. THREE.JS — Escena WebGL 3D Interactiva (Esfera Neural + Constelación)
// ----------------------------------------------------------------------------
export function mountThreeHeroCanvas(container, { subtle = false } = {}) {
  if (!container || prefersReducedMotion()) return () => {};

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return () => {};
  }

  const scene = new THREE.Scene();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || 620;
  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1000);
  camera.position.z = subtle ? 34 : 26;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.inset = '0';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.pointerEvents = 'none';
  renderer.domElement.style.zIndex = '0';
  container.prepend(renderer.domElement);

  // Partículas luminosas
  const count = subtle ? 110 : 260;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cGold = new THREE.Color('#DFBA52');
  const cVermilion = new THREE.Color('#E63926');
  const cSky = new THREE.Color('#38BDF8');

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 48;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 28;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    const pick = i % 5 === 0 ? cVermilion : i % 2 === 0 ? cGold : cSky;
    colors[i * 3] = pick.r;
    colors[i * 3 + 1] = pick.g;
    colors[i * 3 + 2] = pick.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: subtle ? 0.28 : 0.42,
    vertexColors: true,
    transparent: true,
    opacity: subtle ? 0.48 : 0.88
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // Esfera Geodésica Ejecutiva 3D + Anillo Orbital Dorado
  const wireGeo = new THREE.IcosahedronGeometry(subtle ? 8.5 : 10.5, 2);
  const wireMat = new THREE.MeshBasicMaterial({
    color: '#DFBA52',
    wireframe: true,
    transparent: true,
    opacity: subtle ? 0.12 : 0.22
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  wireMesh.position.set(subtle ? 9 : 8.5, 0, -4);
  scene.add(wireMesh);

  const torusGeo = new THREE.TorusGeometry(subtle ? 10 : 12.8, 0.05, 16, 100);
  const torusMat = new THREE.MeshBasicMaterial({
    color: '#E63926',
    transparent: true,
    opacity: subtle ? 0.16 : 0.35
  });
  const torus = new THREE.Mesh(torusGeo, torusMat);
  torus.position.copy(wireMesh.position);
  torus.rotation.x = Math.PI / 3;
  scene.add(torus);

  let mouseX = 0;
  let mouseY = 0;
  const onPointerMove = (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const onResize = () => {
    if (!container) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || 560;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  let rafId = 0;
  const startMs = performance.now();
  const tick = () => {
    const t = (performance.now() - startMs) * 0.001;
    points.rotation.y = t * 0.05 + mouseX * 0.18;
    points.rotation.x = mouseY * 0.1;
    wireMesh.rotation.y = -t * 0.1 + mouseX * 0.2;
    wireMesh.rotation.x = t * 0.06 + mouseY * 0.12;
    torus.rotation.z = t * 0.12;
    torus.rotation.y = mouseX * 0.25;
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  };
  tick();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    geo.dispose();
    mat.dispose();
    wireGeo.dispose();
    wireMat.dispose();
    torusGeo.dispose();
    torusMat.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

// ----------------------------------------------------------------------------
// 2. ANIME.JS — Coreografía de Entrada y Contadores Numéricos
// ----------------------------------------------------------------------------
export function runAnimeHeroSequence(selector = '.hero-anim, [data-anime-hero]') {
  if (prefersReducedMotion()) return;
  const nodes = document.querySelectorAll(selector);
  if (!nodes.length) return;
  try {
    animeAnimate(nodes, {
      opacity: [0, 1],
      translateY: [26, 0],
      duration: 780,
      delay: animeStagger(90),
      ease: 'outExpo'
    });
  } catch {
    // fallback
  }
}

export function initAnimeScrollCounters(selector = '[data-anime-count]') {
  const els = document.querySelectorAll(selector);
  if (!els.length) return;

  els.forEach((el) => {
    if (el.dataset.animeCounted) return;
    const target = Number(el.dataset.animeCount || 0);
    const suffix = el.dataset.animeSuffix || '';
    const prefix = el.dataset.animePrefix || '';
    if (!target || prefersReducedMotion()) {
      el.textContent = `${prefix}${target}${suffix}`;
      return;
    }

    inView(
      el,
      () => {
        if (el.dataset.animeCounted) return;
        el.dataset.animeCounted = '1';
        const stateObj = { val: 0 };
        try {
          animeAnimate(stateObj, {
            val: target,
            duration: 1300,
            ease: 'outCubic',
            onUpdate: () => {
              el.textContent = `${prefix}${Math.round(stateObj.val).toLocaleString('en-US')}${suffix}`;
            }
          });
        } catch {
          el.textContent = `${prefix}${target}${suffix}`;
        }
      },
      { amount: 0.25 }
    );
  });
}

// ----------------------------------------------------------------------------
// 3. LOTTIE WEB — Animaciones Vectoriales JSON Embebidas (SVG nativo)
// ----------------------------------------------------------------------------
const LOTTIE_PULSE_BEACON = {
  v: '5.7.4',
  fr: 30,
  ip: 0,
  op: 60,
  w: 48,
  h: 48,
  nm: 'PulseBeacon',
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
        o: { a: 1, k: [{ t: 0, s: [90] }, { t: 45, s: [0] }, { t: 60, s: [0] }] },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [24, 24, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [35, 35, 100] }, { t: 45, s: [125, 125, 100] }, { t: 60, s: [125, 125, 100] }] }
      },
      shapes: [
        { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [34, 34] }, nm: 'Ellipse' },
        { ty: 'st', c: { a: 0, k: [0.902, 0.224, 0.149, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 3 }, nm: 'Stroke' }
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
        s: { a: 1, k: [{ t: 0, s: [92, 92, 100] }, { t: 30, s: [112, 112, 100] }, { t: 60, s: [92, 92, 100] }] }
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

export function mountLottieBeacon(container) {
  if (!container || container.dataset.lottieMounted) return null;
  container.dataset.lottieMounted = '1';
  try {
    return lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: !prefersReducedMotion(),
      autoplay: true,
      animationData: LOTTIE_PULSE_BEACON
    });
  } catch {
    return null;
  }
}

export function initAllLottieBadges(selector = '[data-lottie-beacon]') {
  document.querySelectorAll(selector).forEach((el) => mountLottieBeacon(el));
}

// ----------------------------------------------------------------------------
// 4. MOTION — Animaciones de Entrada al Desplazar en TODA la Web
// ----------------------------------------------------------------------------
export function initGlobalScrollReveals(customSelector = '') {
  if (prefersReducedMotion()) return;
  const selector =
    customSelector ||
    'section[id]:not(#top), [data-motion-reveal], [data-reveal], [data-slide-left], [data-slide-right], [data-slide-up], .bento-card, .shadcn-card, .service-pillar-card, article';

  const elements = Array.from(document.querySelectorAll(selector));
  elements.forEach((el, idx) => {
    if (el.dataset.motionRevealBound) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.88 && window.scrollY < 40) {
      el.dataset.motionRevealBound = '1';
      return;
    }

    const slideX = el.hasAttribute('data-slide-left')
      ? -36
      : el.hasAttribute('data-slide-right')
        ? 36
        : 0;
    const slideY = slideX !== 0 ? 10 : 30;

    el.dataset.motionRevealBound = '1';
    el.style.opacity = '0';
    el.style.transform = `translate3d(${slideX}px, ${slideY}px, 0) scale(0.985)`;

    inView(
      el,
      () => {
        motionAnimate(
          el,
          {
            opacity: [0, 1],
            x: [slideX, 0],
            y: [slideY, 0],
            scale: [0.985, 1]
          },
          {
            duration: 0.68,
            delay: Math.min((idx % 5) * 0.065, 0.26),
            ease: [0.22, 1, 0.36, 1]
          }
        );
      },
      { amount: 0.08 }
    );
  });

  initProInteractiveCards();
}

export function initProInteractiveCards() {
  if (prefersReducedMotion() || typeof document === 'undefined') return;

  // Flotación suave en badges y píldoras pro
  document.querySelectorAll('[data-float-motion]').forEach((el, idx) => {
    if (el.dataset.floatBound) return;
    el.dataset.floatBound = '1';
    try {
      animeAnimate(el, {
        translateY: [-4, 4],
        duration: 2400 + (idx % 3) * 350,
        delay: idx * 140,
        direction: 'alternate',
        loop: true,
        ease: 'inOutSine'
      });
    } catch {
      // fallback
    }
  });

  // Micro-inclinación 3D sutil y sombra dinámica en tarjetas Pro
  document.querySelectorAll('.bento-card, .service-pillar-card, .pro-depth-card').forEach((card) => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = '1';
    card.addEventListener('pointermove', (e) => {
      if (window.innerWidth < 768) return;
      const r = card.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -3.5;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 3.5;
      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-5px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

export function animateListEntrance(containerSelector) {
  if (prefersReducedMotion()) return;
  const items = document.querySelectorAll(`${containerSelector} > *`);
  if (!items.length) return;
  motionAnimate(
    items,
    { opacity: [0, 1], y: [14, 0] },
    { duration: 0.42, delay: motionStagger(0.05), ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateSwitchToggle(thumbEl, trackEl, isOn) {
  if (!thumbEl || prefersReducedMotion()) return;
  motionAnimate(
    thumbEl,
    { x: isOn ? 16 : 0, scale: [1, 1.15, 1] },
    { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
  );
  if (trackEl) {
    motionAnimate(
      trackEl,
      { backgroundColor: isOn ? '#059669' : 'rgba(9, 9, 11, 0.25)' },
      { duration: 0.22 }
    );
  }
}

export function animateModalOpen(dialogEl) {
  if (!dialogEl || prefersReducedMotion()) return;
  motionAnimate(
    dialogEl,
    { opacity: [0, 1], scale: [0.94, 1], y: [10, 0] },
    { duration: 0.26, ease: [0.22, 1, 0.36, 1] }
  );
}
