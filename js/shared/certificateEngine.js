// ============================================================================
// FeliCoach Multi-Design Certificate Studio & Signature Pad Engine
// Renderiza en <canvas> HD (2000 x 1414 px) los 4 diseños ejecutivos con:
// - Logos reales de Convenios / Aliados
// - Firmas Digitales reales (1 a 3 firmantes)
// - Código único verificable + Descarga PNG HD + Impresión PDF A4 Horizontal
// ============================================================================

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
    bg: '#F5F3EE',
    cardBg: '#FAF8F4',
    outerBorder: '#121210',
    innerBorder: '#C5A059',
    kicker: '#9A7B38',
    title: '#121210',
    muted: '#57534E',
    accent: '#C5A059',
    badgeBg: '#121210',
    badgeText: '#F5F3EE',
    serifTitle: true
  },
  navy_gold: {
    bg: '#091124',
    cardBg: '#0E1A35',
    outerBorder: '#EAB308',
    innerBorder: 'rgba(234, 179, 8, 0.38)',
    kicker: '#FACC15',
    title: '#F8FAFC',
    muted: '#CBD5E1',
    accent: '#EAB308',
    badgeBg: '#EAB308',
    badgeText: '#091124',
    serifTitle: true
  },
  clinical_teal: {
    bg: '#F8FAFC',
    cardBg: '#FFFFFF',
    outerBorder: '#0284C7',
    innerBorder: '#14B8A6',
    kicker: '#0284C7',
    title: '#0F172A',
    muted: '#475569',
    accent: '#0D9488',
    badgeBg: '#0F172A',
    badgeText: '#38BDF8',
    serifTitle: false
  },
  swiss_minimal: {
    bg: '#FFFFFF',
    cardBg: '#FFFFFF',
    outerBorder: '#18181B',
    innerBorder: '#E4E4E7',
    kicker: '#D9381E',
    title: '#09090B',
    muted: '#52525B',
    accent: '#D9381E',
    badgeBg: '#18181B',
    badgeText: '#FFFFFF',
    serifTitle: false
  }
};

