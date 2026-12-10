// ============================================================================
// FeliCoach Multi-Design Certificate Studio & Real PDF Engine (10 Diseños)
// Soporta:
// - 10 Diseños Ejecutivos Distintos
// - 4 Disposiciones (centered, left_editorial, top_ribbon, double_seal)
// - 3 Órdenes de Bloques (standard, recipient_first, allies_bottom)
// - Mínimo 1 Aliado con Logo + 1 Firmante Digital
// - Generación y Descarga Directa en PDF Real (.pdf A4 Landscape via jsPDF) + PNG
// ============================================================================
import { jsPDF } from 'jspdf';

const imageCache = new Map();

function loadImageSafe(src) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return Promise.resolve(imageCache.get(src));
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const THEMES = {
  editorial: {
    bg: '#F5F3EE', cardBg: '#FAF8F4', outerBorder: '#121210', innerBorder: '#C5A059',
    kicker: '#9A7B38', title: '#121210', muted: '#57534E', accent: '#C5A059',
    badgeBg: '#121210', badgeText: '#F5F3EE', serifTitle: true, isDark: false
  },
  navy_gold: {
    bg: '#091124', cardBg: '#0E1A35', outerBorder: '#EAB308', innerBorder: 'rgba(234, 179, 8, 0.38)',
    kicker: '#FACC15', title: '#F8FAFC', muted: '#CBD5E1', accent: '#EAB308',
    badgeBg: '#EAB308', badgeText: '#091124', serifTitle: true, isDark: true
  },
  clinical_teal: {
    bg: '#F8FAFC', cardBg: '#FFFFFF', outerBorder: '#0284C7', innerBorder: '#14B8A6',
    kicker: '#0284C7', title: '#0F172A', muted: '#475569', accent: '#0D9488',
    badgeBg: '#0F172A', badgeText: '#38BDF8', serifTitle: false, isDark: false
  },
  swiss_minimal: {
    bg: '#FFFFFF', cardBg: '#FFFFFF', outerBorder: '#18181B', innerBorder: '#E4E4E7',
    kicker: '#E63926', title: '#09090B', muted: '#52525B', accent: '#E63926',
    badgeBg: '#18181B', badgeText: '#FFFFFF', serifTitle: false, isDark: false
  },
  obsidian_vermilion: {
    bg: '#09090B', cardBg: '#141418', outerBorder: '#E63926', innerBorder: 'rgba(255,255,255,0.16)',
    kicker: '#FF6B57', title: '#FAFAFA', muted: '#A1A1AA', accent: '#E63926',
    badgeBg: '#E63926', badgeText: '#FFFFFF', serifTitle: false, isDark: true
  },
  emerald_prestige: {
    bg: '#06281E', cardBg: '#0A3629', outerBorder: '#D4AF37', innerBorder: 'rgba(212,175,55,0.35)',
    kicker: '#F3D06B', title: '#F8FAFC', muted: '#CBD5E1', accent: '#D4AF37',
    badgeBg: '#D4AF37', badgeText: '#06281E', serifTitle: true, isDark: true
  },
  royal_burgundy: {
    bg: '#FBF7F0', cardBg: '#FFFDF9', outerBorder: '#7F1D1D', innerBorder: '#C59B27',
    kicker: '#7F1D1D', title: '#271313', muted: '#5C4747', accent: '#991B1B',
    badgeBg: '#7F1D1D', badgeText: '#FFFDF9', serifTitle: true, isDark: false
  },
  aurora_tech: {
    bg: '#0B1026', cardBg: '#111936', outerBorder: '#6366F1', innerBorder: '#38BDF8',
    kicker: '#38BDF8', title: '#F8FAFC', muted: '#94A3B8', accent: '#6366F1',
    badgeBg: '#6366F1', badgeText: '#FFFFFF', serifTitle: false, isDark: true
  },
  titanium_corporate: {
    bg: '#F1F5F9', cardBg: '#FFFFFF', outerBorder: '#334155', innerBorder: '#94A3B8',
    kicker: '#334155', title: '#0F172A', muted: '#475569', accent: '#475569',
    badgeBg: '#1E293B', badgeText: '#F8FAFC', serifTitle: false, isDark: false
  },
  warm_terracotta: {
    bg: '#FFFBF5', cardBg: '#FFFFFF', outerBorder: '#C2410C', innerBorder: '#FDBA74',
    kicker: '#C2410C', title: '#1C1917', muted: '#57534E', accent: '#EA580C',
    badgeBg: '#C2410C', badgeText: '#FFFFFF', serifTitle: true, isDark: false
  }
};

