// ============================================================================
// FeliCoach Admin · Módulo Documentos & Generador de Cuentas de Cobro
// Permite crear, editar, duplicar, almacenar (Supabase + localStorage) y
// desplegar PDFs vectoriales en nueva pestaña con variables dinámicas.
// ============================================================================
import {
  BILLING_DOC_STATUS_META,
  DEFAULT_SWORN_ART_383,
  computeDocumentTotals,
  deleteBillingDocument,
  formatBillingCurrency,
  formatSpanishLongDate,
  getNextDocNumber,
  numberToSpanishWords,
  saveBillingDocument,
  updateBillingDocumentStatus
} from '/js/shared/billingDocsService.js';
import {
  downloadCuentaDeCobroPdf,
  openCuentaDeCobroPdfInNewTab
} from '/js/shared/billingPdfEngine.js';
import { createSignaturePad } from '/js/shared/certificateEngine.js';
import { uploadAcademyAsset } from '/js/shared/lmsService.js';
import { esc, openModal, closeModal, showToast } from '/js/shared/dialogUtils.js';

let activeStatusFilter = 'all';
let workingDraft = null;
let autoWordsSync = true;
let activeSigMode = 'photo'; // 'photo' | 'draw' | 'type'
let docSigPad = null;

const SIGNATURE_FONTS = [
  { key: 'Great Vibes', label: 'Caligrafía Clásica (Great Vibes)', sample: 'Carlos Molano' },
  { key: 'Dancing Script', label: 'Firma Ejecutiva (Dancing Script)', sample: 'Carlos Molano' },
  { key: 'Sacramento', label: 'Trazo Fino (Sacramento)', sample: 'Carlos Molano' },
  { key: 'Caveat', label: 'Manuscrita Natural (Caveat)', sample: 'Carlos Molano' }
];

async function renderTypedSignatureToPng({ text, fontFamily = 'Great Vibes', color = '#0F172A', withFlourish = true }) {
  const cleanText = String(text || 'Carlos Molano').trim() || 'Carlos Molano';
  if (document.fonts?.load) {
    await document.fonts.load(`72px "${fontFamily}"`).catch(() => {});
    await document.fonts.ready.catch(() => {});
  }

  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 190;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let fontSize = 86;
  const setFont = (sz) => {
    ctx.font = `italic 600 ${sz}px "${fontFamily}", cursive, serif`;
  };
  setFont(fontSize);
  while (ctx.measureText(cleanText).width > canvas.width - 70 && fontSize > 34) {
    fontSize -= 4;
    setFont(fontSize);
  }

  ctx.save();
  ctx.translate(canvas.width / 2, 102);
  ctx.rotate(-0.045);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanText, 0, 0);

  if (withFlourish) {
    const w = Math.min(canvas.width - 90, ctx.measureText(cleanText).width + 36);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 42);
    ctx.quadraticCurveTo(0, 26, w / 2, 34);
    ctx.stroke();
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}

function buildEmptyCuentaDeCobro(existingDocs = [], signers = []) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultSig = signers?.[0]?.signature_url || '/images/signatures/firma-carlos-molano.jpg';
  return {
    id: null,
    doc_type: 'cuenta_cobro',
    doc_number: getNextDocNumber(existingDocs),
    status: 'draft',
    city_date: `Cali, Valle del Cauca, ${formatSpanishLongDate(todayIso)}`,
    issue_date: todayIso,
    currency: 'COP',
    issuer_name: 'CARLOS FELIPE MOLANO CASTRO',
    issuer_doc_label: 'C.C.',
    issuer_doc_number: '1.061.718.393',
    issuer_phone: '310 271 6663',
    issuer_email: 'felicoach@gmail.com',
    issuer_tax_regime: 'No responsable de IVA (Persona Natural)',
    client_name: '',
    client_nit: '',
    client_city: 'Cali, Valle del Cauca',
    client_contact: '',
    concept_text: '',
    metadata_rows: [
      { label: 'Fechas de ejecución', value: '' },
      { label: 'Intensidad horaria', value: '' }
    ],
    line_items: [
      { description: 'Honorarios servicios profesionales de consultoría y entrenamiento', amount: 0 }
    ],
    total_amount: 0,
    amount_in_words: 'CERO PESOS M/CTE',
    bank_info: {
      holder_name: 'Carlos Felipe Molano Castro',
      holder_doc: '1.061.718.393',
      bank_name: '',
      account_type: 'Ahorros',
      account_number: ''
    },
    include_sworn_declaration: true,
    sworn_declaration_text: DEFAULT_SWORN_ART_383,
    footer_note:
      'Nota: Adjuntar RUT actualizado y planilla de pago de seguridad social (PILA) correspondiente al periodo para radicación en contabilidad.',
    include_digital_signature: true,
    signature_url: defaultSig
  };
}

function ensureDialogMounted() {
  let dialog = document.getElementById('billingDocDialog');
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.id = 'billingDocDialog';
  dialog.setAttribute('closedby', 'any');
  dialog.className =
    'rounded-3xl border border-obsidian/15 bg-white text-obsidian p-0 max-w-6xl w-[calc(100%-1rem)] shadow-2xl max-h-[92vh] overflow-hidden';
  document.body.appendChild(dialog);
  return dialog;
}

