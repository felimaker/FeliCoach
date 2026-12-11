// ============================================================================
// FeliCoach Admin · Motor PDF Vectorial Corporativo (Azul & Blanco · 1 Hoja A4)
// Genera cuentas de cobro ejecutivas compactas optimizadas para caber en 1 página
// A4 Portrait con tipografía reducida, tabla limpia, pago en 2 cols y Art. 383.
// ============================================================================
import { jsPDF } from 'jspdf';
import {
  computeDocumentTotals,
  formatBillingCurrency,
  numberToSpanishWords
} from './billingDocsService.js';

const PALETTE = {
  navy: [15, 41, 66],         // #0F2942 Azul marino ejecutivo
  blue: [29, 78, 216],        // #1D4ED8 Azul corporativo
  sky: [2, 132, 199],         // #0284C7 Azul acento
  ice: [239, 246, 255],       // #EFF6FF Azul hielo suave
  iceAlt: [248, 250, 252],    // #F8FAFC Blanco azulado sutil
  ink: [15, 23, 42],          // #0F172A Texto principal
  slate: [51, 65, 85],        // #334155 Texto secundario
  muted: [100, 116, 139],     // #64748B Pie / notas
  border: [203, 213, 225],    // #CBD5E1 Bordes limpios
  blueBorder: [147, 197, 253],// #93C5FD Borde azul suave
  emerald: [5, 150, 105],     // #059669 Estado pagada
  danger: [185, 28, 28],      // #B91C1C Descuentos
  white: [255, 255, 255]
};

const signatureCache = new Map();

