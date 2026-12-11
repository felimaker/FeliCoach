// ============================================================================
// FeliCoach Admin · Servicio de Documentos y Cuentas de Cobro
// Almacena en Supabase (public.billing_documents) con respaldo localStorage
// e historial completo auditable.
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';
import { logAudit } from './lmsService.js';

const LS_DOCS_KEY = 'fc_billing_documents_v1';

export const DEFAULT_SWORN_ART_383 =
  'Bajo la gravedad de juramento, certifico que soy una persona natural residente fiscal en Colombia, que los ingresos percibidos por la presente cuenta de cobro corresponden a rentas de trabajo / honorarios por servicios personales y que no he contratado ni vinculado a dos (2) o más trabajadores asociados a esta actividad por un término igual o superior a noventa (90) días continuos o discontinuos. Solicito que para efectos de retención en la fuente se aplique la tabla establecida en el artículo 383 del Estatuto Tributario.';

export const BILLING_DOC_STATUS_META = {
  draft: { label: 'Borrador', badgeClass: 'bg-amber-100 text-amber-900 border-amber-200' },
  issued: { label: 'Emitida', badgeClass: 'bg-sky-100 text-sky-900 border-sky-200' },
  sent: { label: 'Enviada', badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200' },
  paid: { label: 'Pagada', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  cancelled: { label: 'Anulada', badgeClass: 'bg-red-100 text-red-900 border-red-200' }
};

export const SEED_BILLING_DOCUMENTS = [
  {
    id: 'doc-cc-001-2026',
    doc_type: 'cuenta_cobro',
    doc_number: '001-2026',
    status: 'draft',
    city_date: 'Cali, Valle del Cauca, 11 de diciembre de 2026',
    issue_date: '2026-12-11',
    currency: 'COP',
    issuer_name: 'CARLOS FELIPE MOLANO CASTRO',
    issuer_doc_label: 'C.C.',
    issuer_doc_number: '1.061.718.393',
    issuer_phone: '310 271 6663',
    issuer_email: 'felicoach@gmail.com',
    issuer_tax_regime: 'No responsable de IVA (Persona Natural)',
    client_name: 'STARMEDICA S.A.S.',
    client_nit: '',
    client_city: 'Cali, Valle del Cauca',
    client_contact: 'Dirección Administrativa y Contabilidad',
    concept_text:
      'Servicios profesionales de consultoría, formación y entrenamiento ejecutivo denominado "COMUNICA. CONECTA. IMPACTA. (Executive Communication Experience)", orientado a la preparación para la presentación de informes finales del equipo directivo (12 participantes).',
    metadata_rows: [
      { label: 'Fechas de ejecución', value: '9 y 10 de diciembre de 2026.' },
      {
        label: 'Intensidad horaria',
        value: '4 horas en total (sesión de 2 horas el día 9 de diciembre y sesión de 2 horas el día 10 de diciembre de 2026).'
      }
    ],
    line_items: [
      {
        description: 'Honorarios entrenamiento ejecutivo (2 sesiones de 2 horas / 12 participantes)',
        amount: 2400000
      },
      {
        description: 'Descuento comercial otorgado',
        amount: -400000
      }
    ],
    total_amount: 2000000,
    amount_in_words: 'DOS MILLONES DE PESOS M/CTE',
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
      'Nota: Adjuntar RUT actualizado y planilla de pago de seguridad social (PILA) correspondiente al mes de diciembre de 2026 para radicación en contabilidad.',
    include_digital_signature: true,
    signature_url: '/images/signatures/firma-carlos-molano.jpg',
    created_at: '2026-12-11T10:00:00-05:00',
    updated_at: '2026-12-11T10:00:00-05:00'
  }
];

function readLS() {
  try {
    const raw = localStorage.getItem(LS_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((d) =>
          d?.id === 'doc-cc-001-2026' &&
          d.updated_at === '2026-12-11T10:00:00-05:00' &&
          d.signature_url === '/images/signatures/carlos-molano-sign.svg'
            ? { ...d, signature_url: '/images/signatures/firma-carlos-molano.jpg' }
            : d
        );
      }
    }
  } catch {
    // ignore
  }
  return structuredClone(SEED_BILLING_DOCUMENTS);
}

function writeLS(list) {
  try {
    localStorage.setItem(LS_DOCS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function isUuid(v) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
}

function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ----------------------------------------------------------------------------
// Conversión de número entero a letras en español (COP / USD)
// ----------------------------------------------------------------------------
function threeDigitsToWords(n) {
  const units = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const teens = [
    'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE',
    'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'
  ];
  const twenties = [
    'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO',
    'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'
  ];
  const tens = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const hundreds = [
    '', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS',
    'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'
  ];

  if (n === 0) return '';
  if (n === 100) return 'CIEN';

  const parts = [];
  const c = Math.floor(n / 100);
  const rem = n % 100;
  if (c > 0) parts.push(hundreds[c]);

  if (rem >= 10 && rem <= 19) {
    parts.push(teens[rem - 10]);
  } else if (rem >= 20 && rem <= 29) {
    parts.push(twenties[rem - 20]);
  } else {
    const d = Math.floor(rem / 10);
    const u = rem % 10;
    if (d > 0 && u > 0) parts.push(`${tens[d]} Y ${units[u]}`);
    else if (d > 0) parts.push(tens[d]);
    else if (u > 0) parts.push(units[u]);
  }
  return parts.join(' ').trim();
}

export function numberToSpanishWords(rawAmount, currency = 'COP') {
  const num = Math.round(Math.abs(Number(rawAmount) || 0));
  const suffix = currency === 'USD' ? 'DÓLARES AMERICANOS' : 'PESOS M/CTE';
  if (num === 0) return `CERO ${suffix}`;

  const millions = Math.floor(num / 1_000_000);
  const thousands = Math.floor((num % 1_000_000) / 1_000);
  const rest = num % 1_000;

  const chunks = [];
  if (millions > 0) {
    chunks.push(millions === 1 ? 'UN MILLÓN' : `${threeDigitsToWords(millions)} MILLONES`);
  }
  if (thousands > 0) {
    chunks.push(thousands === 1 ? 'MIL' : `${threeDigitsToWords(thousands)} MIL`);
  }
  if (rest > 0) {
    chunks.push(threeDigitsToWords(rest));
  }

  const needsDe = millions > 0 && thousands === 0 && rest === 0;
  return `${chunks.join(' ')}${needsDe ? ' DE' : ''} ${suffix}`.trim();
}

export function formatBillingCurrency(amount, currency = 'COP', { withCurrency = true } = {}) {
  const n = Number(amount || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (currency === 'USD') {
    const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${sign}$${formatted}${withCurrency ? ' USD' : ''}`;
  }
  const formatted = Math.round(abs).toLocaleString('es-CO');
  return `${sign}$${formatted}${withCurrency ? ' COP' : ''}`;
}

export function computeDocumentTotals(lineItems = []) {
  let subtotal = 0;
  let discounts = 0;
  (lineItems || []).forEach((item) => {
    const val = Number(item?.amount || 0);
    if (val >= 0) subtotal += val;
    else discounts += Math.abs(val);
  });
  const total = Math.max(0, subtotal - discounts);
  return { subtotal, discounts, total };
}

export function getNextDocNumber(docs = []) {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  (docs || []).forEach((d) => {
    const m = String(d.doc_number || '').match(/^(\d+)-(\d{4})$/);
    if (m && Number(m[2]) === year) {
      maxSeq = Math.max(maxSeq, Number(m[1]));
    } else if (/^\d+$/.test(String(d.doc_number || ''))) {
      maxSeq = Math.max(maxSeq, Number(d.doc_number));
    }
  });
  return `${String(maxSeq + 1).padStart(3, '0')}-${year}`;
}

export function formatSpanishLongDate(isoDate = '') {
  const months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  const parts = String(isoDate || '').split('-');
  if (parts.length === 3) {
    const y = Number(parts[0]);
    const m = Number(parts[1]) - 1;
    const d = Number(parts[2]);
    if (y && months[m] && d) return `${d} de ${months[m]} de ${y}`;
  }
  const now = new Date();
  return `${now.getDate()} de ${months[now.getMonth()]} de ${now.getFullYear()}`;
}

export async function fetchBillingDocuments() {
  const local = readLS();
  try {
    const { data, error } = await supabase
      .from('billing_documents')
      .select('*')
      .order('issue_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      if (data.length > 0) {
        writeLS(data);
        return data;
      }
      return local;
    }
  } catch {
    // fallback local
  }
  return local;
}

export async function saveBillingDocument(docInput, actor) {
  const list = readLS();
  const cleanLines = (docInput.line_items || [])
    .filter((l) => String(l?.description || '').trim())
    .map((l) => ({
      description: String(l.description).trim(),
      amount: Number(l.amount || 0)
    }));
  const cleanMeta = (docInput.metadata_rows || [])
    .filter((m) => String(m?.label || '').trim() || String(m?.value || '').trim())
    .map((m) => ({
      label: String(m.label || '').trim(),
      value: String(m.value || '').trim()
    }));

  const { total } = computeDocumentTotals(cleanLines);
  const currency = docInput.currency === 'USD' ? 'USD' : 'COP';
  const nowIso = new Date().toISOString();

  const record = {
    id: docInput.id || makeId(),
    doc_type: docInput.doc_type || 'cuenta_cobro',
    doc_number: String(docInput.doc_number || getNextDocNumber(list)).trim(),
    status: BILLING_DOC_STATUS_META[docInput.status] ? docInput.status : 'draft',
    city_date: String(docInput.city_date || '').trim(),
    issue_date: docInput.issue_date || nowIso.slice(0, 10),
    currency,
    issuer_name: String(docInput.issuer_name || '').trim(),
    issuer_doc_label: String(docInput.issuer_doc_label || 'C.C.').trim(),
    issuer_doc_number: String(docInput.issuer_doc_number || '').trim(),
    issuer_phone: String(docInput.issuer_phone || '').trim(),
    issuer_email: String(docInput.issuer_email || '').trim(),
    issuer_tax_regime: String(docInput.issuer_tax_regime || '').trim(),
    client_name: String(docInput.client_name || '').trim(),
    client_nit: String(docInput.client_nit || '').trim(),
    client_city: String(docInput.client_city || '').trim(),
    client_contact: String(docInput.client_contact || '').trim(),
    concept_text: String(docInput.concept_text || '').trim(),
    metadata_rows: cleanMeta,
    line_items: cleanLines,
    total_amount: total,
    amount_in_words: String(docInput.amount_in_words || numberToSpanishWords(total, currency)).trim(),
    bank_info: {
      holder_name: String(docInput.bank_info?.holder_name || '').trim(),
      holder_doc: String(docInput.bank_info?.holder_doc || '').trim(),
      bank_name: String(docInput.bank_info?.bank_name || '').trim(),
      account_type: String(docInput.bank_info?.account_type || 'Ahorros').trim(),
      account_number: String(docInput.bank_info?.account_number || '').trim()
    },
    include_sworn_declaration: docInput.include_sworn_declaration !== false,
    sworn_declaration_text: String(docInput.sworn_declaration_text || DEFAULT_SWORN_ART_383).trim(),
    footer_note: String(docInput.footer_note || '').trim(),
    include_digital_signature: docInput.include_digital_signature !== false,
    signature_url: String(docInput.signature_url || '').trim(),
    payload: docInput.payload || {},
    created_by: isUuid(actor?.id) ? actor.id : null,
    created_at: docInput.created_at || nowIso,
    updated_at: nowIso
  };

  try {
    const dbPayload = { ...record };
    if (!isUuid(dbPayload.id)) delete dbPayload.id;
    const { data, error } = await supabase
      .from('billing_documents')
      .upsert(dbPayload, { onConflict: 'doc_number' })
      .select('*')
      .maybeSingle();
    if (!error && data) {
      Object.assign(record, data);
    }
  } catch {
    // fallback local
  }

  const idx = list.findIndex((d) => d.id === record.id || d.doc_number === record.doc_number);
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  writeLS(list);

  await logAudit(
    actor,
    docInput.id ? 'update_billing_document' : 'create_billing_document',
    'billing_document',
    record.doc_number,
    `Cuenta de cobro ${record.doc_number} (${record.client_name} · ${formatBillingCurrency(record.total_amount, record.currency)})`
  );
  return record;
}

export async function updateBillingDocumentStatus(docId, nextStatus, actor) {
  const list = readLS();
  const target = list.find((d) => d.id === docId);
  if (!target) return null;
  target.status = nextStatus;
  target.updated_at = new Date().toISOString();
  writeLS(list);

  if (isUuid(docId)) {
    try {
      await supabase
        .from('billing_documents')
        .update({ status: nextStatus, updated_at: target.updated_at })
        .eq('id', docId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'status_billing_document', 'billing_document', target.doc_number, `Estado ${target.doc_number} → ${nextStatus}`);
  return target;
}

export async function deleteBillingDocument(docId, actor) {
  const list = readLS();
  const target = list.find((d) => d.id === docId);
  const next = list.filter((d) => d.id !== docId);
  writeLS(next);

  if (isUuid(docId)) {
    try {
      await supabase.from('billing_documents').delete().eq('id', docId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'delete_billing_document', 'billing_document', docId, `Documento eliminado: ${target?.doc_number || docId}`);
}