function renderLivePreviewHtml(draft) {
  const { subtotal, discounts, total } = computeDocumentTotals(draft.line_items);
  const currency = draft.currency === 'USD' ? 'USD' : 'COP';
  const words = String(draft.amount_in_words || '').trim() || numberToSpanishWords(total, currency);
  const totalStr = formatBillingCurrency(total, currency);
  const bank = draft.bank_info || {};

  return `
    <div class="rounded-2xl border border-slate-300 bg-white shadow-sm overflow-hidden text-xs">
      <div class="h-1.5 bg-[#0F2942] border-b border-[#0284C7]"></div>
      <div class="bg-white px-4 py-3 flex items-start justify-between gap-3 border-b border-slate-200">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-widest text-[#1D4ED8] block">FeliCoach Executive</span>
          <strong class="font-display text-base tracking-tight text-[#0F2942]">CUENTA DE COBRO</strong>
          <span class="block text-[10px] text-slate-500 mt-0.5">${esc(draft.city_date || 'Sin ciudad/fecha')}</span>
        </div>
        <span class="px-3 py-1 rounded-lg bg-[#EFF6FF] border border-[#1D4ED8]/40 font-mono font-bold text-[#0F2942] text-xs shrink-0">
          N.º ${esc(draft.doc_number || '001-2026')}
        </span>
      </div>

      <div class="p-4 space-y-2.5 text-[11px] leading-snug text-slate-800">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 border-l-4 border-l-[#1D4ED8]">
            <span class="text-[9.5px] font-bold uppercase text-[#1D4ED8] block mb-0.5">Debe a</span>
            <strong class="block text-[#0F2942] text-[11px]">${esc(draft.issuer_name)}</strong>
            <span class="block text-slate-600 text-[10.5px]">${esc(draft.issuer_doc_label)} ${esc(draft.issuer_doc_number)} ${draft.issuer_phone ? `· Tel: ${esc(draft.issuer_phone)}` : ''}</span>
            <span class="block text-slate-500 text-[10px]">${esc(draft.issuer_tax_regime)}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 border-l-4 border-l-[#1D4ED8]">
            <span class="text-[9.5px] font-bold uppercase text-[#1D4ED8] block mb-0.5">La Empresa</span>
            <strong class="block text-[#0F2942] text-[11px]">${esc(draft.client_name || '(Completar empresa)')}</strong>
            <span class="block text-[10.5px] ${draft.client_nit ? 'text-slate-600' : 'text-amber-700 font-semibold'}">
              NIT: ${esc(draft.client_nit || '(Por completar)')} ${draft.client_city ? `· ${esc(draft.client_city)}` : ''}
            </span>
          </div>
        </div>

        <div class="px-3 py-2 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] border-l-4 border-l-[#0F2942]">
          <span class="text-[9.5px] font-bold uppercase tracking-wider text-[#1D4ED8] block">La Suma De</span>
          <strong class="text-[11px] sm:text-xs text-[#0F2942] block mt-0.5">${esc(words)} (${esc(totalStr)})</strong>
        </div>

        <div>
          <span class="text-[9.5px] font-bold uppercase text-[#1D4ED8] block mb-0.5">Por Concepto De</span>
          <p class="text-[10.5px] text-slate-800 whitespace-pre-line">${esc(draft.concept_text || 'Sin descripción aún...')}</p>
          ${
            (draft.metadata_rows || []).length > 0
              ? `<ul class="mt-1 space-y-0.5 text-[10px] text-slate-700">
                  ${draft.metadata_rows
                    .filter((m) => m.label || m.value)
                    .map(
                      (m) => `<li><strong class="text-[#0F2942]">• ${esc(m.label)}:</strong> ${esc(m.value)}</li>`
                    )
                    .join('')}
                </ul>`
              : ''
          }
        </div>

        <div class="rounded-xl border border-slate-200 overflow-hidden">
          <div class="bg-[#0F2942] text-white px-3 py-1.5 flex justify-between font-bold text-[10px] uppercase">
            <span>Descripción</span>
            <span>Valor (${esc(currency)})</span>
          </div>
          <div class="divide-y divide-slate-200">
            ${(draft.line_items || [])
              .map(
                (l) => `
              <div class="px-3 py-1.5 flex justify-between gap-2 text-[10.5px]">
                <span class="text-slate-800">${esc(l.description || 'Ítem')}</span>
                <strong class="${Number(l.amount) < 0 ? 'text-red-700' : 'text-[#0F2942]'} shrink-0">
                  ${esc(formatBillingCurrency(l.amount, currency, { withCurrency: false }))}
                </strong>
              </div>`
              )
              .join('')}
            <div class="px-3 py-1.5 bg-[#EFF6FF] flex justify-between font-bold text-[11px] text-[#0F2942]">
              <span>TOTAL A PAGAR</span>
              <span class="text-[#1D4ED8]">${esc(totalStr)}</span>
            </div>
          </div>
        </div>

        ${
          discounts > 0
            ? `<div class="text-[9.5px] text-slate-500 flex justify-between">
                <span>Subtotal bruto: ${esc(formatBillingCurrency(subtotal, currency))}</span>
                <span>Descuentos: -${esc(formatBillingCurrency(discounts, currency))}</span>
              </div>`
            : ''
        }

        <div class="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[10px]">
          <span class="text-[9.5px] font-bold uppercase text-[#1D4ED8] block mb-1">Información para Pago / Transferencia</span>
          <div class="grid grid-cols-2 gap-x-3 gap-y-0.5">
            <div><strong class="text-[#0F2942]">Titular:</strong> ${esc(bank.holder_name || draft.issuer_name)}</div>
            <div><strong class="text-[#0F2942]">Banco:</strong> <span class="${bank.bank_name ? '' : 'text-amber-700 font-semibold'}">${esc(bank.bank_name || '(Completar)')}</span></div>
            <div><strong class="text-[#0F2942]">Doc:</strong> ${esc(bank.holder_doc || draft.issuer_doc_number)}</div>
            <div><strong class="text-[#0F2942]">Cuenta (${esc(bank.account_type || 'Ahorros')}):</strong> <span class="${bank.account_number ? 'font-mono' : 'text-amber-700 font-semibold'}">${esc(bank.account_number || '(Completar)')}</span></div>
          </div>
        </div>

        ${
          draft.include_sworn_declaration
            ? `<div class="p-2.5 rounded-xl bg-white border border-[#93C5FD] text-[9.5px] text-slate-600 leading-tight">
                <strong class="block text-[#0F2942] mb-0.5">DECLARACIÓN JURAMENTADA (ART. 383 E.T.):</strong>
                ${esc(draft.sworn_declaration_text)}
              </div>`
            : ''
        }

        <div class="pt-2 space-y-1">
          <span class="block text-[10px] text-slate-600">Atentamente,</span>
          ${
            draft.include_digital_signature !== false && draft.signature_url
              ? `<img src="${esc(draft.signature_url)}" alt="Firma digital" class="h-12 max-w-[180px] object-contain mix-blend-multiply" />`
              : `<div class="h-8"></div>`
          }
          <div class="w-44 border-t border-[#0F2942] pt-1">
            <strong class="block text-[10.5px] text-[#0F2942]">${esc(draft.issuer_name || 'CARLOS FELIPE MOLANO CASTRO')}</strong>
            <span class="block text-[9.5px] text-slate-600">${esc(draft.issuer_doc_label || 'C.C.')} ${esc(draft.issuer_doc_number || '')}${draft.issuer_phone ? ` · Tel: ${esc(draft.issuer_phone)}` : ''}</span>
          </div>
          ${
            draft.footer_note
              ? `<p class="text-[9px] italic text-slate-500 pt-1">${esc(draft.footer_note)}</p>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

function syncDraftFromForm(dialog) {
  if (!workingDraft) return;
  const g = (name) => dialog.querySelector(`[data-doc-field="${name}"]`)?.value ?? '';
  const chk = (name) => Boolean(dialog.querySelector(`[data-doc-field="${name}"]`)?.checked);

  workingDraft.doc_number = g('doc_number');
  workingDraft.status = g('status') || 'draft';
  workingDraft.issue_date = g('issue_date');
  workingDraft.city_date = g('city_date');
  workingDraft.currency = g('currency') || 'COP';

  workingDraft.issuer_name = g('issuer_name');
  workingDraft.issuer_doc_label = g('issuer_doc_label');
  workingDraft.issuer_doc_number = g('issuer_doc_number');
  workingDraft.issuer_phone = g('issuer_phone');
  workingDraft.issuer_email = g('issuer_email');
  workingDraft.issuer_tax_regime = g('issuer_tax_regime');

  workingDraft.client_name = g('client_name');
  workingDraft.client_nit = g('client_nit');
  workingDraft.client_city = g('client_city');
  workingDraft.client_contact = g('client_contact');

  workingDraft.concept_text = g('concept_text');

  workingDraft.metadata_rows = Array.from(dialog.querySelectorAll('[data-meta-row]')).map((row) => ({
    label: row.querySelector('[data-meta-label]')?.value ?? '',
    value: row.querySelector('[data-meta-value]')?.value ?? ''
  }));

  workingDraft.line_items = Array.from(dialog.querySelectorAll('[data-line-row]')).map((row) => ({
    description: row.querySelector('[data-line-desc]')?.value ?? '',
    amount: Number(row.querySelector('[data-line-amount]')?.value || 0)
  }));

  const { total } = computeDocumentTotals(workingDraft.line_items);
  workingDraft.total_amount = total;

  const wordsEl = dialog.querySelector('[data-doc-field="amount_in_words"]');
  if (autoWordsSync) {
    const computedWords = numberToSpanishWords(total, workingDraft.currency);
    workingDraft.amount_in_words = computedWords;
    if (wordsEl) wordsEl.value = computedWords;
  } else {
    workingDraft.amount_in_words = g('amount_in_words');
  }

  workingDraft.bank_info = {
    holder_name: g('bank_holder_name'),
    holder_doc: g('bank_holder_doc'),
    bank_name: g('bank_name'),
    account_type: g('bank_account_type'),
    account_number: g('bank_account_number')
  };

  workingDraft.include_sworn_declaration = chk('include_sworn_declaration');
  workingDraft.sworn_declaration_text = g('sworn_declaration_text');
  workingDraft.footer_note = g('footer_note');
  workingDraft.include_digital_signature = chk('include_digital_signature');
  workingDraft.signature_url = g('signature_url');

  const previewHost = dialog.querySelector('#billingPreviewPane');
  if (previewHost) previewHost.innerHTML = renderLivePreviewHtml(workingDraft);

  const totalBadge = dialog.querySelector('#billingLiveTotalLabel');
  if (totalBadge) {
    totalBadge.textContent = formatBillingCurrency(total, workingDraft.currency);
  }
}

function openBillingDocEditor(docData, ctx) {
  const dialog = ensureDialogMounted();
  workingDraft = structuredClone(docData);
  const { total } = computeDocumentTotals(workingDraft.line_items);
  const expectedWords = numberToSpanishWords(total, workingDraft.currency);
  autoWordsSync = !workingDraft.amount_in_words || workingDraft.amount_in_words === expectedWords;

  const signers = ctx.signers || [];

  const renderModalBody = () => {
    const d = workingDraft;
    const bank = d.bank_info || {};
    const { total: calcTotal } = computeDocumentTotals(d.line_items);

    dialog.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-obsidian/10 bg-alabaster/60">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-widest text-vermilion">Motor Generador · Documentos Oficiales</span>
          <h2 class="font-display font-bold text-lg sm:text-xl text-obsidian">
            ${d.id ? `Editar Cuenta de Cobro N.º ${esc(d.doc_number)}` : `Nueva Cuenta de Cobro (${esc(d.doc_number)})`}
          </h2>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" id="btnDocPreviewNewTab" class="px-3.5 py-2 rounded-full bg-obsidian hover:bg-vermilion text-white font-display font-bold text-xs transition-colors cursor-pointer">
            Desplegar PDF (Nueva Pestaña) ↗
          </button>
          <button type="button" id="btnDocCloseDialog" aria-label="Cerrar" class="w-8 h-8 rounded-full bg-white border border-obsidian/15 font-bold text-sm cursor-pointer">✕</button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 max-h-[calc(92vh-140px)] overflow-y-auto">
        <!-- Columna Formulario con Variables -->
        <form id="billingDocForm" class="lg:col-span-7 p-5 sm:p-6 space-y-5 text-xs border-b lg:border-b-0 lg:border-r border-obsidian/10">
          <!-- Bloque 1: Identificación -->
          <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-3">
            <strong class="block text-[11px] uppercase tracking-wider text-vermilion">1. Identificación del Documento</strong>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label class="block font-semibold mb-1">N.º Cuenta *</label>
                <input type="text" data-doc-field="doc_number" required value="${esc(d.doc_number)}" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white font-mono font-bold" />
              </div>
              <div>
                <label class="block font-semibold mb-1">Fecha Emisión</label>
                <input type="date" data-doc-field="issue_date" value="${esc(d.issue_date || '')}" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div>
                <label class="block font-semibold mb-1">Moneda</label>
                <select data-doc-field="currency" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-white font-bold">
                  <option value="COP" ${d.currency === 'COP' ? 'selected' : ''}>COP ($)</option>
                  <option value="USD" ${d.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                </select>
              </div>
              <div>
                <label class="block font-semibold mb-1">Estado</label>
                <select data-doc-field="status" class="w-full px-2.5 py-2 rounded-xl border border-obsidian/15 bg-white font-bold">
                  ${Object.entries(BILLING_DOC_STATUS_META)
                    .map(([k, meta]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${esc(meta.label)}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="font-semibold">Ciudad y fecha (texto impreso) *</label>
                <button type="button" id="btnSyncCityDate" class="text-[11px] font-bold text-vermilion hover:underline cursor-pointer">Actualizar con fecha de emisión</button>
              </div>
              <input type="text" data-doc-field="city_date" required value="${esc(d.city_date)}" placeholder="Cali, Valle del Cauca, 11 de diciembre de 2026" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white" />
            </div>
          </div>

          <!-- Bloque 2: DEBE A y LA EMPRESA -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-2.5">
              <strong class="block text-[11px] uppercase tracking-wider text-vermilion">2A. Debe A (Acreedor)</strong>
              <div>
                <label class="block font-semibold mb-0.5">Nombre completo *</label>
                <input type="text" data-doc-field="issuer_name" required value="${esc(d.issuer_name)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="block font-semibold mb-0.5">Tipo Doc</label>
                  <input type="text" data-doc-field="issuer_doc_label" value="${esc(d.issuer_doc_label || 'C.C.')}" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
                </div>
                <div class="col-span-2">
                  <label class="block font-semibold mb-0.5">Número Doc *</label>
                  <input type="text" data-doc-field="issuer_doc_number" required value="${esc(d.issuer_doc_number)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block font-semibold mb-0.5">Teléfono</label>
                  <input type="text" data-doc-field="issuer_phone" value="${esc(d.issuer_phone)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
                </div>
                <div>
                  <label class="block font-semibold mb-0.5">Correo (opc.)</label>
                  <input type="email" data-doc-field="issuer_email" value="${esc(d.issuer_email || '')}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
                </div>
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Régimen Tributario</label>
                <input type="text" data-doc-field="issuer_tax_regime" value="${esc(d.issuer_tax_regime)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
            </div>

            <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-2.5">
              <strong class="block text-[11px] uppercase tracking-wider text-vermilion">2B. La Empresa (Cliente)</strong>
              <div>
                <label class="block font-semibold mb-0.5">Razón Social / Cliente *</label>
                <input type="text" data-doc-field="client_name" required value="${esc(d.client_name)}" placeholder="Ej. STARMEDICA S.A.S." class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">NIT / Identificación Tributaria</label>
                <input type="text" data-doc-field="client_nit" value="${esc(d.client_nit || '')}" placeholder="Ej. 900.XXX.XXX-X" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Ciudad Cliente (opcional)</label>
                <input type="text" data-doc-field="client_city" value="${esc(d.client_city || '')}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Área / Contacto (opcional)</label>
                <input type="text" data-doc-field="client_contact" value="${esc(d.client_contact || '')}" placeholder="Ej. Contabilidad / Dirección" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
            </div>
          </div>

          <!-- Bloque 3: Concepto y Variables Dinámicas -->
          <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-3">
            <div class="flex items-center justify-between">
              <strong class="text-[11px] uppercase tracking-wider text-vermilion">3. Concepto y Variables de Servicio</strong>
              <button type="button" id="btnAddMetaRow" class="px-3 py-1 rounded-full bg-white border border-obsidian/20 hover:border-obsidian font-bold text-[11px] cursor-pointer">+ Agregar Variable</button>
            </div>
            <div>
              <label class="block font-semibold mb-1">Por Concepto De *</label>
              <textarea data-doc-field="concept_text" rows="3" required placeholder="Describe los servicios prestados..." class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white">${esc(d.concept_text)}</textarea>
            </div>
            <div id="billingMetaRowsWrap" class="space-y-2">
              ${(d.metadata_rows || [])
                .map(
                  (m, idx) => `
                <div data-meta-row="${idx}" class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input type="text" data-meta-label value="${esc(m.label)}" placeholder="Variable (ej. Fechas de ejecución)" class="sm:col-span-4 px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-white font-semibold" />
                  <input type="text" data-meta-value value="${esc(m.value)}" placeholder="Detalle de la variable..." class="sm:col-span-7 px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
                  <button type="button" data-del-meta="${idx}" class="sm:col-span-1 text-red-700 font-bold hover:underline cursor-pointer">✕</button>
                </div>`
                )
                .join('')}
            </div>
          </div>

          <!-- Bloque 4: Detalle de Liquidación -->
          <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-[11px] uppercase tracking-wider text-vermilion">4. Detalle de Liquidación</strong>
              <div class="flex gap-1.5">
                <button type="button" id="btnAddLineItem" class="px-3 py-1 rounded-full bg-white border border-obsidian/20 hover:border-obsidian font-bold text-[11px] cursor-pointer">+ Ítem</button>
                <button type="button" id="btnAddDiscountItem" class="px-3 py-1 rounded-full bg-vermilion/10 border border-vermilion/30 text-vermilion font-bold text-[11px] cursor-pointer">+ Descuento (-)</button>
              </div>
            </div>

            <div id="billingLineItemsWrap" class="space-y-2">
              ${(d.line_items || [])
                .map(
                  (l, idx) => `
                <div data-line-row="${idx}" class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input type="text" data-line-desc value="${esc(l.description)}" placeholder="Descripción del concepto o descuento" class="sm:col-span-8 px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
                  <input type="number" step="any" data-line-amount value="${Number(l.amount || 0)}" placeholder="Valor (+ o -)" class="sm:col-span-3 px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-white font-mono text-right" />
                  <button type="button" data-del-line="${idx}" class="sm:col-span-1 text-red-700 font-bold hover:underline cursor-pointer">✕</button>
                </div>`
                )
                .join('')}
            </div>

            <div class="flex items-center justify-between pt-2 border-t border-obsidian/10">
              <span class="font-bold text-obsidian/70">TOTAL CALCULADO:</span>
              <strong id="billingLiveTotalLabel" class="font-display text-base text-vermilion">${esc(formatBillingCurrency(calcTotal, d.currency))}</strong>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="font-semibold">La Suma De (en letras)</label>
                <button type="button" id="btnRecalcWords" class="text-[11px] font-bold text-vermilion hover:underline cursor-pointer">Recalcular automático</button>
              </div>
              <input type="text" data-doc-field="amount_in_words" value="${esc(d.amount_in_words)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white font-semibold uppercase" />
            </div>
          </div>

          <!-- Bloque 5: Datos Bancarios -->
          <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-2.5">
            <strong class="block text-[11px] uppercase tracking-wider text-vermilion">5. Información para Pago / Transferencia</strong>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block font-semibold mb-0.5">Titular de la cuenta</label>
                <input type="text" data-doc-field="bank_holder_name" value="${esc(bank.holder_name || d.issuer_name)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Documento Titular</label>
                <input type="text" data-doc-field="bank_holder_doc" value="${esc(bank.holder_doc || d.issuer_doc_number)}" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div>
                <label class="block font-semibold mb-0.5">Entidad Bancaria</label>
                <input type="text" data-doc-field="bank_name" value="${esc(bank.bank_name || '')}" placeholder="Ej. Bancolombia / Davivienda / Nequi" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-white" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block font-semibold mb-0.5">Tipo de cuenta</label>
                  <select data-doc-field="bank_account_type" class="w-full px-2 py-1.5 rounded-xl border border-obsidian/15 bg-white">
                    ${['Ahorros', 'Corriente', 'Bre-B / Llave', 'Zelle / USA']
                      .map((t) => `<option value="${t}" ${(bank.account_type || 'Ahorros') === t ? 'selected' : ''}>${t}</option>`)
                      .join('')}
                  </select>
                </div>
                <div>
                  <label class="block font-semibold mb-0.5">Número de cuenta</label>
                  <input type="text" data-doc-field="bank_account_number" value="${esc(bank.account_number || '')}" placeholder="N.º de cuenta" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-white font-mono" />
                </div>
              </div>
            </div>
          </div>

          <!-- Bloque 6: Declaración Juramentada Art. 383, Estudio de Firma y Nota -->
          <div class="p-4 rounded-2xl bg-alabaster/60 border border-obsidian/10 space-y-3">
            <strong class="block text-[11px] uppercase tracking-wider text-vermilion">6. Declaración Tributaria (Art. 383), Firma &amp; Nota</strong>
            <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" data-doc-field="include_sworn_declaration" ${d.include_sworn_declaration !== false ? 'checked' : ''} class="accent-obsidian w-4 h-4" />
              <span>Incluir Declaración Juramentada (Artículo 383 del Estatuto Tributario)</span>
            </label>
            <textarea data-doc-field="sworn_declaration_text" rows="3" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white text-[11px]">${esc(d.sworn_declaration_text || DEFAULT_SWORN_ART_383)}</textarea>

            <div class="p-3.5 rounded-2xl bg-white border border-obsidian/15 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" data-doc-field="include_digital_signature" ${d.include_digital_signature !== false ? 'checked' : ''} class="accent-obsidian w-4 h-4" />
                  <span>Estampar Firma en el PDF</span>
                </label>
                <div class="flex flex-wrap gap-1 p-1 rounded-xl bg-alabaster border border-obsidian/10">
                  <button type="button" data-sig-mode="photo" class="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${activeSigMode === 'photo' ? 'bg-obsidian text-white' : 'text-obsidian/70'}">Foto / URL</button>
                  <button type="button" data-sig-mode="draw" class="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${activeSigMode === 'draw' ? 'bg-obsidian text-white' : 'text-obsidian/70'}">Dibujar Firma</button>
                  <button type="button" data-sig-mode="type" class="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${activeSigMode === 'type' ? 'bg-obsidian text-white' : 'text-obsidian/70'}">Letra Tipo Firma</button>
                </div>
              </div>

              <!-- Modo A: Foto o URL de Firma -->
              <div data-sig-panel="photo" class="${activeSigMode === 'photo' ? '' : 'hidden'} space-y-2">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label class="block text-[11px] font-semibold text-obsidian/70 mb-1">Firmas guardadas / rápidas</label>
                    <select id="sigPresetSelect" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-alabaster/40">
                      <option value="/images/signatures/firma-carlos-molano.jpg" ${d.signature_url === '/images/signatures/firma-carlos-molano.jpg' ? 'selected' : ''}>Firma Oficial Carlos Molano (JPG)</option>
                      <option value="/images/signatures/carlos-molano-sign.svg" ${d.signature_url === '/images/signatures/carlos-molano-sign.svg' ? 'selected' : ''}>Firma Vectorial Carlos Molano (SVG)</option>
                      ${signers
                        .filter(
                          (s) =>
                            s.signature_url &&
                            s.signature_url !== '/images/signatures/firma-carlos-molano.jpg' &&
                            s.signature_url !== '/images/signatures/carlos-molano-sign.svg'
                        )
                        .map((s) => `<option value="${esc(s.signature_url)}" ${d.signature_url === s.signature_url ? 'selected' : ''}>${esc(s.full_name)}</option>`)
                        .join('')}
                      <option value="" ${!d.signature_url ? 'selected' : ''}>Sin imagen (solo línea para firmar)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-obsidian/70 mb-1">Subir foto de firma (JPG/PNG/SVG)</label>
                    <input id="sigPhotoFileInput" type="file" accept="image/*" class="w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-obsidian file:text-white file:font-bold cursor-pointer" />
                  </div>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-obsidian/70 mb-1">URL de la foto o firma digital</label>
                  <input type="text" data-doc-field="signature_url" value="${esc(d.signature_url || '')}" placeholder="https://... o /images/signatures/firma-carlos-molano.jpg" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-alabaster/40 font-mono text-[11px]" />
                </div>
              </div>

              <!-- Modo B: Dibujar Firma en Vivo -->
              <div data-sig-panel="draw" class="${activeSigMode === 'draw' ? '' : 'hidden'} space-y-2">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="text-obsidian/70">Dibuja tu firma con mouse o pantalla táctil:</span>
                  <button type="button" id="btnDocClearSigPad" class="text-red-700 font-bold hover:underline cursor-pointer">Limpiar lienzo</button>
                </div>
                <canvas id="docSigPadCanvas" class="w-full h-32 bg-alabaster/50 rounded-xl border border-obsidian/20 touch-none cursor-crosshair"></canvas>
                <div class="flex justify-end">
                  <button type="button" id="btnDocApplyDrawnSig" class="px-4 py-1.5 rounded-full bg-obsidian hover:bg-vermilion text-white font-bold text-[11px] cursor-pointer">
                    Aplicar Firma Dibujada ✓
                  </button>
                </div>
              </div>

              <!-- Modo C: Firma con Letra Parecida a Firma -->
              <div data-sig-panel="type" class="${activeSigMode === 'type' ? '' : 'hidden'} space-y-2.5">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div class="sm:col-span-2">
                    <label class="block text-[11px] font-semibold text-obsidian/70 mb-1">Texto de la firma</label>
                    <input id="sigTypedText" type="text" value="Carlos Molano" placeholder="Ej. Carlos Molano" class="w-full px-3 py-1.5 rounded-xl border border-obsidian/15 bg-alabaster/40" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-obsidian/70 mb-1">Color de tinta</label>
                    <select id="sigTypedColor" class="w-full px-2.5 py-1.5 rounded-xl border border-obsidian/15 bg-alabaster/40">
                      <option value="#0F172A">Negro Ejecutivo</option>
                      <option value="#1E3A8A">Azul Bolígrafo</option>
                    </select>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-2">
                  ${SIGNATURE_FONTS.map(
                    (f, idx) => `
                    <label class="p-2.5 rounded-xl border border-obsidian/15 bg-alabaster/40 hover:border-obsidian cursor-pointer flex flex-col gap-0.5">
                      <div class="flex items-center gap-1.5 text-[10px] font-bold text-obsidian/65">
                        <input type="radio" name="sigTypedFont" value="${esc(f.key)}" ${idx === 0 ? 'checked' : ''} class="accent-obsidian" />
                        <span>${esc(f.label)}</span>
                      </div>
                      <span data-sig-sample style="font-family:'${esc(f.key)}',cursive;font-size:24px;line-height:1.15;color:#0F172A;" class="block pt-0.5 truncate">${esc(f.sample)}</span>
                    </label>`
                  ).join('')}
                </div>
                <div class="flex items-center justify-between gap-2">
                  <label class="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                    <input id="sigTypedFlourish" type="checkbox" checked class="accent-obsidian" />
                    <span>Agregar rúbrica inferior</span>
                  </label>
                  <button type="button" id="btnDocApplyTypedSig" class="px-4 py-1.5 rounded-full bg-obsidian hover:bg-vermilion text-white font-bold text-[11px] cursor-pointer">
                    Aplicar Firma Tipográfica ✓
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label class="block font-semibold mb-1">Nota contable / Anexos (pie del documento)</label>
              <textarea data-doc-field="footer_note" rows="2" class="w-full px-3 py-2 rounded-xl border border-obsidian/15 bg-white">${esc(d.footer_note || '')}</textarea>
            </div>
          </div>
        </form>

        <!-- Columna Derecha: Vista Previa en Vivo -->
        <div class="lg:col-span-5 p-5 sm:p-6 bg-paper/70 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-widest text-obsidian/60">Vista Previa en Tiempo Real</span>
            <button type="button" id="btnDocDownloadPdf" class="text-xs font-bold text-vermilion hover:underline cursor-pointer">Descargar .pdf ↓</button>
          </div>
          <div id="billingPreviewPane">${renderLivePreviewHtml(d)}</div>
        </div>
      </div>

      <div class="px-6 py-4 border-t border-obsidian/10 bg-white flex flex-wrap items-center justify-between gap-3">
        <button type="button" id="btnDocCancel" class="px-4 py-2.5 rounded-full border border-obsidian/20 font-bold text-xs cursor-pointer">Cancelar</button>
        <div class="flex flex-wrap gap-2">
          <button type="button" id="btnDocSaveOnly" class="px-5 py-2.5 rounded-full bg-obsidian hover:bg-charcoal text-white font-display font-bold text-xs cursor-pointer">
            Guardar en Historial ✓
          </button>
          <button type="button" id="btnDocSaveAndOpenPdf" class="px-5 py-2.5 rounded-full bg-vermilion hover:bg-vermilion-dark text-white font-display font-bold text-xs cursor-pointer">
            Guardar y Desplegar PDF (Nueva Pestaña) ↗
          </button>
        </div>
      </div>
    `;

    // Bind eventos de cambio en tiempo real
    dialog.querySelectorAll('[data-doc-field], [data-meta-label], [data-meta-value], [data-line-desc], [data-line-amount]').forEach((el) => {
      const eventName = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(eventName, () => {
        if (el.dataset.docField === 'amount_in_words') {
          autoWordsSync = false;
        }
        syncDraftFromForm(dialog);
      });
    });

    dialog.querySelector('#btnSyncCityDate')?.addEventListener('click', () => {
      syncDraftFromForm(dialog);
      const cityPrefix = String(workingDraft.city_date || 'Cali, Valle del Cauca').split(',')[0] || 'Cali';
      const deptMatch = String(workingDraft.city_date || '').match(/^([^,]+,\s*[^,]+)/);
      const place = deptMatch ? deptMatch[1] : `${cityPrefix}, Valle del Cauca`;
      workingDraft.city_date = `${place}, ${formatSpanishLongDate(workingDraft.issue_date)}`;
      const inp = dialog.querySelector('[data-doc-field="city_date"]');
      if (inp) inp.value = workingDraft.city_date;
      syncDraftFromForm(dialog);
    });

    dialog.querySelector('#btnRecalcWords')?.addEventListener('click', () => {
      autoWordsSync = true;
      syncDraftFromForm(dialog);
    });

    dialog.querySelector('#btnAddMetaRow')?.addEventListener('click', () => {
      syncDraftFromForm(dialog);
      workingDraft.metadata_rows.push({ label: '', value: '' });
      renderModalBody();
    });

    dialog.querySelectorAll('[data-del-meta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncDraftFromForm(dialog);
        workingDraft.metadata_rows.splice(Number(btn.dataset.delMeta), 1);
        renderModalBody();
      });
    });

    dialog.querySelector('#btnAddLineItem')?.addEventListener('click', () => {
      syncDraftFromForm(dialog);
      workingDraft.line_items.push({ description: '', amount: 0 });
      renderModalBody();
    });

    dialog.querySelector('#btnAddDiscountItem')?.addEventListener('click', () => {
      syncDraftFromForm(dialog);
      workingDraft.line_items.push({ description: 'Descuento comercial otorgado', amount: -100000 });
      renderModalBody();
    });

    dialog.querySelectorAll('[data-del-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncDraftFromForm(dialog);
        if (workingDraft.line_items.length <= 1) {
          showToast('Debe existir al menos una línea de liquidación.', 'error');
          return;
        }
        workingDraft.line_items.splice(Number(btn.dataset.delLine), 1);
        renderModalBody();
      });
    });

    // Estudio de Firma: tabs Foto/URL | Dibujar | Tipográfica
    docSigPad = createSignaturePad(dialog.querySelector('#docSigPadCanvas'));

    dialog.querySelectorAll('[data-sig-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSigMode = btn.dataset.sigMode;
        dialog.querySelectorAll('[data-sig-mode]').forEach((b) => {
          const active = b.dataset.sigMode === activeSigMode;
          b.className = `px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
            active ? 'bg-obsidian text-white' : 'text-obsidian/70'
          }`;
        });
        dialog.querySelectorAll('[data-sig-panel]').forEach((panel) => {
          panel.classList.toggle('hidden', panel.dataset.sigPanel !== activeSigMode);
        });
      });
    });

    dialog.querySelector('#sigPresetSelect')?.addEventListener('change', (e) => {
      const val = e.target.value;
      const urlInp = dialog.querySelector('[data-doc-field="signature_url"]');
      if (urlInp) urlInp.value = val;
      const chkSig = dialog.querySelector('[data-doc-field="include_digital_signature"]');
      if (chkSig) chkSig.checked = Boolean(val);
      syncDraftFromForm(dialog);
    });

    dialog.querySelector('#sigPhotoFileInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const uploadedUrl = await uploadAcademyAsset(file, 'signatures', file.name);
        const urlInp = dialog.querySelector('[data-doc-field="signature_url"]');
        if (urlInp) urlInp.value = uploadedUrl;
        const chkSig = dialog.querySelector('[data-doc-field="include_digital_signature"]');
        if (chkSig) chkSig.checked = true;
        syncDraftFromForm(dialog);
        showToast('Foto de firma cargada y aplicada ✓', 'success');
      } catch (err) {
        showToast(err.message || 'No se pudo cargar la imagen de firma.', 'error');
      }
    });

    dialog.querySelector('#btnDocClearSigPad')?.addEventListener('click', () => {
      docSigPad?.clear();
    });

    dialog.querySelector('#btnDocApplyDrawnSig')?.addEventListener('click', () => {
      if (!docSigPad || docSigPad.isEmpty()) {
        showToast('Dibuja primero tu firma en el recuadro.', 'error');
        return;
      }
      const dataUrl = docSigPad.toDataUrl();
      const urlInp = dialog.querySelector('[data-doc-field="signature_url"]');
      if (urlInp) urlInp.value = dataUrl;
      const chkSig = dialog.querySelector('[data-doc-field="include_digital_signature"]');
      if (chkSig) chkSig.checked = true;
      syncDraftFromForm(dialog);
      showToast('Firma dibujada aplicada a la vista previa ✓', 'success');
    });

    const sigTypedTextInp = dialog.querySelector('#sigTypedText');
    const sigTypedColorSel = dialog.querySelector('#sigTypedColor');
    sigTypedTextInp?.addEventListener('input', () => {
      const txt = sigTypedTextInp.value || 'Carlos Molano';
      dialog.querySelectorAll('[data-sig-sample]').forEach((el) => {
        el.textContent = txt;
      });
    });
    sigTypedColorSel?.addEventListener('change', () => {
      const col = sigTypedColorSel.value || '#0F172A';
      dialog.querySelectorAll('[data-sig-sample]').forEach((el) => {
        el.style.color = col;
      });
    });

    dialog.querySelector('#btnDocApplyTypedSig')?.addEventListener('click', async () => {
      const text = sigTypedTextInp?.value || workingDraft.issuer_name || 'Carlos Molano';
      const fontFamily = dialog.querySelector('input[name="sigTypedFont"]:checked')?.value || 'Great Vibes';
      const color = sigTypedColorSel?.value || '#0F172A';
      const withFlourish = Boolean(dialog.querySelector('#sigTypedFlourish')?.checked);
      const dataUrl = await renderTypedSignatureToPng({ text, fontFamily, color, withFlourish });
      const urlInp = dialog.querySelector('[data-doc-field="signature_url"]');
      if (urlInp) urlInp.value = dataUrl;
      const chkSig = dialog.querySelector('[data-doc-field="include_digital_signature"]');
      if (chkSig) chkSig.checked = true;
      syncDraftFromForm(dialog);
      showToast('Firma tipográfica generada y aplicada ✓', 'success');
    });

    const closeAll = () => closeModal(dialog);
    dialog.querySelector('#btnDocCloseDialog')?.addEventListener('click', closeAll);
    dialog.querySelector('#btnDocCancel')?.addEventListener('click', closeAll);

    dialog.querySelector('#btnDocPreviewNewTab')?.addEventListener('click', async () => {
      syncDraftFromForm(dialog);
      try {
        const res = await openCuentaDeCobroPdfInNewTab(workingDraft);
        if (!res.opened) {
          showToast('El navegador bloqueó la ventana emergente. Descargando PDF...', 'info');
          await downloadCuentaDeCobroPdf(workingDraft);
        }
      } catch (err) {
        showToast(err.message || 'No se pudo desplegar el PDF.', 'error');
      }
    });

    dialog.querySelector('#btnDocDownloadPdf')?.addEventListener('click', async () => {
      syncDraftFromForm(dialog);
      await downloadCuentaDeCobroPdf(workingDraft);
      showToast(`Descargando Cuenta-de-Cobro-${workingDraft.doc_number}.pdf ✓`, 'success');
    });

    dialog.querySelector('#btnDocSaveOnly')?.addEventListener('click', async () => {
      syncDraftFromForm(dialog);
      if (!workingDraft.doc_number || !workingDraft.issuer_name || !workingDraft.client_name) {
        showToast('Completa N.º Cuenta, Nombre Acreedor y Razón Social del Cliente.', 'error');
        return;
      }
      const saved = await saveBillingDocument(workingDraft, ctx.profile);
      workingDraft = structuredClone(saved);
      closeModal(dialog);
      showToast(`Cuenta de Cobro ${saved.doc_number} almacenada ✓`, 'success');
      await ctx.onRefresh();
    });

    dialog.querySelector('#btnDocSaveAndOpenPdf')?.addEventListener('click', async () => {
      syncDraftFromForm(dialog);
      if (!workingDraft.doc_number || !workingDraft.issuer_name || !workingDraft.client_name) {
        showToast('Completa N.º Cuenta, Nombre Acreedor y Razón Social del Cliente.', 'error');
        return;
      }
      // Abrir ventana antes de awaits para evitar bloqueo de popups
      const pdfPromise = openCuentaDeCobroPdfInNewTab(workingDraft);
      const saved = await saveBillingDocument(workingDraft, ctx.profile);
      const res = await pdfPromise;
      workingDraft = structuredClone(saved);
      closeModal(dialog);
      if (!res.opened) {
        await downloadCuentaDeCobroPdf(saved);
      }
      showToast(`Cuenta de Cobro ${saved.doc_number} guardada y desplegada en PDF ✓`, 'success');
      await ctx.onRefresh();
    });
  };

  renderModalBody();
  openModal(dialog);
}

export function renderDocumentsModule(host, ctx) {
  const allDocs = ctx.documents || [];
  const q = (ctx.searchQuery || '').trim().toLowerCase();

  const filtered = allDocs.filter((d) => {
    const statusOk = activeStatusFilter === 'all' || d.status === activeStatusFilter;
    const searchOk =
      !q ||
      [d.doc_number, d.client_name, d.client_nit, d.issuer_name, d.concept_text]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    return statusOk && searchOk;
  });

  const totalCop = allDocs
    .filter((d) => d.currency !== 'USD' && d.status !== 'cancelled')
    .reduce((acc, d) => acc + Number(d.total_amount || 0), 0);
  const paidCount = allDocs.filter((d) => d.status === 'paid').length;
  const openCount = allDocs.filter((d) => ['draft', 'issued', 'sent'].includes(d.status)).length;

  host.innerHTML = `
    <!-- Cabecera & Acción Principal -->
    <section class="shadcn-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-widest text-vermilion">Módulo Administrativo · Documentos</span>
        <h2 class="font-display font-bold text-xl sm:text-2xl text-obsidian mt-0.5">Documentos &amp; Generador de Cuentas de Cobro</h2>
        <p class="text-xs text-obsidian/65 mt-0.5">
          Crea cuentas de cobro con variables personalizadas, liquidación automática, declaración Art. 383 E.T., firma digital y almacenamiento persistente con PDF en nueva pestaña.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button id="btnNewCuentaCobro" type="button" class="shadcn-btn bg-vermilion hover:bg-vermilion-dark text-white rounded-full px-5 py-2.5 text-xs shadow-lg shadow-vermilion/20 cursor-pointer">
          + Generar Cuenta de Cobro
        </button>
      </div>
    </section>

    <!-- KPIs Documentales -->
    <section class="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
      <div class="shadcn-card p-4 sm:p-5">
        <span class="text-[11px] font-bold uppercase tracking-wider text-obsidian/55 block">Documentos Almacenados</span>
        <strong class="font-display text-2xl font-extrabold text-obsidian mt-1 block">${allDocs.length}</strong>
      </div>
      <div class="shadcn-card p-4 sm:p-5">
        <span class="text-[11px] font-bold uppercase tracking-wider text-obsidian/55 block">Monto Total Activo (COP)</span>
        <strong class="font-display text-2xl font-extrabold text-vermilion mt-1 block">${esc(formatBillingCurrency(totalCop, 'COP'))}</strong>
      </div>
      <div class="shadcn-card p-4 sm:p-5">
        <span class="text-[11px] font-bold uppercase tracking-wider text-obsidian/55 block">Estado de Cobro</span>
        <strong class="font-display text-xl font-extrabold text-emerald-700 mt-1 block">${paidCount} pagada(s) · ${openCount} pendiente(s)</strong>
      </div>
    </section>

    <!-- Filtros por Estado -->
    <section class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-1.5">
        <button type="button" data-doc-filter="all" class="px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${activeStatusFilter === 'all' ? 'bg-obsidian text-white' : 'bg-white border border-obsidian/15 text-obsidian'}">
          Todos (${allDocs.length})
        </button>
        ${Object.entries(BILLING_DOC_STATUS_META)
          .map(([key, meta]) => {
            const count = allDocs.filter((d) => d.status === key).length;
            return `<button type="button" data-doc-filter="${key}" class="px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${activeStatusFilter === key ? 'bg-obsidian text-white' : 'bg-white border border-obsidian/15 text-obsidian'}">${esc(meta.label)} (${count})</button>`;
          })
          .join('')}
      </div>
    </section>

    <!-- Repositorio de Documentos Generados -->
    <section class="space-y-4">
      ${
        filtered.length === 0
          ? `<div class="shadcn-card p-10 text-center space-y-3">
              <p class="text-sm text-obsidian/65">No hay documentos que coincidan con el filtro actual.</p>
              <button type="button" id="btnEmptyNewCuenta" class="shadcn-btn shadcn-btn-primary rounded-full text-xs cursor-pointer">+ Crear Primera Cuenta de Cobro</button>
            </div>`
          : filtered
              .map((doc) => {
                const statusMeta = BILLING_DOC_STATUS_META[doc.status] || BILLING_DOC_STATUS_META.draft;
                const missingFields = [];
                if (!String(doc.client_nit || '').trim()) missingFields.push('NIT empresa');
                if (!String(doc.bank_info?.bank_name || '').trim()) missingFields.push('Banco');
                if (!String(doc.bank_info?.account_number || '').trim()) missingFields.push('N.º cuenta');

                return `
                  <article class="shadcn-card p-5 sm:p-6 space-y-4">
                    <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div class="space-y-1.5 min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="px-2.5 py-0.5 rounded-full bg-obsidian text-champagne-light font-mono text-[11px] font-bold">
                            CUENTA DE COBRO N.º ${esc(doc.doc_number)}
                          </span>
                          <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass}">
                            ${esc(statusMeta.label)}
                          </span>
                          ${
                            missingFields.length > 0
                              ? `<span class="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold">
                                  ⚠ Falta: ${esc(missingFields.join(', '))}
                                </span>`
                              : `<span class="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                                  ✓ Completa para firma
                                </span>`
                          }
                        </div>
                        <h3 class="font-display font-bold text-lg text-obsidian">
                          ${esc(doc.client_name || 'Cliente sin definir')}
                          ${doc.client_nit ? `<span class="text-xs font-mono text-obsidian/60 font-normal"> · NIT ${esc(doc.client_nit)}</span>` : ''}
                        </h3>
                        <p class="text-xs text-obsidian/70 line-clamp-2">${esc(doc.concept_text)}</p>
                      </div>

                      <div class="lg:text-right shrink-0 space-y-1">
                        <span class="text-[11px] text-obsidian/55 block">${esc(doc.city_date)}</span>
                        <strong class="font-display font-extrabold text-xl text-vermilion block">
                          ${esc(formatBillingCurrency(doc.total_amount, doc.currency))}
                        </strong>
                        <span class="text-[10px] font-semibold uppercase text-obsidian/55 block">${esc(doc.amount_in_words)}</span>
                      </div>
                    </div>

                    <div class="pt-3 border-t border-obsidian/10 flex flex-wrap items-center justify-between gap-2.5">
                      <div class="flex flex-wrap items-center gap-2">
                        <button type="button" data-doc-pdf-tab="${esc(doc.id)}" class="px-4 py-2 rounded-full bg-vermilion hover:bg-vermilion-dark text-white font-display font-bold text-xs transition-colors cursor-pointer">
                          Desplegar PDF (Nueva Pestaña) ↗
                        </button>
                        <button type="button" data-doc-download="${esc(doc.id)}" class="px-3.5 py-2 rounded-full border border-obsidian/20 hover:border-obsidian text-xs font-bold cursor-pointer">
                          Descargar .pdf
                        </button>
                        <button type="button" data-doc-edit="${esc(doc.id)}" class="px-3.5 py-2 rounded-full border border-obsidian/20 hover:border-obsidian text-xs font-bold cursor-pointer">
                          Editar / Variables
                        </button>
                        <button type="button" data-doc-dup="${esc(doc.id)}" class="px-3.5 py-2 rounded-full bg-alabaster hover:bg-paper border border-obsidian/15 text-xs font-bold cursor-pointer">
                          Duplicar
                        </button>
                      </div>

                      <div class="flex items-center gap-2">
                        <select data-doc-status="${esc(doc.id)}" aria-label="Cambiar estado" class="px-3 py-1.5 rounded-full border border-obsidian/15 bg-alabaster text-xs font-bold cursor-pointer">
                          ${Object.entries(BILLING_DOC_STATUS_META)
                            .map(([k, meta]) => `<option value="${k}" ${doc.status === k ? 'selected' : ''}>${esc(meta.label)}</option>`)
                            .join('')}
                        </select>
                        <button type="button" data-doc-del="${esc(doc.id)}" class="px-3 py-1.5 rounded-full text-red-700 hover:bg-red-50 text-xs font-bold cursor-pointer">
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')
      }
    </section>
  `;

  const openNew = () => openBillingDocEditor(buildEmptyCuentaDeCobro(allDocs, ctx.signers), ctx);
  document.getElementById('btnNewCuentaCobro')?.addEventListener('click', openNew);
  document.getElementById('btnEmptyNewCuenta')?.addEventListener('click', openNew);

  host.querySelectorAll('[data-doc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeStatusFilter = btn.dataset.docFilter;
      renderDocumentsModule(host, ctx);
    });
  });

  host.querySelectorAll('[data-doc-pdf-tab]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const doc = allDocs.find((d) => d.id === btn.dataset.docPdfTab);
      if (!doc) return;
      try {
        const res = await openCuentaDeCobroPdfInNewTab(doc);
        if (!res.opened) {
          showToast('Popup bloqueado por el navegador. Descargando PDF...', 'info');
          await downloadCuentaDeCobroPdf(doc);
        }
      } catch (err) {
        showToast(err.message || 'No se pudo generar el PDF.', 'error');
      }
    });
  });

  host.querySelectorAll('[data-doc-download]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const doc = allDocs.find((d) => d.id === btn.dataset.docDownload);
      if (!doc) return;
      await downloadCuentaDeCobroPdf(doc);
      showToast(`Descargando Cuenta-de-Cobro-${doc.doc_number}.pdf ✓`, 'success');
    });
  });

  host.querySelectorAll('[data-doc-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const doc = allDocs.find((d) => d.id === btn.dataset.docEdit);
      if (doc) openBillingDocEditor(doc, ctx);
    });
  });

  host.querySelectorAll('[data-doc-dup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const doc = allDocs.find((d) => d.id === btn.dataset.docDup);
      if (!doc) return;
      const todayIso = new Date().toISOString().slice(0, 10);
      const clone = {
        ...structuredClone(doc),
        id: null,
        doc_number: getNextDocNumber(allDocs),
        status: 'draft',
        issue_date: todayIso,
        city_date: `Cali, Valle del Cauca, ${formatSpanishLongDate(todayIso)}`
      };
      openBillingDocEditor(clone, ctx);
    });
  });

  host.querySelectorAll('[data-doc-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await updateBillingDocumentStatus(sel.dataset.docStatus, sel.value, ctx.profile);
      showToast('Estado del documento actualizado ✓', 'success');
      await ctx.onRefresh();
    });
  });

  host.querySelectorAll('[data-doc-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const doc = allDocs.find((d) => d.id === btn.dataset.docDel);
      if (!doc) return;
      if (!window.confirm(`¿Eliminar permanentemente el documento ${doc.doc_number}?`)) return;
      await deleteBillingDocument(doc.id, ctx.profile);
      showToast(`Documento ${doc.doc_number} eliminado`, 'info');
      await ctx.onRefresh();
    });
  });
}