async function loadSignaturePngDataUrl(src) {
  if (!src) return null;
  if (signatureCache.has(src)) return signatureCache.get(src);

  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const w = 520;
        const h = 150;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        const ratio = Math.min((w - 20) / (img.width || w), (h - 16) / (img.height || h));
        const dw = (img.width || w) * ratio;
        const dh = (img.height || h) * ratio;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        // Convertir fondo blanco (típico en JPG) a transparente manteniendo nitidez del trazo
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = (r + g + b) / 3;
          if (lum > 236) {
            d[i + 3] = 0;
          } else if (lum > 195) {
            d[i + 3] = Math.round(((236 - lum) / 41) * d[i + 3]);
          }
        }
        ctx.putImageData(imgData, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        signatureCache.set(src, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function setColor(pdf, rgb, mode = 'text') {
  if (mode === 'fill') pdf.setFillColor(rgb[0], rgb[1], rgb[2]);
  else if (mode === 'draw') pdf.setDrawColor(rgb[0], rgb[1], rgb[2]);
  else pdf.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function ensureSpace(pdf, y, neededHeight, marginTop = 14) {
  const pageH = pdf.internal.pageSize.getHeight();
  if (y + neededHeight > pageH - 14) {
    pdf.addPage();
    return marginTop;
  }
  return y;
}

export async function buildCuentaDeCobroPdf(docData) {
  const doc = docData || {};
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 210
  const marginX = 14;
  const contentW = pageW - marginX * 2; // 182
  const currency = doc.currency === 'USD' ? 'USD' : 'COP';
  const lineItems = Array.isArray(doc.line_items) ? doc.line_items : [];
  const metaRows = Array.isArray(doc.metadata_rows) ? doc.metadata_rows : [];
  const { total } = computeDocumentTotals(lineItems);
  const amountWords =
    String(doc.amount_in_words || '').trim() || numberToSpanishWords(total, currency);
  const formattedTotal = formatBillingCurrency(total, currency);

  // 1. Encabezado Empresarial Blanco & Azul (25 mm totales)
  setColor(pdf, PALETTE.white, 'fill');
  pdf.rect(0, 0, pageW, 297, 'F');

  // Franja superior delgada Navy + Sky
  setColor(pdf, PALETTE.navy, 'fill');
  pdf.rect(0, 0, pageW, 3.2, 'F');
  setColor(pdf, PALETTE.sky, 'fill');
  pdf.rect(0, 3.2, pageW, 0.9, 'F');

  let y = 9;

  // Monograma FC Azul Corporativo
  setColor(pdf, PALETTE.navy, 'fill');
  pdf.roundedRect(marginX, y, 9.5, 9.5, 2, 2, 'F');
  setColor(pdf, PALETTE.white, 'text');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('FC', marginX + 4.75, y + 6.2, { align: 'center' });

  // Título Principal y Subtítulo
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14.5);
  setColor(pdf, PALETTE.navy, 'text');
  pdf.text('CUENTA DE COBRO', marginX + 12.5, y + 4.4);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  setColor(pdf, PALETTE.muted, 'text');
  pdf.text(
    `Ciudad y fecha: ${String(doc.city_date || '').trim() || 'Cali, Valle del Cauca'}`,
    marginX + 12.5,
    y + 8.8
  );

  // Badge N.º XXX-YYYY a la derecha
  const badgeText = `N.\u00BA ${String(doc.doc_number || '001-2026').trim()}`;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  const badgeW = Math.max(36, pdf.getTextWidth(badgeText) + 11);
  setColor(pdf, PALETTE.ice, 'fill');
  setColor(pdf, PALETTE.blue, 'draw');
  pdf.setLineWidth(0.35);
  pdf.roundedRect(pageW - marginX - badgeW, y, badgeW, 8.5, 2, 2, 'FD');
  setColor(pdf, PALETTE.navy, 'text');
  pdf.text(badgeText, pageW - marginX - badgeW / 2, y + 5.7, { align: 'center' });

  if (doc.status === 'paid') {
    setColor(pdf, PALETTE.emerald, 'fill');
    pdf.roundedRect(pageW - marginX - 20, y + 9.6, 20, 4.4, 1.2, 1.2, 'F');
    setColor(pdf, PALETTE.white, 'text');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.8);
    pdf.text('PAGADA', pageW - marginX - 10, y + 12.7, { align: 'center' });
  }

  y = 22.5;
  setColor(pdf, PALETTE.border, 'draw');
  pdf.setLineWidth(0.3);
  pdf.line(marginX, y, pageW - marginX, y);
  y += 4;

  // 2. Bloques DEBE A y LA EMPRESA en 2 Columnas Compactas
  const colGap = 4;
  const colW = (contentW - colGap) / 2;

  const issuerLines = [
    String(doc.issuer_name || 'CARLOS FELIPE MOLANO CASTRO').toUpperCase(),
    `${doc.issuer_doc_label || 'C.C.'} ${doc.issuer_doc_number || ''}`.trim() +
      (doc.issuer_phone ? `  |  Tel: ${doc.issuer_phone}` : ''),
    doc.issuer_email ? `Correo: ${doc.issuer_email}` : '',
    doc.issuer_tax_regime ? `Régimen: ${doc.issuer_tax_regime}` : ''
  ].filter(Boolean);

  const clientNitDisplay = String(doc.client_nit || '').trim()
    ? `NIT: ${doc.client_nit}`
    : 'NIT: (Por completar)';

  const clientLines = [
    String(doc.client_name || 'CLIENTE S.A.S.').toUpperCase(),
    clientNitDisplay + (doc.client_city ? `  |  ${doc.client_city}` : ''),
    doc.client_contact ? `Atención: ${doc.client_contact}` : ''
  ].filter(Boolean);

  const wrappedIssuer = issuerLines.flatMap((line, i) =>
    pdf.splitTextToSize(line, colW - 7).map((t) => ({ text: t, bold: i === 0 }))
  );
  const wrappedClient = clientLines.flatMap((line, i) =>
    pdf.splitTextToSize(line, colW - 7).map((t) => ({ text: t, bold: i === 0 }))
  );

  const rowStep = 3.7;
  const boxH = Math.max(wrappedIssuer.length, wrappedClient.length) * rowStep + 9.5;

  const drawPartyBox = (x, title, items) => {
    setColor(pdf, PALETTE.white, 'fill');
    setColor(pdf, PALETTE.border, 'draw');
    pdf.setLineWidth(0.28);
    pdf.roundedRect(x, y, colW, boxH, 2, 2, 'FD');

    // Cabecera suave azul hielo
    setColor(pdf, PALETTE.iceAlt, 'fill');
    pdf.rect(x + 0.2, y + 0.2, colW - 0.4, 5.2, 'F');
    setColor(pdf, PALETTE.blue, 'fill');
    pdf.rect(x, y, 1.3, boxH, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.1);
    setColor(pdf, PALETTE.blue, 'text');
    pdf.text(title, x + 3.5, y + 3.9);

    let py = y + 8.4;
    items.forEach((item) => {
      pdf.setFont('helvetica', item.bold ? 'bold' : 'normal');
      pdf.setFontSize(item.bold ? 8.3 : 7.6);
      setColor(pdf, item.bold ? PALETTE.navy : PALETTE.slate, 'text');
      pdf.text(item.text, x + 3.5, py);
      py += rowStep;
    });
  };

  drawPartyBox(marginX, 'DEBE A (ACREEDOR / PRESTADOR)', wrappedIssuer);
  drawPartyBox(marginX + colW + colGap, 'LA EMPRESA (CONTRATANTE / DEUDOR)', wrappedClient);

  y += boxH + 3.5;

  // 3. Franja LA SUMA DE (Azul hielo + barra Azul Marino)
  const sumFullText = `${amountWords} (${formattedTotal})`;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.8);
  const sumWrapped = pdf.splitTextToSize(sumFullText, contentW - 8);
  const sumBoxH = Math.max(11.5, sumWrapped.length * 4.0 + 7.2);

  setColor(pdf, PALETTE.ice, 'fill');
  setColor(pdf, PALETTE.blueBorder, 'draw');
  pdf.setLineWidth(0.3);
  pdf.roundedRect(marginX, y, contentW, sumBoxH, 2, 2, 'FD');
  setColor(pdf, PALETTE.navy, 'fill');
  pdf.rect(marginX, y, 2, sumBoxH, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  setColor(pdf, PALETTE.blue, 'text');
  pdf.text('LA SUMA DE:', marginX + 4.5, y + 4.3);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.8);
  setColor(pdf, PALETTE.navy, 'text');
  sumWrapped.forEach((line, idx) => {
    pdf.text(line, marginX + 4.5, y + 8.6 + idx * 4.0);
  });

  y += sumBoxH + 4.2;

  // 4. POR CONCEPTO DE + Variables Compactas
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.6);
  setColor(pdf, PALETTE.blue, 'text');
  pdf.text('POR CONCEPTO DE:', marginX, y);
  y += 3.8;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.0);
  setColor(pdf, PALETTE.ink, 'text');
  const conceptLines = pdf.splitTextToSize(String(doc.concept_text || ''), contentW);
  conceptLines.forEach((line) => {
    y = ensureSpace(pdf, y, 4);
    pdf.text(line, marginX, y);
    y += 3.6;
  });

  if (metaRows.length > 0) {
    y += 1.2;
    metaRows.forEach((m) => {
      const label = `${m.label}: `;
      const fullLine = `${label}${m.value}`;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.6);
      const lines = pdf.splitTextToSize(fullLine, contentW - 5);
      y = ensureSpace(pdf, y, lines.length * 3.4 + 1.5);

      setColor(pdf, PALETTE.sky, 'fill');
      pdf.circle(marginX + 1.6, y - 1.0, 0.65, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      setColor(pdf, PALETTE.navy, 'text');
      const labelW = pdf.getTextWidth(label);
      const firstLineRest = lines[0].startsWith(label) ? lines[0].slice(label.length) : lines[0];
      pdf.text(label, marginX + 4.2, y);

      pdf.setFont('helvetica', 'normal');
      setColor(pdf, PALETTE.slate, 'text');
      pdf.text(firstLineRest, marginX + 4.2 + labelW, y);
      y += 3.5;

      for (let i = 1; i < lines.length; i++) {
        pdf.text(lines[i], marginX + 4.2, y);
        y += 3.5;
      }
    });
  }

  y += 3.2;

  // 5. Tabla DETALLE DE LIQUIDACIÓN (Compacta & Empresarial)
  y = ensureSpace(pdf, y, 28);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.6);
  setColor(pdf, PALETTE.blue, 'text');
  pdf.text('DETALLE DE LIQUIDACIÓN:', marginX, y);
  y += 2.4;

  const descColW = contentW - 42;

  setColor(pdf, PALETTE.navy, 'fill');
  pdf.rect(marginX, y, contentW, 6.4, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.6);
  setColor(pdf, PALETTE.white, 'text');
  pdf.text('Descripción', marginX + 3, y + 4.3);
  pdf.text(`Valor (${currency})`, pageW - marginX - 3, y + 4.3, { align: 'right' });
  y += 6.4;

  lineItems.forEach((item, idx) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    const descLines = pdf.splitTextToSize(String(item.description || ''), descColW - 5);
    const rowH = Math.max(6.2, descLines.length * 3.5 + 2.6);
    y = ensureSpace(pdf, y, rowH);

    setColor(pdf, idx % 2 === 0 ? PALETTE.white : PALETTE.iceAlt, 'fill');
    setColor(pdf, PALETTE.border, 'draw');
    pdf.setLineWidth(0.22);
    pdf.rect(marginX, y, contentW, rowH, 'FD');

    const isDiscount = Number(item.amount || 0) < 0;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    setColor(pdf, PALETTE.ink, 'text');
    descLines.forEach((l, li) => {
      pdf.text(l, marginX + 3, y + 4.1 + li * 3.5);
    });

    pdf.setFont('helvetica', 'bold');
    setColor(pdf, isDiscount ? PALETTE.danger : PALETTE.navy, 'text');
    pdf.text(
      formatBillingCurrency(item.amount, currency, { withCurrency: false }),
      pageW - marginX - 3,
      y + 4.1,
      { align: 'right' }
    );
    y += rowH;
  });

  // Fila TOTAL A PAGAR
  setColor(pdf, PALETTE.ice, 'fill');
  setColor(pdf, PALETTE.navy, 'draw');
  pdf.setLineWidth(0.35);
  pdf.rect(marginX, y, contentW, 7.2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.6);
  setColor(pdf, PALETTE.navy, 'text');
  pdf.text('TOTAL A PAGAR', marginX + 3, y + 4.9);
  setColor(pdf, PALETTE.blue, 'text');
  pdf.text(formattedTotal, pageW - marginX - 3, y + 4.9, { align: 'right' });
  y += 10.5;

  // 6. INFORMACIÓN PARA PAGO / TRANSFERENCIA (En 2 columnas compactas)
  const bank = doc.bank_info || {};
  const bankBoxH = 18.5;
  y = ensureSpace(pdf, y, bankBoxH + 4);

  setColor(pdf, PALETTE.iceAlt, 'fill');
  setColor(pdf, PALETTE.border, 'draw');
  pdf.setLineWidth(0.26);
  pdf.roundedRect(marginX, y, contentW, bankBoxH, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.2);
  setColor(pdf, PALETTE.blue, 'text');
  pdf.text('INFORMACIÓN PARA PAGO / TRANSFERENCIA:', marginX + 3.5, y + 4.4);

  const leftBank = [
    ['Titular:', bank.holder_name || doc.issuer_name || '—'],
    [`${doc.issuer_doc_label || 'C.C.'}:`, bank.holder_doc || doc.issuer_doc_number || '—'],
    ['Tipo de cuenta:', bank.account_type || 'Ahorros']
  ];
  const rightBank = [
    ['Entidad Bancaria:', bank.bank_name || '(Completar banco)'],
    ['Número de cuenta:', bank.account_number || '(Completar número de cuenta)']
  ];

  let byL = y + 8.6;
  leftBank.forEach(([lbl, val]) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    setColor(pdf, PALETTE.navy, 'text');
    pdf.text(lbl, marginX + 3.5, byL);
    pdf.setFont('helvetica', 'normal');
    setColor(pdf, PALETTE.slate, 'text');
    pdf.text(String(val), marginX + 27, byL);
    byL += 3.9;
  });

  const bankMidX = marginX + contentW * 0.52;
  let byR = y + 8.6;
  rightBank.forEach(([lbl, val]) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    setColor(pdf, PALETTE.navy, 'text');
    pdf.text(lbl, bankMidX, byR);
    pdf.setFont('helvetica', 'normal');
    setColor(pdf, PALETTE.slate, 'text');
    pdf.text(String(val), bankMidX + 30, byR);
    byR += 4.4;
  });

  y += bankBoxH + 4;

  // 7. DECLARACIÓN JURAMENTADA (ART. 383 E.T.) COMPACTA
  if (doc.include_sworn_declaration !== false && String(doc.sworn_declaration_text || '').trim()) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.9);
    const swornLines = pdf.splitTextToSize(String(doc.sworn_declaration_text).trim(), contentW - 7);
    const swornBoxH = swornLines.length * 3.15 + 7.5;
    y = ensureSpace(pdf, y, swornBoxH + 4);

    setColor(pdf, PALETTE.white, 'fill');
    setColor(pdf, PALETTE.blueBorder, 'draw');
    pdf.setLineWidth(0.28);
    pdf.roundedRect(marginX, y, contentW, swornBoxH, 1.8, 1.8, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.0);
    setColor(pdf, PALETTE.navy, 'text');
    pdf.text('DECLARACIÓN JURAMENTADA (ARTÍCULO 383 DEL ESTATUTO TRIBUTARIO):', marginX + 3.5, y + 4.3);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.9);
    setColor(pdf, PALETTE.slate, 'text');
    swornLines.forEach((l, idx) => {
      pdf.text(l, marginX + 3.5, y + 8.0 + idx * 3.15);
    });

    y += swornBoxH + 4.5;
  }

  // 8. Bloque de Firma Compacto + Nota Contable
  y = ensureSpace(pdf, y, 30);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.0);
  setColor(pdf, PALETTE.ink, 'text');
  pdf.text('Atentamente,', marginX, y);
  y += 2.5;

  if (doc.include_digital_signature !== false && doc.signature_url) {
    const sigPng = await loadSignaturePngDataUrl(doc.signature_url);
    if (sigPng) {
      pdf.addImage(sigPng, 'PNG', marginX, y, 42, 12.5, undefined, 'FAST');
    }
  }
  y += 13.5;

  setColor(pdf, PALETTE.navy, 'draw');
  pdf.setLineWidth(0.4);
  pdf.line(marginX, y, marginX + 68, y);
  y += 3.8;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.4);
  setColor(pdf, PALETTE.navy, 'text');
  pdf.text(String(doc.issuer_name || 'CARLOS FELIPE MOLANO CASTRO').toUpperCase(), marginX, y);
  y += 3.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  setColor(pdf, PALETTE.slate, 'text');
  const sigSub = `${doc.issuer_doc_label || 'C.C.'} ${doc.issuer_doc_number || ''}`.trim() +
    (doc.issuer_phone ? `  |  Tel: ${doc.issuer_phone}` : '');
  pdf.text(sigSub, marginX, y);

  if (String(doc.footer_note || '').trim()) {
    y += 5;
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(6.9);
    const noteLines = pdf.splitTextToSize(String(doc.footer_note).trim(), contentW);
    y = ensureSpace(pdf, y, noteLines.length * 3.1 + 3);
    setColor(pdf, PALETTE.muted, 'text');
    noteLines.forEach((l) => {
      pdf.text(l, marginX, y);
      y += 3.1;
    });
  }

  // Pie de página discreto
  const totalPages = pdf.getNumberOfPages();
  const pageH = pdf.internal.pageSize.getHeight();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    setColor(pdf, PALETTE.border, 'draw');
    pdf.setLineWidth(0.22);
    pdf.line(marginX, pageH - 10, pageW - marginX, pageH - 10);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    setColor(pdf, PALETTE.muted, 'text');
    pdf.text(
      `Cuenta de Cobro N.\u00BA ${doc.doc_number || ''} · FeliCoach Executive`,
      marginX,
      pageH - 6.3
    );
    pdf.text(`Página ${p} de ${totalPages}`, pageW - marginX, pageH - 6.3, { align: 'right' });
  }

  return pdf;
}