export async function renderMultiDesignCertificate(canvas, payload) {
  if (!canvas || !payload) return;
  const ctx = canvas.getContext('2d');
  const W = 2000;
  const H = 1414;
  canvas.width = W;
  canvas.height = H;

  const designKey = THEMES[payload.design_key] ? payload.design_key : 'editorial';
  const theme = THEMES[designKey];

  // 1. Fondo Base
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  if (designKey === 'swiss_minimal') {
    // Barra arquitectónica izquierda
    ctx.fillStyle = '#18181B';
    ctx.fillRect(0, 0, 120, H);
    ctx.fillStyle = '#D9381E';
    ctx.fillRect(120, 0, 14, H);
  } else {
    // Marco exterior + interior ejecutivo
    ctx.fillStyle = theme.cardBg;
    ctx.fillRect(52, 52, W - 104, H - 104);

    ctx.strokeStyle = theme.outerBorder;
    ctx.lineWidth = 6;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    ctx.strokeStyle = theme.innerBorder;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(78, 78, W - 156, H - 156);

    if (designKey === 'clinical_teal') {
      const grad = ctx.createLinearGradient(78, 78, W - 78, 78);
      grad.addColorStop(0, '#0284C7');
      grad.addColorStop(1, '#14B8A6');
      ctx.fillStyle = grad;
      ctx.fillRect(78, 78, W - 156, 16);
    }
  }

  const centerX = designKey === 'swiss_minimal' ? (W + 134) / 2 : W / 2;
  const contentWidth = designKey === 'swiss_minimal' ? 1520 : 1560;

  // 2. Franja Superior: Convenios / Aliados con Logo
  const allies = Array.isArray(payload.allies) ? payload.allies.slice(0, 4) : [];
  const allyImgs = await Promise.all(allies.map((a) => loadImageSafe(a.logo_url)));

  let cursorY = 150;
  if (allies.length > 0) {
    const slotW = 280;
    const gap = 36;
    const totalW = allies.length * slotW + (allies.length - 1) * gap;
    let startX = centerX - totalW / 2;

    allies.forEach((ally, idx) => {
      const img = allyImgs[idx];
      if (img) {
        const maxH = 78;
        const maxW = 260;
        const ratio = Math.min(maxW / img.width, maxH / img.height);
        const drawW = img.width * ratio;
        const drawH = img.height * ratio;
        ctx.drawImage(img, startX + (slotW - drawW) / 2, cursorY - 24 + (maxH - drawH) / 2, drawW, drawH);
      } else {
        ctx.fillStyle = theme.title;
        ctx.font = '700 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ally.name, startX + slotW / 2, cursorY + 22);
      }
      startX += slotW + gap;
    });
    cursorY += 115;
  } else {
    cursorY += 45;
  }

  // 3. Kicker y Encabezado Institucional
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.kicker;
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    String(payload.header_kicker || 'CERTIFICADO EJECUTIVO DE APROBACIÓN').toUpperCase(),
    centerX,
    cursorY
  );

  cursorY += 54;
  ctx.fillStyle = theme.muted;
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('FeliCoach Executive Academy otorga la presente acreditación oficial a:', centerX, cursorY);

  // 4. Nombre del Participante
  cursorY += 108;
  ctx.fillStyle = theme.title;
  ctx.font = theme.serifTitle
    ? '700 76px Georgia, "Times New Roman", serif'
    : '800 72px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.recipient_name || 'Participante FeliCoach', centerX, cursorY);

  // Sub-línea de Identificación / Cargo / Empresa / Ciudad
  const metaParts = [];
  if (payload.recipient_document) metaParts.push(`ID: ${payload.recipient_document}`);
  if (payload.recipient_profession) metaParts.push(payload.recipient_profession);
  if (payload.recipient_company) metaParts.push(payload.recipient_company);
  if (payload.recipient_city) metaParts.push(payload.recipient_city);

  if (metaParts.length > 0) {
    cursorY += 48;
    ctx.fillStyle = theme.muted;
    ctx.font = '600 23px system-ui, -apple-system, sans-serif';
    ctx.fillText(metaParts.join('  ·  '), centerX, cursorY);
  }

  // Divisor fino
  cursorY += 38;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(centerX - 190, cursorY);
  ctx.lineTo(centerX + 190, cursorY);
  ctx.stroke();

  // 5. Leyenda Académica
  cursorY += 56;
  ctx.fillStyle = theme.muted;
  ctx.font = '400 25px system-ui, -apple-system, sans-serif';
  const legendLines = wrapLines(ctx, payload.academic_legend, contentWidth - 180).slice(0, 3);
  for (const l of legendLines) {
    ctx.fillText(l, centerX, cursorY);
    cursorY += 36;
  }

  // 6. Título del Curso / Taller + Intensidad Horaria
  cursorY += 34;
  ctx.fillStyle = theme.title;
  ctx.font = theme.serifTitle
    ? '700 44px Georgia, "Times New Roman", serif'
    : '800 42px system-ui, -apple-system, sans-serif';
  const titleLines = wrapLines(ctx, `«${payload.program_title}»`, contentWidth - 120).slice(0, 2);
  for (const tl of titleLines) {
    ctx.fillText(tl, centerX, cursorY);
    cursorY += 52;
  }

  const signedDate = payload.signed_at
    ? new Date(payload.signed_at).toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      })
    : new Date().toLocaleDateString('es-CO');

  cursorY += 10;
  ctx.fillStyle = theme.kicker;
  ctx.font = '700 23px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Intensidad acreditada: ${payload.hours || 8} horas ejecutivas  ·  Fecha de firma: ${signedDate}`,
    centerX,
    cursorY
  );

  // 7. Bloque de Firmantes y Firmas Digitales (1 a 3 firmantes)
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
  const sigBaseY = H - 220;
  const sigColW = 420;
  const sigGap = 70;
  const totalSigW = signers.length * sigColW + (signers.length - 1) * sigGap;
  let sigX = centerX - totalSigW / 2;

  signers.forEach((signer, i) => {
    const colCenter = sigX + sigColW / 2;
    const sImg = sigImgs[i];

    if (sImg) {
      const maxW = 280;
      const maxH = 95;
      const ratio = Math.min(maxW / sImg.width, maxH / sImg.height);
      const dw = sImg.width * ratio;
      const dh = sImg.height * ratio;
      if (designKey === 'navy_gold') {
        ctx.save();
        ctx.filter = 'brightness(0) invert(1)';
        ctx.drawImage(sImg, colCenter - dw / 2, sigBaseY - 102 + (maxH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(sImg, colCenter - dw / 2, sigBaseY - 102 + (maxH - dh) / 2, dw, dh);
      }
    }

    ctx.strokeStyle = theme.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sigX + 40, sigBaseY);
    ctx.lineTo(sigX + sigColW - 40, sigBaseY);
    ctx.stroke();

    ctx.fillStyle = theme.title;
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(signer.full_name, colCenter, sigBaseY + 34);

    ctx.fillStyle = theme.muted;
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(signer.role_title, colCenter, sigBaseY + 60);

    if (signer.institution) {
      ctx.fillStyle = theme.kicker;
      ctx.font = '600 16px system-ui, -apple-system, sans-serif';
      ctx.fillText(signer.institution, colCenter, sigBaseY + 84);
    }

    sigX += sigColW + sigGap;
  });

  // 8. Sello Inferior de Código Único Verificable
  const codeText = `CÓDIGO VERIFICABLE: ${payload.certificate_code || 'FC-PREVIEW'}`;
  ctx.fillStyle = theme.badgeBg;
  const pillW = 460;
  const pillH = 48;
  const pillX = W - 110 - pillW;
  const pillY = H - 134;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 24);
  ctx.fill();

  ctx.fillStyle = theme.badgeText;
  ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(codeText, pillX + pillW / 2, pillY + 30);
}

export function downloadCanvasAsPng(canvas, code = 'FELICOACH') {
  if (!canvas) return;
  const a = document.createElement('a');
  a.download = `Certificado-${code}.png`;
  a.href = canvas.toDataURL('image/png', 1.0);
  a.click();
}

export function printCanvasAsPdf(canvas, title = 'Certificado FeliCoach') {
  if (!canvas) return;
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const win = window.open('', '_blank', 'width=1120,height=800');
  if (!win) return;
  win.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <title>${String(title).replace(/[<>]/g, '')}</title>
      <style>
        @page { size: A4 landscape; margin: 0; }
        html, body { margin: 0; padding: 0; background: #111; display: flex; align-items: center; justify-content: center; height: 100%; }
        img { width: 100%; max-width: 297mm; height: auto; display: block; }
      </style>
    </head>
    <body>
      <img src="${dataUrl}" alt="Certificado Oficial" onload="setTimeout(() => { window.print(); }, 250);" />
    </body>
    </html>
  `);
  win.document.close();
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
