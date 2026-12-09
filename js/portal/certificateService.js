// ============================================================================
// FeliCoach Academy · Generador y Gestor de Certificados Online Verificables
// Renderizado Canvas HD (1600x1130) + Descarga PNG + Impresión PDF + Supabase
// ============================================================================
import { supabase } from './supabaseClient.js';

const LOCAL_CERT_KEY = 'felicoach_certificates_v1';

function readLocalCerts(userId) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_CERT_KEY) || '{}');
    return all[userId] || [];
  } catch {
    return [];
  }
}

function saveLocalCert(userId, cert) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_CERT_KEY) || '{}');
    const list = all[userId] || [];
    const idx = list.findIndex(c => c.certificate_code === cert.certificate_code || c.course_slug === cert.course_slug);
    if (idx >= 0) list[idx] = cert;
    else list.unshift(cert);
    all[userId] = list;
    localStorage.setItem(LOCAL_CERT_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

function generateCertCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < 6; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FC-${new Date().getFullYear()}-${token}`;
}

export async function fetchUserCertificates(userId) {
  if (!userId) return [];
  const local = readLocalCerts(userId);

  try {
    const { data, error } = await supabase
      .from('certificates')
      .select('*')
      .eq('user_id', userId)
      .order('issued_at', { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      data.forEach(c => saveLocalCert(userId, c));
      return data;
    }
  } catch {
    // Fallback local
  }
  return local;
}

export async function issueOnlineCertificate({ user, profile, course }) {
  if (!user) throw new Error('Debes iniciar sesión para emitir tu certificado.');
  const recipientName = (profile?.full_name || user.email || 'Estudiante FeliCoach').trim();
  const existing = (await fetchUserCertificates(user.id)).find(
    c => c.course_slug === course.slug || c.course_title === course.title
  );

  if (existing) {
    return {
      ...existing,
      recipient_name: recipientName,
      recipient_profession: profile?.profession || existing.recipient_profession || '',
      recipient_city: profile?.city || existing.recipient_city || ''
    };
  }

  const certRecord = {
    certificate_code: generateCertCode(),
    user_id: user.id,
    course_id: /^[0-9a-f-]{36}$/i.test(course.id) ? course.id : null,
    course_slug: course.slug,
    recipient_name: recipientName,
    recipient_profession: profile?.profession || '',
    recipient_city: profile?.city || '',
    course_title: course.title,
    hours: course.duration_hours || 12,
    issued_at: new Date().toISOString()
  };

  saveLocalCert(user.id, certRecord);

  try {
    const { data, error } = await supabase
      .from('certificates')
      .insert(certRecord)
      .select('*')
      .maybeSingle();
    if (!error && data) {
      saveLocalCert(user.id, data);
      return data;
    }
  } catch {
    // Mantiene registro local verificable si falta ejecutar la migración SQL
  }

  return certRecord;
}

export function renderCertificateCanvas(canvas, cert) {
  if (!canvas || !cert) return;
  const ctx = canvas.getContext('2d');
  const W = 1600;
  const H = 1130;
  canvas.width = W;
  canvas.height = H;

  // Fondo Editorial Alabastro
  ctx.fillStyle = '#F5F3EE';
  ctx.fillRect(0, 0, W, H);

  // Textura arquitectónica sutil
  ctx.strokeStyle = 'rgba(13, 14, 18, 0.035)';
  ctx.lineWidth = 1;
  for (let x = 80; x < W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 80; y < H; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Marco Exterior Obsidiana + Marco Interior Champagne
  ctx.strokeStyle = '#0D0E12';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  ctx.strokeStyle = '#C59B27';
  ctx.lineWidth = 2;
  ctx.strokeRect(66, 66, W - 132, H - 132);

  // Esquinas ornamentales arquitectónicas
  const corners = [
    [66, 66, 1, 1],
    [W - 66, 66, -1, 1],
    [66, H - 66, 1, -1],
    [W - 66, H - 66, -1, -1]
  ];
  ctx.fillStyle = '#E63926';
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.fillRect(cx, cy, dx * 28, dy * 6);
    ctx.fillRect(cx, cy, dx * 6, dy * 28);
  });

  // Emblema Superior FC
  ctx.fillStyle = '#0D0E12';
  ctx.beginPath();
  ctx.arc(W / 2, 165, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#C59B27';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, 165, 37, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#F5F3EE';
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Space Grotesk", sans-serif';
  ctx.fillText('FC', W / 2, 175);

  // Encabezado Institucional
  ctx.fillStyle = '#C59B27';
  ctx.font = '700 18px "Space Grotesk", sans-serif';
  ctx.fillText('FELICOACH ACADEMY  ·  DALLAS–FORT WORTH, TEXAS', W / 2, 255);

  ctx.fillStyle = '#0D0E12';
  ctx.font = '700 54px "Space Grotesk", sans-serif';
  ctx.fillText('CERTIFICADO DE FINALIZACIÓN', W / 2, 325);

  ctx.fillStyle = 'rgba(13, 14, 18, 0.65)';
  ctx.font = '500 22px "Inter", sans-serif';
  ctx.fillText('Se otorga la presente acreditación ejecutiva a:', W / 2, 388);

  // Nombre del Estudiante
  const recipient = cert.recipient_name || 'Estudiante FeliCoach';
  ctx.fillStyle = '#E63926';
  ctx.font = 'italic 700 74px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(recipient, W / 2, 485);

  // Línea bajo el nombre
  ctx.strokeStyle = 'rgba(13, 14, 18, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 340, 512);
  ctx.lineTo(W / 2 + 340, 512);
  ctx.stroke();

  // Profesión y Ciudad del Estudiante
  const subMeta = [cert.recipient_profession, cert.recipient_city].filter(Boolean).join('  ·  ');
  if (subMeta) {
    ctx.fillStyle = 'rgba(13, 14, 18, 0.68)';
    ctx.font = '600 20px "Space Grotesk", sans-serif';
    ctx.fillText(subMeta.toUpperCase(), W / 2, 550);
  }

  // Texto de Acreditación y Nombre del Curso
  ctx.fillStyle = 'rgba(13, 14, 18, 0.72)';
  ctx.font = '400 22px "Inter", sans-serif';
  ctx.fillText('Por haber completado satisfactoriamente el programa de formación:', W / 2, 615);

  ctx.fillStyle = '#0D0E12';
  ctx.font = '700 38px "Space Grotesk", sans-serif';
  wrapCenteredText(ctx, cert.course_title || 'Programa Ejecutivo FeliCoach', W / 2, 675, 1180, 48);

  ctx.fillStyle = '#C59B27';
  ctx.font = '700 20px "Space Grotesk", sans-serif';
  ctx.fillText(`INTENSIDAD CERTIFICADA: ${cert.hours || 12} HORAS ACADÉMICAS`, W / 2, 765);

  // Sello Dorado Central Inferior
  ctx.save();
  ctx.translate(W / 2, 925);
  ctx.fillStyle = '#0D0E12';
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C59B27';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#DFBA52';
  ctx.font = '700 13px "Space Grotesk", sans-serif';
  ctx.fillText('SELLO OFICIAL', 0, -6);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px "Space Grotesk", sans-serif';
  ctx.fillText('FELICOACH', 0, 14);
  ctx.restore();

  // Bloque Izquierdo: Fecha y Código Único
  const dateStr = new Date(cert.issued_at || Date.now()).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0D0E12';
  ctx.font = '700 20px "Space Grotesk", sans-serif';
  ctx.fillText(dateStr, 150, 915);

  ctx.strokeStyle = 'rgba(13, 14, 18, 0.25)';
  ctx.beginPath();
  ctx.moveTo(150, 932);
  ctx.lineTo(520, 932);
  ctx.stroke();

  ctx.fillStyle = 'rgba(13, 14, 18, 0.6)';
  ctx.font = '600 15px "Space Grotesk", sans-serif';
  ctx.fillText('FECHA DE EMISIÓN', 150, 958);
  ctx.fillStyle = '#0D0E12';
  ctx.font = '600 15px monospace';
  ctx.fillText(`ID VERIFICACIÓN: ${cert.certificate_code}`, 150, 986);

  // Bloque Derecho: Firma de Carlos Molano
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0D0E12';
  ctx.font = 'italic 700 44px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Carlos Molano', W - 150, 915);

  ctx.strokeStyle = 'rgba(13, 14, 18, 0.25)';
  ctx.beginPath();
  ctx.moveTo(W - 520, 932);
  ctx.lineTo(W - 150, 932);
  ctx.stroke();

  ctx.fillStyle = '#0D0E12';
  ctx.font = '700 16px "Space Grotesk", sans-serif';
  ctx.fillText('CARLOS MOLANO · DIRECTOR & MENTOR', W - 150, 958);
  ctx.fillStyle = 'rgba(13, 14, 18, 0.6)';
  ctx.font = '500 14px "Inter", sans-serif';
  ctx.fillText('FeliCoach · felicoach.com · Dallas–Fort Worth, TX', W - 150, 984);
}

function wrapCenteredText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let curY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, curY);
      line = words[n] + ' ';
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, curY);
}

export function downloadCertificatePNG(canvas, code = 'certificado') {
  const link = document.createElement('a');
  link.download = `Certificado-FeliCoach-${code}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
}

export function printCertificatePDF(canvas, cert) {
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Certificado ${cert.certificate_code} · FeliCoach</title>
  <style>
    @page { size: landscape; margin: 0; }
    html, body { margin: 0; padding: 0; background: #F5F3EE; display: flex; align-items: center; justify-content: center; height: 100vh; }
    img { max-width: 100vw; max-height: 100vh; object-fit: contain; }
  </style>
</head>
<body>
  <img src="${dataUrl}" alt="Certificado FeliCoach" onload="setTimeout(() => { window.print(); }, 250);" />
</body>
</html>`);
  win.document.close();
}