function drawAlliesStrip(ctx, allies, allyImgs, anchorX, y, align = 'center', theme) {
  if (!allies.length) return;
  const slotW = 240;
  const gap = 28;
  const totalW = allies.length * slotW + (allies.length - 1) * gap;
  let startX = align === 'left' ? anchorX : anchorX - totalW / 2;

  allies.forEach((ally, idx) => {
    const img = allyImgs[idx];
    if (img) {
      const maxH = 70;
      const maxW = 220;
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      const drawX = align === 'left' ? startX : startX + (slotW - dw) / 2;
      ctx.drawImage(img, drawX, y + (maxH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = theme.title;
      ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = align === 'left' ? 'left' : 'center';
      ctx.fillText(ally.name, align === 'left' ? startX : startX + slotW / 2, y + 40);
    }
    startX += slotW + gap;
  });
}

export async function renderMultiDesignCertificate(canvas, payload) {
  if (!canvas || !payload) return;
  const ctx = canvas.getContext('2d');
  const W = 2000;
  const H = 1414;
  canvas.width = W;
  canvas.height = H;

  const designKey = THEMES[payload.design_key] ? payload.design_key : 'editorial';
  const theme = THEMES[designKey];
  const layoutMode = payload.layout_mode || (designKey === 'swiss_minimal' ? 'left_editorial' : 'centered');
  const sectionOrder = payload.section_order || 'standard';

  // 1. Fondo y Disposición (layoutMode)
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  if (layoutMode === 'left_editorial') {
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(0, 0, 128, H);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(128, 0, 14, H);
  } else if (layoutMode === 'top_ribbon') {
    ctx.fillStyle = theme.cardBg;
    ctx.fillRect(48, 48, W - 96, H - 96);
    ctx.strokeStyle = theme.innerBorder;
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.fillStyle = theme.outerBorder;
    ctx.fillRect(48, 48, W - 96, 118);
  } else {
    ctx.fillStyle = theme.cardBg;
    ctx.fillRect(52, 52, W - 104, H - 104);
    ctx.strokeStyle = theme.outerBorder;
    ctx.lineWidth = 6;
    ctx.strokeRect(56, 56, W - 112, H - 112);
    ctx.strokeStyle = theme.innerBorder;
    ctx.lineWidth = layoutMode === 'double_seal' ? 4 : 2.5;
    ctx.strokeRect(78, 78, W - 156, H - 156);
  }

  // Sello circular decorativo para double_seal
  if (layoutMode === 'double_seal') {
    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W - 220, 235, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W - 220, 235, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = theme.kicker;
    ctx.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFICIAL', W - 220, 228);
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('FELICOACH', W - 220, 250);
    ctx.restore();
  }

  const isLeft = layoutMode === 'left_editorial';
  const anchorX = isLeft ? 210 : W / 2;
  const contentWidth = isLeft ? 1580 : 1560;
  ctx.textAlign = isLeft ? 'left' : 'center';

  const allies = Array.isArray(payload.allies) ? payload.allies.slice(0, 4) : [];
  const allyImgs = await Promise.all(allies.map((a) => loadImageSafe(a.logo_url)));

  let cursorY = layoutMode === 'top_ribbon' ? 116 : 155;

  // Banda superior de texto si es top_ribbon
  if (layoutMode === 'top_ribbon') {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(String(payload.header_kicker || 'CERTIFICADO EJECUTIVO DE APROBACIÓN').toUpperCase(), anchorX, 118);
    cursorY = 200;
  }

  // Orden 1: Aliados arriba (standard)
  if (sectionOrder === 'standard' && allies.length > 0) {
    drawAlliesStrip(ctx, allies, allyImgs, anchorX, cursorY - 24, isLeft ? 'left' : 'center', theme);
    cursorY += 105;
  }

  if (layoutMode !== 'top_ribbon') {
    ctx.fillStyle = theme.kicker;
    ctx.font = '800 23px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(String(payload.header_kicker || 'CERTIFICADO EJECUTIVO DE APROBACIÓN').toUpperCase(), anchorX, cursorY);
    cursorY += 50;
  }

  ctx.fillStyle = theme.muted;
  ctx.font = '500 23px Inter, system-ui, sans-serif';
  ctx.fillText('Se otorga la presente acreditación oficial a:', anchorX, cursorY);

  // Nombre del Participante
  cursorY += 98;
  ctx.fillStyle = theme.title;
  ctx.font = theme.serifTitle
    ? '700 72px Georgia, "Times New Roman", serif'
    : '800 68px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.recipient_name || 'Participante FeliCoach', anchorX, cursorY);

  const metaParts = [];
  if (payload.recipient_document) metaParts.push(`ID: ${payload.recipient_document}`);
  if (payload.recipient_profession) metaParts.push(payload.recipient_profession);
  if (payload.recipient_company) metaParts.push(payload.recipient_company);
  if (payload.recipient_city) metaParts.push(payload.recipient_city);

  if (metaParts.length > 0) {
    cursorY += 46;
    ctx.fillStyle = theme.muted;
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.fillText(metaParts.join('  ·  '), anchorX, cursorY);
  }

  cursorY += 34;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (isLeft) {
    ctx.moveTo(anchorX, cursorY);
    ctx.lineTo(anchorX + 260, cursorY);
  } else {
    ctx.moveTo(anchorX - 190, cursorY);
    ctx.lineTo(anchorX + 190, cursorY);
  }
  ctx.stroke();

  // Leyenda Académica
  cursorY += 50;
  ctx.fillStyle = theme.muted;
  ctx.font = '400 24px Inter, system-ui, sans-serif';
  const legendLines = wrapLines(ctx, payload.academic_legend, contentWidth - 160).slice(0, 3);
  for (const l of legendLines) {
    ctx.fillText(l, anchorX, cursorY);
    cursorY += 34;
  }

  // Programa + Horas
  cursorY += 28;
  ctx.fillStyle = theme.title;
  ctx.font = theme.serifTitle
    ? '700 42px Georgia, "Times New Roman", serif'
    : '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapLines(ctx, `«${payload.program_title}»`, contentWidth - 110).slice(0, 2);
  for (const tl of titleLines) {
    ctx.fillText(tl, anchorX, cursorY);
    cursorY += 50;
  }

  const signedDate = payload.signed_at
    ? new Date(payload.signed_at).toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      })
    : new Date().toLocaleDateString('es-CO');

  cursorY += 8;
  ctx.fillStyle = theme.kicker;
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `Intensidad acreditada: ${payload.hours || 8} horas ejecutivas  ·  Emitido: ${signedDate}`,
    anchorX,
    cursorY
  );

  // Orden 2: Aliados en medio (recipient_first)
  if (sectionOrder === 'recipient_first' && allies.length > 0) {
    cursorY += 32;
    drawAlliesStrip(ctx, allies, allyImgs, anchorX, cursorY, isLeft ? 'left' : 'center', theme);
  }

  // Firmas Digitales (Mínimo 1 obligatorio)
  const signers = Array.isArray(payload.signers) && payload.signers.length > 0
    ? payload.signers.slice(0, 3)
    : [
        {
          full_name: 'Carlos Molano',
          role_title: 'Master Coach & Director General',
          institution: 'FeliCoach Executive Academy',
          signature_url: '/images/signatures/carlos-molano-sign.svg'
        }
      ];

  const sigImgs = await Promise.all(signers.map((s) => loadImageSafe(s.signature_url)));
  const sigBaseY = sectionOrder === 'allies_bottom' ? H - 255 : H - 210;
  const sigColW = 390;
  const sigGap = 60;
  const totalSigW = signers.length * sigColW + (signers.length - 1) * sigGap;
  let sigX = isLeft ? anchorX : anchorX - totalSigW / 2;

  signers.forEach((signer, i) => {
    const colCenter = sigX + sigColW / 2;
    const sImg = sigImgs[i];

    if (sImg) {
      const maxW = 260;
      const maxH = 88;
      const ratio = Math.min(maxW / sImg.width, maxH / sImg.height);
      const dw = sImg.width * ratio;
      const dh = sImg.height * ratio;
      if (theme.isDark) {
        ctx.save();
        ctx.filter = 'brightness(0) invert(1)';
        ctx.drawImage(sImg, colCenter - dw / 2, sigBaseY - 96 + (maxH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(sImg, colCenter - dw / 2, sigBaseY - 96 + (maxH - dh) / 2, dw, dh);
      }
    }

    ctx.textAlign = 'center';
    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sigX + 35, sigBaseY);
    ctx.lineTo(sigX + sigColW - 35, sigBaseY);
    ctx.stroke();

    ctx.fillStyle = theme.title;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(signer.full_name, colCenter, sigBaseY + 32);

    ctx.fillStyle = theme.muted;
    ctx.font = '600 17px Inter, system-ui, sans-serif';
    ctx.fillText(signer.role_title, colCenter, sigBaseY + 56);

    if (signer.institution) {
      ctx.fillStyle = theme.kicker;
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText(signer.institution, colCenter, sigBaseY + 78);
    }

    sigX += sigColW + sigGap;
  });

  // Orden 3: Aliados abajo (allies_bottom)
  if (sectionOrder === 'allies_bottom' && allies.length > 0) {
    drawAlliesStrip(ctx, allies, allyImgs, isLeft ? anchorX : W / 2, H - 150, isLeft ? 'left' : 'center', theme);
  }

  // Sello Inferior de Código Único Verificable
  const codeText = `CÓDIGO VERIFICABLE: ${payload.certificate_code || 'FC-PREVIEW'}`;
  ctx.fillStyle = theme.badgeBg;
  const pillW = 450;
  const pillH = 44;
  const pillX = W - 96 - pillW;
  const pillY = H - 118;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 22);
  ctx.fill();

  ctx.fillStyle = theme.badgeText;
  ctx.font = '700 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(codeText, pillX + pillW / 2, pillY + 28);
}