export async function generateCuentaDeCobroPdfBlobUrl(docData) {
  const pdf = await buildCuentaDeCobroPdf(docData);
  const blob = pdf.output('blob');
  return URL.createObjectURL(blob);
}

export async function openCuentaDeCobroPdfInNewTab(docData) {
  // Abrir la pestaña síncronamente antes de awaits evita el bloqueo de popups del navegador
  const popup = window.open('', '_blank');
  if (popup) {
    try {
      popup.opener = null;
      popup.document.title = `Cuenta de Cobro ${docData?.doc_number || ''} · Generando PDF...`;
      popup.document.body.innerHTML =
        '<div style="font-family:system-ui,sans-serif;padding:32px;color:#0F2942;">Generando PDF corporativo de Cuenta de Cobro...</div>';
    } catch {
      // ignore cross-origin restrictions if any
    }
  }

  try {
    const blobUrl = await generateCuentaDeCobroPdfBlobUrl(docData);
    if (popup && !popup.closed) {
      popup.location.href = blobUrl;
      return { opened: true, blobUrl };
    }
    return { opened: false, blobUrl };
  } catch (err) {
    if (popup && !popup.closed) popup.close();
    throw err;
  }
}

export async function downloadCuentaDeCobroPdf(docData) {
  const pdf = await buildCuentaDeCobroPdf(docData);
  const safeNum = String(docData?.doc_number || '001-2026').replace(/[^a-zA-Z0-9_-]+/g, '-');
  pdf.save(`Cuenta-de-Cobro-${safeNum}.pdf`);
}