// Genera un PDF A4 Horizontal real en memoria (Blob) desde el Canvas HD
export function generateCertificatePdfBlob(canvas) {
  if (!canvas) return null;
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  });
  const imgData = canvas.toDataURL('image/png', 1.0);
  pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  return pdf.output('blob');
}

export function downloadCanvasAsPdf(canvas, code = 'FELICOACH') {
  if (!canvas) return;
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  });
  const imgData = canvas.toDataURL('image/png', 1.0);
  pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  pdf.save(`Certificado-${code}.pdf`);
}

export function downloadCanvasAsPng(canvas, code = 'FELICOACH') {
  if (!canvas) return;
  const a = document.createElement('a');
  a.download = `Certificado-${code}.png`;
  a.href = canvas.toDataURL('image/png', 1.0);
  a.click();
}

export function printCanvasAsPdf(canvas, title = 'Certificado FeliCoach') {
  downloadCanvasAsPdf(canvas, title.replace(/[^A-Za-z0-9-_]+/g, '-').slice(0, 32) || 'FELICOACH');
}

// Pad interactivo para dibujar Firma Digital en vivo (Mouse & Touch)
export function createSignaturePad(canvas) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  canvas.width = 640;
  canvas.height = 200;

  let drawing = false;
  let hasStrokes = false;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = '#102A43';

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drawing = true;
    hasStrokes = true;
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  });

  const stop = () => {
    drawing = false;
  };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  return {
    clear() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      hasStrokes = false;
    },
    isEmpty() {
      return !hasStrokes;
    },
    toBlob() {
      return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    },
    toDataUrl() {
      return canvas.toDataURL('image/png');
    }
  };
}
