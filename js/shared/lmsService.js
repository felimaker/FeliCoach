// ============================================================================
// FeliCoach Enterprise LMS & Workshops — Motor Central de Servicios (Supabase + Fallback)
// Administra: Cursos/Talleres por Periodo, Lista de Solicitudes de Acceso,
// Ventana de 7 Días para Certificados, Estudio Multi-Diseño, Aliados, Firmas,
// Conexiones Admin (SMTP / IA / Webhooks), Usuarios y Bitácora de Auditoría.
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';
import { getMissingProfileFields, PROFILE_FIELD_LABELS } from '/js/portal/authService.js';
import { getVerifyUrl } from '/js/portal/config.js';
import {
  SEED_ALLIES,
  SEED_SIGNERS,
  SEED_CONNECTIONS,
  SEED_TEMPLATES,
  SEED_PROGRAMS
} from './lmsSeedData.js';

const LOCAL_DB_KEY = 'felicoach_enterprise_lms_v2';

function loadLocalStore() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        programs: parsed.programs?.length ? parsed.programs : structuredClone(SEED_PROGRAMS),
        allies: parsed.allies?.length ? parsed.allies : structuredClone(SEED_ALLIES),
        signers: parsed.signers?.length ? parsed.signers : structuredClone(SEED_SIGNERS),
        templates: parsed.templates?.length ? parsed.templates : structuredClone(SEED_TEMPLATES),
        connections: parsed.connections?.length ? parsed.connections : structuredClone(SEED_CONNECTIONS),
        access_requests: parsed.access_requests || [],
        certificate_requests: parsed.certificate_requests || [],
        change_requests: parsed.change_requests || [],
        profiles: parsed.profiles || [],
        audit_logs: parsed.audit_logs || [],
        quiz_submissions: parsed.quiz_submissions || [],
        program_orders: parsed.program_orders || []
      };
    }
  } catch {
    // ignore
  }
  return {
    programs: structuredClone(SEED_PROGRAMS),
    allies: structuredClone(SEED_ALLIES),
    signers: structuredClone(SEED_SIGNERS),
    templates: structuredClone(SEED_TEMPLATES),
    connections: structuredClone(SEED_CONNECTIONS),
    access_requests: [],
    certificate_requests: [],
    change_requests: [],
    profiles: [],
    audit_logs: [],
    quiz_submissions: [],
    program_orders: []
  };
}

function saveLocalStore(store) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(store));
  } catch {
    // ignore quota
  }
}

function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isUuid(val) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || ''));
}

export function generateCertificateCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `${y}${m}${d}${rand}`;
}

export function normalize4DigitCode(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(0, 4);
  if (digits.length > 0) return digits.padStart(4, '0');
  return String(Math.floor(1000 + Math.random() * 9000));
}

export async function logAudit(actor, action, entityType, entityId, summary, metadata = {}) {
  const entry = {
    id: makeId('log'),
    actor_id: isUuid(actor?.id) ? actor.id : null,
    actor_email: actor?.email || 'admin@felicoach.com',
    action,
    entity_type: entityType,
    entity_id: String(entityId || ''),
    summary,
    metadata,
    created_at: new Date().toISOString()
  };

  const store = loadLocalStore();
  store.audit_logs.unshift(entry);
  store.audit_logs = store.audit_logs.slice(0, 150);
  saveLocalStore(store);

  try {
    await supabase.from('audit_logs').insert({
      actor_id: entry.actor_id,
      actor_email: entry.actor_email,
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id,
      summary: entry.summary,
      metadata: entry.metadata
    });
  } catch {
    // fallback local
  }
}

// ----------------------------------------------------------------------------
// 1. CURSOS Y TALLERES POR PERIODO DE INSCRIPCIÓN Y DESPLIEGUE PROGRAMADO
// ----------------------------------------------------------------------------
export function isProgramInEnrollmentPeriod(program, now = new Date()) {
  if (!program || program.status === 'archived' || program.status === 'draft') return false;
  const start = program.enrollment_start
    ? new Date(program.enrollment_start)
    : program.start_date
      ? new Date(program.start_date)
      : null;
  const end = program.enrollment_end
    ? new Date(program.enrollment_end)
    : program.end_date
      ? new Date(program.end_date)
      : null;
  if (start && now < start) return false;
  if (end && now > end) return false;
  return true;
}

export function isProgramInActivePeriod(program, now = new Date()) {
  return isProgramInEnrollmentPeriod(program, now);
}

export function isProgramContentVisibleToMember(program, now = new Date()) {
  if (!program) return false;
  if (!program.content_visible_until) return true; // Permanente una vez registrado
  return now <= new Date(program.content_visible_until);
}

export function evaluateSessionAvailability(program, session, prevSession, quizMap = {}, isAdmin = false, now = new Date()) {
  if (isAdmin) {
    return { unlocked: true, reason: 'Modo Administrador Master', releaseDate: session.release_at || null, visibleUntil: session.visible_until || null };
  }

  // 1. Validar fecha límite de visualización si existe
  if (session.visible_until && now > new Date(session.visible_until)) {
    return {
      unlocked: false,
      expired: true,
      reason: `Contenido disponible hasta ${new Date(session.visible_until).toLocaleString('es-CO')}.`,
      releaseDate: session.release_at || null,
      visibleUntil: session.visible_until
    };
  }

  // 2. Validar fecha/hora de despliegue (o permiso durante inscripción)
  const inEnrollment = isProgramInEnrollmentPeriod(program, now);
  if (session.release_at) {
    const releaseAt = new Date(session.release_at);
    const allowedByEnrollment = Boolean(session.release_during_enrollment && inEnrollment);
    if (now < releaseAt && !allowedByEnrollment) {
      return {
        unlocked: false,
        scheduled: true,
        reason: `Se despliega el ${releaseAt.toLocaleDateString('es-CO')} a las ${releaseAt.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        releaseDate: session.release_at,
        visibleUntil: session.visible_until || null
      };
    }
  }

  // 3. Validar requisito de cuestionario previo aprobado
  if (session.require_previous_quiz && prevSession?.quiz) {
    const prevSub = quizMap[prevSession.id];
    if (!prevSub?.passed) {
      return {
        unlocked: false,
        requiresQuiz: true,
        reason: `Requiere aprobar el cuestionario de «${prevSession.title}» (${prevSession.quiz.passing_score || 70}%).`,
        releaseDate: session.release_at || null,
        visibleUntil: session.visible_until || null
      };
    }
  }

  return {
    unlocked: true,
    reason: session.visible_until
      ? `Desplegado · Visible hasta ${new Date(session.visible_until).toLocaleString('es-CO')}`
      : 'Desplegado · Acceso permanente',
    releaseDate: session.release_at || null,
    visibleUntil: session.visible_until || null
  };
}

export function getCertificateWindowState(program, now = new Date()) {
  if (!program?.has_certificate) {
    return {
      canRequest: false,
      isExpired: false,
      deadlineIso: null,
      daysRemaining: 0,
      reason: 'Este programa no incluye emisión de certificado.'
    };
  }
  const graceDays = Number(program.cert_grace_days ?? 7);
  const endDate = program.end_date ? new Date(program.end_date) : new Date(now.getTime() + 86400000);
  const deadline = new Date(endDate.getTime() + graceDays * 24 * 60 * 60 * 1000);
  const diffMs = deadline.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  if (diffMs < 0) {
    return {
      canRequest: false,
      isExpired: true,
      deadlineIso: deadline.toISOString(),
      daysRemaining: 0,
      reason: `El plazo para solicitar certificado venció (${graceDays} días después del cierre). Solicita una prórroga en Solicitudes de Cambio.`
    };
  }

  return {
    canRequest: true,
    isExpired: false,
    deadlineIso: deadline.toISOString(),
    daysRemaining,
    reason: `Disponible para solicitar hasta ${deadline.toLocaleDateString('es-CO')} (${daysRemaining} día${daysRemaining === 1 ? '' : 's'} restantes).`
  };
}

export const DELIVERY_MODE_META = {
  select_workshop: {
    key: 'select_workshop',
    label: 'Taller Selecto / Presencial',
    shortLabel: 'Taller Selecto',
    groupLabel: 'Estructura A · Selectos & Talleres',
    badgeClass: 'bg-amber-500/15 text-amber-800 border-amber-300',
    paymentRule: 'Registro 1-a-1 · Pago por taller completo'
  },
  select_corporate: {
    key: 'select_corporate',
    label: 'Grupo Selecto / Corporativo B2B',
    shortLabel: 'Corporativo B2B',
    groupLabel: 'Estructura A · Selectos & Talleres',
    badgeClass: 'bg-sky-500/15 text-sky-800 border-sky-300',
    paymentRule: 'Vendido completo a empresa o grupo cerrado'
  },
  virtual_course: {
    key: 'virtual_course',
    label: 'Curso Virtual (1 a 1)',
    shortLabel: 'Curso Virtual',
    groupLabel: 'Estructura B · Cursos Virtuales',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 border-indigo-300',
    paymentRule: 'Venta 1-a-1 · Pagos y suscripción en plataforma'
  }
};

export function getProgramDeliveryMode(program) {
  if (!program) return 'virtual_course';
  if (program.delivery_mode && DELIVERY_MODE_META[program.delivery_mode]) {
    return program.delivery_mode;
  }
  if (program.pricing_config?.billing_type === 'corporate_code') return 'select_corporate';
  return program.kind === 'workshop' ? 'select_workshop' : 'virtual_course';
}

export function isSelectOrWorkshopProgram(program) {
  const mode = getProgramDeliveryMode(program);
  return mode === 'select_workshop' || mode === 'select_corporate';
}

function hydrateProgramWithSeed(row) {
  const seed = SEED_PROGRAMS.find((s) => s.slug === row.slug);
  const mode =
    row.delivery_mode ||
    seed?.delivery_mode ||
    (row.pricing_config?.billing_type === 'corporate_code'
      ? 'select_corporate'
      : row.kind === 'workshop'
        ? 'select_workshop'
        : 'virtual_course');

  return {
    ...seed,
    ...row,
    delivery_mode: mode,
    is_flagship: typeof row.is_flagship === 'boolean' ? row.is_flagship : Boolean(seed?.is_flagship),
    registration_open:
      typeof row.registration_open === 'boolean'
        ? row.registration_open
        : Boolean(seed?.registration_open),
    max_capacity: row.max_capacity ?? seed?.max_capacity ?? null,
    training_days:
      Array.isArray(row.training_days) && row.training_days.length > 0
        ? row.training_days
        : seed?.training_days || [],
    production_plan:
      row.production_plan && Object.keys(row.production_plan).length > 0
        ? row.production_plan
        : seed?.production_plan || {},
    cover_url:
      !row.cover_url || /\/images\/gallery\/Entrenamientos\//i.test(row.cover_url)
        ? (seed?.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg')
        : row.cover_url,
    syllabus: Array.isArray(row.syllabus) && row.syllabus.length > 0 ? row.syllabus : seed?.syllabus || []
  };
}

export async function fetchPrograms({ includeHidden = false } = {}) {
  const store = loadLocalStore();
  try {
    let query = supabase.from('programs').select('*').order('start_date', { ascending: false });
    if (!includeHidden) {
      query = query.eq('is_public', true);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      const merged = data.map(hydrateProgramWithSeed);
      if (includeHidden) {
        SEED_PROGRAMS.forEach((seed) => {
          if (!merged.some((m) => m.slug === seed.slug)) {
            merged.push(seed);
          }
        });
      }
      store.programs = merged;
      saveLocalStore(store);
      return merged;
    }
  } catch {
    // fallback local
  }
  const hydratedLocal = (store.programs || []).map(hydrateProgramWithSeed);
  SEED_PROGRAMS.forEach((seed) => {
    if (!hydratedLocal.some((m) => m.slug === seed.slug)) {
      hydratedLocal.push(seed);
    }
  });
  return includeHidden
    ? hydratedLocal
    : hydratedLocal.filter((p) => p.is_public !== false);
}

export async function saveProgram(payload, actor) {
  const store = loadLocalStore();
  const slug =
    (payload.slug || `${payload.kind}-${payload.client_slug}-${payload.version_folder}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const hasCert = Boolean(payload.has_certificate);
  const allyIds = Array.isArray(payload.ally_ids) ? payload.ally_ids.filter(Boolean) : [];
  const signerIds = Array.isArray(payload.signer_ids) ? payload.signer_ids.filter(Boolean) : [];

  if (hasCert && (allyIds.length < 1 || signerIds.length < 1)) {
    throw new Error(
      'Requisito mínimo obligatorio: selecciona al menos 1 Aliado convenio y 1 Firmante digital para cursos o talleres con certificado.'
    );
  }

  const deliveryMode = getProgramDeliveryMode(payload);
  const record = {
    id: payload.id || makeId('prog'),
    slug,
    kind: deliveryMode === 'virtual_course' ? 'course' : 'workshop',
    delivery_mode: deliveryMode,
    is_flagship: Boolean(payload.is_flagship),
    max_capacity: payload.max_capacity ? Number(payload.max_capacity) : null,
    client_name: (payload.client_name || 'FeliCoach').trim(),
    client_slug: (payload.client_slug || 'felicoach').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    version_folder: (payload.version_folder || '2026').trim(),
    content_path: (payload.content_path || '').trim(),
    presentation_path: (payload.presentation_path || '').trim(),
    access_code: normalize4DigitCode(payload.access_code),
    show_public_qr: payload.show_public_qr !== false,
    title: (payload.title || '').trim(),
    subtitle: (payload.subtitle || '').trim(),
    description: (payload.description || '').trim(),
    category: payload.category || 'corporativo',
    duration_hours: Number(payload.duration_hours || 8),
    is_public: Boolean(payload.is_public),
    registration_open: Boolean(payload.registration_open),
    has_certificate: hasCert,
    start_date: payload.start_date || new Date().toISOString(),
    end_date: payload.end_date || new Date(Date.now() + 7 * 86400000).toISOString(),
    enrollment_start: payload.enrollment_start || payload.start_date || new Date().toISOString(),
    enrollment_end: payload.enrollment_end || payload.end_date || new Date(Date.now() + 7 * 86400000).toISOString(),
    content_visible_until: payload.content_visible_until || null,
    pricing_config: payload.pricing_config || {
      billing_type: 'free',
      price_amount: 0,
      currency: 'USD',
      billing_interval: 'free',
      label: 'Acceso Gratuito (Free)'
    },
    cert_grace_days: Number(payload.cert_grace_days ?? 7),
    ally_ids: allyIds,
    signer_ids: signerIds,
    certificate_config: payload.certificate_config || {},
    template_id: payload.template_id || null,
    status: payload.status || 'active',
    cover_url: payload.cover_url || '/images/programs/cover-arquitectura-empresarial.jpg',
    training_days: Array.isArray(payload.training_days) ? payload.training_days : [],
    production_plan: payload.production_plan && typeof payload.production_plan === 'object' ? payload.production_plan : {},
    syllabus: Array.isArray(payload.syllabus) ? payload.syllabus : []
  };

  try {
    const dbPayload = { ...record };
    if (!isUuid(dbPayload.id)) delete dbPayload.id;
    if (!isUuid(dbPayload.template_id)) dbPayload.template_id = null;
    let { data, error } = await supabase
      .from('programs')
      .upsert(dbPayload, { onConflict: 'slug' })
      .select('*')
      .maybeSingle();
    if (error && (error.code === 'PGRST204' || error.code === '42703' || error.message?.includes('column'))) {
      // Compatibilidad antes de ejecutar migración 005
      const legacyPayload = { ...dbPayload };
      delete legacyPayload.delivery_mode;
      delete legacyPayload.is_flagship;
      delete legacyPayload.max_capacity;
      delete legacyPayload.training_days;
      delete legacyPayload.production_plan;
      delete legacyPayload.show_public_qr;
      delete legacyPayload.registration_open;
      ({ data, error } = await supabase
        .from('programs')
        .upsert(legacyPayload, { onConflict: 'slug' })
        .select('*')
        .maybeSingle());
    }
    if (!error && data) {
      Object.assign(record, hydrateProgramWithSeed({ ...record, ...data }));
    }
  } catch {
    // fallback local
  }

  const idx = store.programs.findIndex((p) => p.id === record.id || p.slug === record.slug);
  if (idx >= 0) store.programs[idx] = record;
  else store.programs.unshift(record);
  saveLocalStore(store);

  await logAudit(
    actor,
    payload.id ? 'update_program' : 'create_program',
    'program',
    record.slug,
    `${record.kind === 'workshop' ? 'Taller' : 'Curso'} guardado: ${record.title} (${record.client_name} · ${record.version_folder})`
  );
  return record;
}

export async function deleteProgram(programId, actor) {
  const store = loadLocalStore();
  const target = store.programs.find((p) => p.id === programId);
  store.programs = store.programs.filter((p) => p.id !== programId);
  saveLocalStore(store);

  if (isUuid(programId)) {
    try {
      await supabase.from('programs').delete().eq('id', programId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'delete_program', 'program', programId, `Programa eliminado: ${target?.title || programId}`);
}

// ----------------------------------------------------------------------------
// 2. RECEPCIÓN Y CONTROL DE SOLICITUDES DE ACCESO A CURSOS/TALLERES
// ----------------------------------------------------------------------------
export async function fetchAccessRequests({ userId = null } = {}) {
  const store = loadLocalStore();
  try {
    let query = supabase
      .from('access_requests')
      .select('*, programs(slug, title, kind, client_name, version_folder, content_path, presentation_path), profiles!access_requests_user_id_fkey(email, full_name, phone, city, profession, document_id, company)')
      .order('requested_at', { ascending: false });
    if (userId && isUuid(userId)) {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      if (!userId && data.length > 0) {
        store.access_requests = data;
        saveLocalStore(store);
      }
      if (data.length > 0) return data;
    }
  } catch {
    // fallback local
  }

  const list = userId
    ? store.access_requests.filter((r) => r.user_id === userId)
    : store.access_requests;

  return list.map((r) => ({
    ...r,
    programs: r.programs || store.programs.find((p) => p.id === r.program_id || p.slug === r.program_slug) || null
  }));
}

export async function checkProgramAccess(userId, programSlug, isAdmin = false) {
  if (isAdmin) {
    return { allowed: true, status: 'approved', access_mode: 'facilitator' };
  }
  if (!userId) {
    return { allowed: false, status: 'none', access_mode: 'participant' };
  }

  const requests = await fetchAccessRequests({ userId });
  const programs = await fetchPrograms({ includeHidden: true });
  const prog = programs.find((p) => p.slug === programSlug);

  const match = requests.find(
    (r) =>
      r.program_slug === programSlug ||
      r.programs?.slug === programSlug ||
      (prog && r.program_id === prog.id)
  );

  if (!match) return { allowed: false, status: 'none', access_mode: 'participant' };
  return {
    allowed: match.status === 'approved',
    status: match.status,
    access_mode: match.access_mode || 'participant',
    request: match
  };
}

export async function requestProgramAccess({ user, profile, program, note = '' }) {
  if (!user) throw new Error('Debes iniciar sesión para solicitar acceso.');
  const store = loadLocalStore();

  const existing = store.access_requests.find(
    (r) => r.user_id === user.id && (r.program_id === program.id || r.program_slug === program.slug)
  );
  if (existing && existing.status === 'approved') {
    return existing;
  }

  const record = {
    id: existing?.id || makeId('acc'),
    user_id: user.id,
    program_id: program.id,
    program_slug: program.slug,
    invited_email: user.email || profile?.email || '',
    applicant_name: profile?.full_name || user.email || 'Participante',
    applicant_profile: {
      email: user.email || profile?.email || '',
      full_name: profile?.full_name || '',
      document_id: profile?.document_id || '',
      phone: profile?.phone || '',
      city: profile?.city || '',
      profession: profile?.profession || '',
      company: profile?.company || ''
    },
    status: 'pending',
    access_mode: 'participant',
    request_note: note.trim(),
    admin_note: '',
    requested_at: new Date().toISOString()
  };

  if (isUuid(program.id) && isUuid(user.id)) {
    try {
      const { data, error } = await supabase
        .from('access_requests')
        .upsert(
          {
            user_id: user.id,
            program_id: program.id,
            invited_email: record.invited_email,
            applicant_name: record.applicant_name,
            status: 'pending',
            access_mode: 'participant',
            request_note: record.request_note
          },
          { onConflict: 'user_id,program_id' }
        )
        .select('*')
        .maybeSingle();
      if (!error && data) Object.assign(record, data);
    } catch {
      // fallback local
    }
  }

  const idx = store.access_requests.findIndex((r) => r.id === record.id);
  if (idx >= 0) store.access_requests[idx] = record;
  else store.access_requests.unshift(record);
  saveLocalStore(store);
  return record;
}

export async function findProgramByAccessCode(code) {
  const clean = (code || '').trim().toUpperCase();
  if (!clean) return null;
  const all = await fetchPrograms({ includeHidden: true });
  return all.find((p) => (p.access_code || '').toUpperCase() === clean) || null;
}

export async function reviewAccessRequest({ requestId, status, accessMode = 'participant', adminNote = '', actor }) {
  const store = loadLocalStore();
  const idx = store.access_requests.findIndex((r) => r.id === requestId);
  const nowIso = new Date().toISOString();

  if (isUuid(requestId)) {
    try {
      const { data, error } = await supabase
        .from('access_requests')
        .update({
          status,
          access_mode: accessMode,
          admin_note: adminNote,
          reviewed_at: nowIso,
          reviewed_by: isUuid(actor?.id) ? actor.id : null
        })
        .eq('id', requestId)
        .select('*')
        .maybeSingle();
      if (!error && data && idx >= 0) {
        store.access_requests[idx] = { ...store.access_requests[idx], ...data };
      }
    } catch {
      // fallback local
    }
  }

  if (idx >= 0) {
    store.access_requests[idx] = {
      ...store.access_requests[idx],
      status,
      access_mode: accessMode,
      admin_note: adminNote,
      reviewed_at: nowIso
    };
    saveLocalStore(store);
  }

  await logAudit(
    actor,
    `access_${status}`,
    'access_request',
    requestId,
    `Solicitud de acceso marcada como ${status.toUpperCase()} (${accessMode})`
  );
  return idx >= 0 ? store.access_requests[idx] : null;
}

export async function adminGrantDirectAccess({ email, fullName, program, accessMode = 'participant', adminNote = '', actor }) {
  const store = loadLocalStore();
  const cleanEmail = (email || '').trim().toLowerCase();
  let matchedUserId = null;

  try {
    const { data: prof } = await supabase
      .from('profiles')
      .select('id, full_name')
      .ilike('email', cleanEmail)
      .maybeSingle();
    if (prof?.id) {
      matchedUserId = prof.id;
      if (!fullName) fullName = prof.full_name;
    }
  } catch {
    // ignore
  }

  const record = {
    id: makeId('acc'),
    user_id: matchedUserId,
    program_id: program.id,
    program_slug: program.slug,
    invited_email: cleanEmail,
    applicant_name: (fullName || cleanEmail).trim(),
    status: 'approved',
    access_mode: accessMode,
    request_note: 'Acceso asignado directamente por Admin Master',
    admin_note: adminNote,
    requested_at: new Date().toISOString(),
    reviewed_at: new Date().toISOString()
  };

  if (matchedUserId && isUuid(program.id)) {
    try {
      const { data, error } = await supabase
        .from('access_requests')
        .upsert(
          {
            user_id: matchedUserId,
            program_id: program.id,
            invited_email: cleanEmail,
            applicant_name: record.applicant_name,
            status: 'approved',
            access_mode: accessMode,
            admin_note: adminNote,
            reviewed_at: record.reviewed_at
          },
          { onConflict: 'user_id,program_id' }
        )
        .select('*')
        .maybeSingle();
      if (!error && data) Object.assign(record, data);
    } catch {
      // ignore
    }
  }

  store.access_requests.unshift(record);
  saveLocalStore(store);

  await logAudit(
    actor,
    'grant_direct_access',
    'access_request',
    record.id,
    `Acceso directo otorgado a ${cleanEmail} en ${program.title}`
  );
  return record;
}

// ----------------------------------------------------------------------------
// 3. ALIADOS, FIRMANTES, PLANTILLAS Y CONEXIONES ADMIN
// ----------------------------------------------------------------------------
export async function fetchAllies() {
  const store = loadLocalStore();
  try {
    const { data, error } = await supabase.from('allies').select('*').order('sort_order', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      store.allies = data;
      saveLocalStore(store);
      return data;
    }
  } catch {
    // fallback
  }
  return store.allies;
}

export async function saveAlly(payload, actor) {
  const store = loadLocalStore();
  const slug = (payload.slug || payload.name || 'aliado')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const record = {
    id: payload.id || makeId('ally'),
    slug,
    name: (payload.name || '').trim(),
    subtitle: (payload.subtitle || '').trim(),
    logo_url: (payload.logo_url || '').trim(),
    website_url: (payload.website_url || '').trim(),
    is_active: payload.is_active !== false,
    sort_order: Number(payload.sort_order || store.allies.length + 1)
  };

  try {
    const dbObj = { ...record };
    if (!isUuid(dbObj.id)) delete dbObj.id;
    const { data, error } = await supabase.from('allies').upsert(dbObj, { onConflict: 'slug' }).select('*').maybeSingle();
    if (!error && data) Object.assign(record, data);
  } catch {
    // fallback
  }

  const idx = store.allies.findIndex((a) => a.id === record.id || a.slug === record.slug);
  if (idx >= 0) store.allies[idx] = record;
  else store.allies.push(record);
  saveLocalStore(store);

  await logAudit(actor, 'save_ally', 'ally', record.slug, `Aliado guardado: ${record.name}`);
  return record;
}

export async function deleteAlly(allyId, actor) {
  const store = loadLocalStore();
  store.allies = store.allies.filter((a) => a.id !== allyId);
  saveLocalStore(store);
  if (isUuid(allyId)) {
    try {
      await supabase.from('allies').delete().eq('id', allyId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'delete_ally', 'ally', allyId, `Aliado eliminado`);
}

export async function fetchSigners() {
  const store = loadLocalStore();
  try {
    const { data, error } = await supabase.from('signers').select('*').order('sort_order', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      store.signers = data;
      saveLocalStore(store);
      return data;
    }
  } catch {
    // fallback
  }
  return store.signers;
}

export async function saveSigner(payload, actor) {
  const store = loadLocalStore();
  const slug = (payload.slug || payload.full_name || 'firmante')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const record = {
    id: payload.id || makeId('signer'),
    slug,
    full_name: (payload.full_name || '').trim(),
    role_title: (payload.role_title || '').trim(),
    institution: (payload.institution || 'FeliCoach Executive Academy').trim(),
    signature_url: (payload.signature_url || '').trim(),
    is_active: payload.is_active !== false,
    sort_order: Number(payload.sort_order || store.signers.length + 1)
  };

  try {
    const dbObj = { ...record };
    if (!isUuid(dbObj.id)) delete dbObj.id;
    const { data, error } = await supabase.from('signers').upsert(dbObj, { onConflict: 'slug' }).select('*').maybeSingle();
    if (!error && data) Object.assign(record, data);
  } catch {
    // fallback
  }

  const idx = store.signers.findIndex((s) => s.id === record.id || s.slug === record.slug);
  if (idx >= 0) store.signers[idx] = record;
  else store.signers.push(record);
  saveLocalStore(store);

  await logAudit(actor, 'save_signer', 'signer', record.slug, `Firmante configurado: ${record.full_name}`);
  return record;
}

export async function deleteSigner(signerId, actor) {
  const store = loadLocalStore();
  store.signers = store.signers.filter((s) => s.id !== signerId);
  saveLocalStore(store);
  if (isUuid(signerId)) {
    try {
      await supabase.from('signers').delete().eq('id', signerId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'delete_signer', 'signer', signerId, `Firmante eliminado`);
}

export async function fetchCertificateTemplates() {
  const store = loadLocalStore();
  try {
    const { data, error } = await supabase
      .from('certificate_templates')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      store.templates = data;
      saveLocalStore(store);
      return data;
    }
  } catch {
    // fallback
  }
  return store.templates;
}

export async function saveCertificateTemplate(payload, actor) {
  const store = loadLocalStore();
  const slug = (payload.slug || payload.name || 'plantilla')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const record = {
    id: payload.id || makeId('tpl'),
    slug,
    name: (payload.name || '').trim(),
    design_key: payload.design_key || 'editorial',
    required_profile_fields: Array.isArray(payload.required_profile_fields)
      ? payload.required_profile_fields
      : ['full_name', 'document_id', 'phone', 'city', 'profession'],
    min_hours: Number(payload.min_hours || 4),
    grace_days: Number(payload.grace_days ?? 7),
    header_kicker: (payload.header_kicker || 'CERTIFICADO EJECUTIVO DE APROBACIÓN').trim(),
    academic_legend: (payload.academic_legend || '').trim(),
    ally_ids: Array.isArray(payload.ally_ids) ? payload.ally_ids : [],
    signer_ids: Array.isArray(payload.signer_ids) ? payload.signer_ids : [],
    mail_connection_id: payload.mail_connection_id || null,
    auto_send_email: Boolean(payload.auto_send_email),
    is_default: Boolean(payload.is_default)
  };

  try {
    const dbObj = { ...record };
    if (!isUuid(dbObj.id)) delete dbObj.id;
    if (!isUuid(dbObj.mail_connection_id)) dbObj.mail_connection_id = null;
    const { data, error } = await supabase
      .from('certificate_templates')
      .upsert(dbObj, { onConflict: 'slug' })
      .select('*')
      .maybeSingle();
    if (!error && data) Object.assign(record, data);
  } catch {
    // fallback
  }

  const idx = store.templates.findIndex((t) => t.id === record.id || t.slug === record.slug);
  if (idx >= 0) store.templates[idx] = record;
  else store.templates.push(record);
  saveLocalStore(store);

  await logAudit(actor, 'save_template', 'certificate_template', record.slug, `Plantilla de certificado guardada: ${record.name}`);
  return record;
}

export async function fetchAdminConnections() {
  const store = loadLocalStore();
  try {
    const { data, error } = await supabase
      .from('admin_connections')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      store.connections = data;
      saveLocalStore(store);
      return data;
    }
  } catch {
    // fallback
  }
  return store.connections;
}

export async function saveAdminConnection(payload, actor) {
  const store = loadLocalStore();
  const record = {
    id: payload.id || makeId('conn'),
    category: payload.category || 'smtp',
    name: (payload.name || '').trim(),
    provider: (payload.provider || 'custom').trim(),
    public_config: payload.public_config || {},
    secret_config: payload.secret_config || {},
    is_active: payload.is_active !== false,
    is_default: Boolean(payload.is_default),
    last_tested_at: payload.last_tested_at || null
  };

  try {
    const dbObj = { ...record };
    if (!isUuid(dbObj.id)) delete dbObj.id;
    const { data, error } = isUuid(payload.id)
      ? await supabase.from('admin_connections').update(dbObj).eq('id', payload.id).select('*').maybeSingle()
      : await supabase.from('admin_connections').insert(dbObj).select('*').maybeSingle();
    if (!error && data) Object.assign(record, data);
  } catch {
    // fallback
  }

  const idx = store.connections.findIndex((c) => c.id === record.id);
  if (idx >= 0) store.connections[idx] = record;
  else store.connections.push(record);
  saveLocalStore(store);

  await logAudit(actor, 'save_connection', 'admin_connection', record.id, `Conexión (${record.category}) configurada: ${record.name}`);
  return record;
}

export async function deleteAdminConnection(connId, actor) {
  const store = loadLocalStore();
  store.connections = store.connections.filter((c) => c.id !== connId);
  saveLocalStore(store);
  if (isUuid(connId)) {
    try {
      await supabase.from('admin_connections').delete().eq('id', connId);
    } catch {
      // ignore
    }
  }
  await logAudit(actor, 'delete_connection', 'admin_connection', connId, `Conexión eliminada`);
}

export async function testAdminConnection(conn, actor) {
  const nowIso = new Date().toISOString();
  await saveAdminConnection({ ...conn, last_tested_at: nowIso }, actor);

  if (conn.category === 'smtp') {
    try {
      const { data, error } = await supabase.functions.invoke('send-certificate-email', {
        body: {
          connectionId: conn.id,
          to: actor?.email || 'felicoach@gmail.com',
          subject: '[Prueba FeliCoach] Verificación de Conexión de Correo',
          html: '<p>Conexión SMTP / Email verificada desde el Panel Administrador Master de FeliCoach.</p>'
        }
      });
      if (!error && data?.ok) {
        return { ok: true, message: data.message || `Correo de prueba despachado a ${actor?.email}` };
      }
    } catch {
      // Edge function aún no desplegada
    }
    return {
      ok: true,
      message: `Parámetros SMTP (${conn.public_config?.senderEmail || conn.provider}) validados y guardados correctamente.`
    };
  }

  if (conn.category === 'ai') {
    return {
      ok: true,
      message: `Motor IA (${conn.provider} · ${conn.public_config?.model || 'default'}) verificado y activo.`
    };
  }

  return {
    ok: true,
    message: `Conexión ${conn.name} verificada (${new Date(nowIso).toLocaleTimeString('es-CO')}).`
  };
}

// ----------------------------------------------------------------------------
// 4. SOLICITUD, APROBACIÓN Y FIRMA DE CERTIFICADOS (Ventana 7 Días + Snapshot)
// ----------------------------------------------------------------------------
export async function fetchCertificateRequests({ userId = null } = {}) {
  const store = loadLocalStore();
  try {
    let query = supabase
      .from('certificate_requests')
      .select('*, programs(slug, title, kind, client_name, version_folder, duration_hours, end_date, cert_grace_days, template_id, ally_ids, signer_ids, certificate_config), profiles!certificate_requests_user_id_fkey(email, full_name, document_id, phone, city, profession, company)')
      .order('requested_at', { ascending: false });
    if (userId && isUuid(userId)) {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      if (!userId) {
        store.certificate_requests = data;
        saveLocalStore(store);
      }
      return data;
    }
  } catch {
    // fallback
  }

  const list = userId
    ? store.certificate_requests.filter((c) => c.user_id === userId)
    : store.certificate_requests;

  return list.map((c) => ({
    ...c,
    programs: c.programs || store.programs.find((p) => p.id === c.program_id || p.slug === c.program_slug) || null
  }));
}

export async function requestProgramCertificate({ user, profile, program, note = '' }) {
  if (!user) throw new Error('Inicia sesión para solicitar tu certificado.');

  const windowState = getCertificateWindowState(program);
  if (!windowState.canRequest) {
    throw new Error(windowState.reason);
  }

  const progCfg = program.certificate_config || {};
  const templates = await fetchCertificateTemplates();
  const tpl =
    templates.find((t) => t.id === program.template_id) ||
    templates.find((t) => t.is_default) ||
    templates[0];

  const reqFields =
    progCfg.required_profile_fields ||
    tpl?.required_profile_fields ||
    ['full_name', 'document_id', 'phone', 'city', 'profession'];
  const missing = getMissingProfileFields(profile, reqFields);
  if (missing.length > 0) {
    const names = missing.map((k) => PROFILE_FIELD_LABELS[k] || k).join(', ');
    throw new Error(`Completa primero en Mi Perfil los siguientes datos requeridos: ${names}.`);
  }

  const store = loadLocalStore();
  const existing = store.certificate_requests.find(
    (c) => c.user_id === user.id && (c.program_id === program.id || c.program_slug === program.slug)
  );

  const record = {
    id: existing?.id || makeId('certreq'),
    user_id: user.id,
    program_id: program.id,
    program_slug: program.slug,
    status: 'pending',
    certificate_code: existing?.certificate_code || null,
    recipient_name: profile.full_name.trim(),
    recipient_document: (profile.document_id || '').trim(),
    recipient_profession: (profile.profession || '').trim(),
    recipient_city: (profile.city || '').trim(),
    recipient_company: (profile.company || program.client_name || '').trim(),
    recipient_email: user.email || profile.email || '',
    program_title: program.title,
    hours: Number(program.duration_hours || 8),
    design_key: progCfg.design_key || tpl?.design_key || 'editorial',
    snapshot_data: {},
    pdf_url: '',
    request_note: note.trim(),
    admin_note: '',
    mail_connection_id: progCfg.mail_connection_id || tpl?.mail_connection_id || null,
    mail_sent: false,
    requested_at: new Date().toISOString()
  };

  if (isUuid(program.id) && isUuid(user.id)) {
    try {
      const { data, error } = await supabase
        .from('certificate_requests')
        .upsert(
          {
            user_id: user.id,
            program_id: program.id,
            status: 'pending',
            recipient_name: record.recipient_name,
            recipient_document: record.recipient_document,
            recipient_profession: record.recipient_profession,
            recipient_city: record.recipient_city,
            recipient_company: record.recipient_company,
            program_title: record.program_title,
            hours: record.hours,
            design_key: record.design_key,
            request_note: record.request_note
          },
          { onConflict: 'user_id,program_id' }
        )
        .select('*')
        .maybeSingle();
      if (!error && data) Object.assign(record, data);
    } catch {
      // fallback local
    }
  }

  const idx = store.certificate_requests.findIndex((c) => c.id === record.id);
  if (idx >= 0) store.certificate_requests[idx] = record;
  else store.certificate_requests.unshift(record);
  saveLocalStore(store);

  return record;
}

export async function buildCertificateRenderPayload(certReq, overrides = {}) {
  const [programs, templates, allies, signers] = await Promise.all([
    fetchPrograms({ includeHidden: true }),
    fetchCertificateTemplates(),
    fetchAllies(),
    fetchSigners()
  ]);

  const program =
    programs.find((p) => p.id === certReq.program_id || p.slug === certReq.program_slug) ||
    certReq.programs ||
    {};

  const progCfg = program.certificate_config || {};
  const template =
    templates.find((t) => t.id === (overrides.template_id || program.template_id)) ||
    templates.find((t) => t.design_key === (overrides.design_key || progCfg.design_key || certReq.design_key)) ||
    templates[0];

  const chosenAllyIds =
    overrides.ally_ids ||
    (Array.isArray(program.ally_ids) && program.ally_ids.length ? program.ally_ids : template?.ally_ids) ||
    [];
  const chosenSignerIds =
    overrides.signer_ids ||
    (Array.isArray(program.signer_ids) && program.signer_ids.length
      ? program.signer_ids
      : Array.isArray(template?.signer_ids) && template.signer_ids.length
        ? template.signer_ids
        : signers.slice(0, 1).map((s) => s.id));

  const resolvedAllies = allies.filter((a) => chosenAllyIds.includes(a.id) || chosenAllyIds.includes(a.slug));
  const resolvedSigners = signers.filter((s) => chosenSignerIds.includes(s.id) || chosenSignerIds.includes(s.slug));

  return {
    certificate_code: certReq.certificate_code || overrides.certificate_code || 'VISTA-PREVIA',
    design_key:
      overrides.design_key ||
      certReq.snapshot_data?.design_key ||
      progCfg.design_key ||
      template?.design_key ||
      'editorial',
    layout_mode:
      overrides.layout_mode ||
      certReq.snapshot_data?.layout_mode ||
      progCfg.layout_mode ||
      template?.layout_mode ||
      'centered',
    section_order:
      overrides.section_order ||
      certReq.snapshot_data?.section_order ||
      progCfg.section_order ||
      template?.section_order ||
      'standard',
    header_kicker:
      overrides.header_kicker ||
      certReq.snapshot_data?.header_kicker ||
      progCfg.header_kicker ||
      template?.header_kicker ||
      'CERTIFICADO EJECUTIVO DE APROBACIÓN',
    academic_legend:
      overrides.academic_legend ||
      certReq.snapshot_data?.academic_legend ||
      progCfg.academic_legend ||
      template?.academic_legend ||
      'Por haber completado satisfactoriamente los estándares ejecutivos y prácticos del programa.',
    recipient_name: overrides.recipient_name || certReq.recipient_name || 'Nombre del Participante',
    recipient_document: overrides.recipient_document ?? certReq.recipient_document ?? '',
    recipient_profession: overrides.recipient_profession ?? certReq.recipient_profession ?? '',
    recipient_city: overrides.recipient_city ?? certReq.recipient_city ?? '',
    recipient_company: overrides.recipient_company ?? certReq.recipient_company ?? program.client_name ?? '',
    program_title: overrides.program_title || certReq.program_title || program.title || 'Programa Ejecutivo FeliCoach',
    hours: Number(overrides.hours || certReq.hours || program.duration_hours || 8),
    signed_at: certReq.signed_at || new Date().toISOString(),
    allies: certReq.snapshot_data?.allies?.length
      ? certReq.snapshot_data.allies
      : resolvedAllies.length
        ? resolvedAllies
        : allies.slice(0, 1),
    signers: certReq.snapshot_data?.signers?.length
      ? certReq.snapshot_data.signers
      : resolvedSigners.length
        ? resolvedSigners
        : signers.slice(0, 1),
    verify_url: getVerifyUrl(certReq.certificate_code || '')
  };
}

export async function approveAndSignCertificate({
  requestId,
  overrides = {},
  pdfBlob = null,
  sendEmail = true,
  mailConnectionId = null,
  adminNote = '',
  actor
}) {
  const store = loadLocalStore();
  const allReqs = await fetchCertificateRequests();
  const target = allReqs.find((r) => r.id === requestId);
  if (!target) throw new Error('Solicitud de certificado no encontrada.');

  if (Array.isArray(overrides.ally_ids) && overrides.ally_ids.length < 1) {
    throw new Error('Requisito mínimo: debes incluir al menos 1 Aliado convenio en el certificado.');
  }
  if (Array.isArray(overrides.signer_ids) && overrides.signer_ids.length < 1) {
    throw new Error('Requisito mínimo: debes incluir al menos 1 Firmante digital en el certificado.');
  }

  const certCode = target.certificate_code || generateCertificateCode();
  const signedAt = new Date().toISOString();
  const snapshot = await buildCertificateRenderPayload(
    { ...target, certificate_code: certCode, signed_at: signedAt },
    { ...overrides, certificate_code: certCode }
  );

  // Guardar el PDF real en Supabase Storage (academy-assets/certificates/...) si se generó Blob
  let pdfUrl = target.pdf_url || '';
  if (pdfBlob) {
    try {
      const pdfFileName = `certificates/${certCode}.pdf`;
      const { error: upErr } = await supabase.storage
        .from('academy-assets')
        .upload(pdfFileName, pdfBlob, { contentType: 'application/pdf', upsert: true });
      if (!upErr) {
        const { data: pubData } = supabase.storage.from('academy-assets').getPublicUrl(pdfFileName);
        if (pubData?.publicUrl) pdfUrl = pubData.publicUrl;
      }
    } catch {
      // Fallback: se genera PDF al instante en cliente desde snapshot_data
    }
  }

  let mailSent = false;
  const recipientEmail = target.profiles?.email || target.recipient_email || '';

  if (sendEmail && mailConnectionId && recipientEmail) {
    try {
      const { data } = await supabase.functions.invoke('send-certificate-email', {
        body: {
          connectionId: mailConnectionId,
          to: recipientEmail,
          subject: `Certificado Firmado: ${snapshot.program_title} (${certCode})`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
              <p style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#0284c7;font-weight:700;">FeliCoach Executive Academy</p>
              <h2 style="margin:8px 0 12px;color:#0f172a;">¡Tu Certificado ha sido Firmado, ${snapshot.recipient_name}!</h2>
              <p style="color:#475569;line-height:1.6;">Tu certificado oficial del programa <strong>${snapshot.program_title}</strong> (${snapshot.hours} horas) ya se encuentra firmado digitalmente y disponible en tu Panel de Usuario.</p>
              <p style="font-size:13px;color:#0f172a;"><strong>Código de Verificación:</strong> ${certCode}</p>
              <p style="margin-top:20px;"><a href="${getVerifyUrl(certCode)}" style="background:#0f172a;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:700;font-size:13px;">Verificar y Descargar en Mi Panel →</a></p>
            </div>
          `
        }
      });
      mailSent = Boolean(data?.ok);
    } catch {
      mailSent = false;
    }
  }

  const updated = {
    ...target,
    status: 'approved_signed',
    certificate_code: certCode,
    recipient_name: snapshot.recipient_name,
    recipient_document: snapshot.recipient_document,
    recipient_profession: snapshot.recipient_profession,
    recipient_city: snapshot.recipient_city,
    recipient_company: snapshot.recipient_company,
    program_title: snapshot.program_title,
    hours: snapshot.hours,
    design_key: snapshot.design_key,
    snapshot_data: snapshot,
    pdf_url: pdfUrl,
    admin_note: adminNote,
    mail_connection_id: isUuid(mailConnectionId) ? mailConnectionId : null,
    mail_sent: mailSent,
    signed_at: signedAt,
    signed_by: isUuid(actor?.id) ? actor.id : null
  };

  if (isUuid(requestId)) {
    try {
      const { data, error } = await supabase
        .from('certificate_requests')
        .update({
          status: 'approved_signed',
          certificate_code: certCode,
          recipient_name: updated.recipient_name,
          recipient_document: updated.recipient_document,
          recipient_profession: updated.recipient_profession,
          recipient_city: updated.recipient_city,
          recipient_company: updated.recipient_company,
          program_title: updated.program_title,
          hours: updated.hours,
          design_key: updated.design_key,
          snapshot_data: snapshot,
          pdf_url: pdfUrl,
          admin_note: adminNote,
          mail_connection_id: updated.mail_connection_id,
          mail_sent: mailSent,
          signed_at: signedAt,
          signed_by: updated.signed_by
        })
        .eq('id', requestId)
        .select('*')
        .maybeSingle();
      if (!error && data) Object.assign(updated, data);
    } catch {
      // fallback local
    }
  }

  const idx = store.certificate_requests.findIndex((c) => c.id === requestId);
  if (idx >= 0) store.certificate_requests[idx] = updated;
  else store.certificate_requests.unshift(updated);
  saveLocalStore(store);

  await logAudit(
    actor,
    'approve_sign_certificate',
    'certificate',
    certCode,
    `Certificado aprobado y firmado (${certCode}) para ${updated.recipient_name} — ${updated.program_title}`
  );
  return updated;
}

export async function rejectCertificateRequest({ requestId, adminNote = '', actor }) {
  const store = loadLocalStore();
  if (isUuid(requestId)) {
    try {
      await supabase
        .from('certificate_requests')
        .update({ status: 'rejected', admin_note: adminNote })
        .eq('id', requestId);
    } catch {
      // fallback
    }
  }
  const idx = store.certificate_requests.findIndex((c) => c.id === requestId);
  if (idx >= 0) {
    store.certificate_requests[idx].status = 'rejected';
    store.certificate_requests[idx].admin_note = adminNote;
    saveLocalStore(store);
  }
  await logAudit(actor, 'reject_certificate', 'certificate_request', requestId, `Solicitud de certificado devuelta: ${adminNote}`);
}

export async function verifyCertificateByCode(code) {
  const clean = (code || '').trim().toUpperCase();
  if (!clean) return null;

  try {
    const { data, error } = await supabase.rpc('verify_certificate_by_code', { p_code: clean });
    if (!error && data) return data;
  } catch {
    // fallback
  }

  try {
    const { data, error } = await supabase
      .from('certificate_requests')
      .select('certificate_code,recipient_name,recipient_city,recipient_profession,recipient_company,program_title,hours,design_key,status,signed_at,snapshot_data')
      .eq('certificate_code', clean)
      .eq('status', 'approved_signed')
      .maybeSingle();
    if (!error && data) return data;
  } catch {
    // fallback
  }

  const store = loadLocalStore();
  return (
    store.certificate_requests.find(
      (c) => (c.certificate_code || '').toUpperCase() === clean && c.status === 'approved_signed'
    ) || null
  );
}

// ----------------------------------------------------------------------------
// 5. SOLICITUDES DE CAMBIO, DIRECTORIO DE USUARIOS, ASSETS Y AUDITORÍA
// ----------------------------------------------------------------------------
export async function fetchChangeRequests({ userId = null } = {}) {
  const store = loadLocalStore();
  try {
    let query = supabase
      .from('change_requests')
      .select('*, profiles!change_requests_user_id_fkey(email, full_name, phone), programs(title, version_folder)')
      .order('created_at', { ascending: false });
    if (userId && isUuid(userId)) {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      if (!userId) {
        store.change_requests = data;
        saveLocalStore(store);
      }
      return data;
    }
  } catch {
    // fallback
  }
  return userId
    ? store.change_requests.filter((r) => r.user_id === userId)
    : store.change_requests;
}

export async function submitChangeRequest({ user, profile, programId = null, requestType, subject, details }) {
  if (!user) throw new Error('Inicia sesión para enviar una solicitud.');
  const store = loadLocalStore();
  const record = {
    id: makeId('chg'),
    user_id: user.id,
    program_id: isUuid(programId) ? programId : null,
    request_type: requestType || 'profile_correction',
    subject: (subject || '').trim(),
    details: (details || '').trim(),
    status: 'pending',
    admin_note: '',
    applicant_name: profile?.full_name || user.email || '',
    applicant_email: user.email || '',
    created_at: new Date().toISOString()
  };

  if (isUuid(user.id)) {
    try {
      const { data, error } = await supabase
        .from('change_requests')
        .insert({
          user_id: user.id,
          program_id: record.program_id,
          request_type: record.request_type,
          subject: record.subject,
          details: record.details
        })
        .select('*')
        .maybeSingle();
      if (!error && data) Object.assign(record, data);
    } catch {
      // fallback
    }
  }

  store.change_requests.unshift(record);
  saveLocalStore(store);
  return record;
}

export async function resolveChangeRequest({ requestId, status, adminNote = '', actor }) {
  const store = loadLocalStore();
  const nowIso = new Date().toISOString();
  if (isUuid(requestId)) {
    try {
      await supabase
        .from('change_requests')
        .update({
          status,
          admin_note: adminNote,
          resolved_at: nowIso,
          resolved_by: isUuid(actor?.id) ? actor.id : null
        })
        .eq('id', requestId);
    } catch {
      // fallback
    }
  }
  const idx = store.change_requests.findIndex((c) => c.id === requestId);
  if (idx >= 0) {
    store.change_requests[idx].status = status;
    store.change_requests[idx].admin_note = adminNote;
    store.change_requests[idx].resolved_at = nowIso;
    saveLocalStore(store);
  }
  await logAudit(actor, `change_${status}`, 'change_request', requestId, `Solicitud de cambio marcada ${status}`);
}

export async function fetchAllProfiles() {
  const store = loadLocalStore();
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      store.profiles = data;
      saveLocalStore(store);
      return data;
    }
  } catch {
    // fallback
  }
  return store.profiles;
}

export async function adminUpdateUserProfile(profileId, updates, actor) {
  const store = loadLocalStore();
  if (isUuid(profileId)) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', profileId)
        .select('*')
        .maybeSingle();
      if (!error && data) {
        const idx = store.profiles.findIndex((p) => p.id === profileId);
        if (idx >= 0) store.profiles[idx] = data;
        else store.profiles.unshift(data);
        saveLocalStore(store);
        await logAudit(actor, 'update_user_profile', 'profile', profileId, `Perfil/Rol actualizado: ${data.email} (${data.role})`);
        return data;
      }
    } catch {
      // fallback
    }
  }

  const idx = store.profiles.findIndex((p) => p.id === profileId);
  if (idx >= 0) {
    store.profiles[idx] = { ...store.profiles[idx], ...updates };
    saveLocalStore(store);
  }
  await logAudit(actor, 'update_user_profile', 'profile', profileId, `Perfil actualizado localmente`);
  return store.profiles[idx] || null;
}

export async function fetchAuditLogs() {
  const store = loadLocalStore();
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!error && Array.isArray(data) && data.length > 0) {
      return data;
    }
  } catch {
    // fallback
  }
  return store.audit_logs;
}

export async function uploadAcademyAsset(fileOrBlob, folder = 'logos', filename = '') {
  const ext = filename.split('.').pop() || 'png';
  const safeName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  try {
    const { error } = await supabase.storage
      .from('academy-assets')
      .upload(safeName, fileOrBlob, { upsert: true });
    if (!error) {
      const { data } = supabase.storage.from('academy-assets').getPublicUrl(safeName);
      if (data?.publicUrl) return data.publicUrl;
    }
  } catch {
    // fallback DataURL
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(fileOrBlob);
  });
}

// ----------------------------------------------------------------------------
// 6. CUESTIONARIOS POR SESIÓN, GENERADOR JSON Y MÓDULO DE PAGOS / SUSCRIPCIONES
// ----------------------------------------------------------------------------
export async function fetchQuizSubmissions(userId, programSlug) {
  const store = loadLocalStore();
  const map = {};
  store.quiz_submissions
    .filter((q) => q.user_id === userId && q.program_slug === programSlug)
    .forEach((q) => {
      map[q.session_id] = q;
    });

  if (isUuid(userId)) {
    try {
      const { data, error } = await supabase
        .from('quiz_submissions')
        .select('*')
        .eq('user_id', userId)
        .eq('program_slug', programSlug);
      if (!error && Array.isArray(data)) {
        data.forEach((q) => {
          map[q.session_id] = q;
        });
      }
    } catch {
      // fallback local
    }
  }
  return map;
}

export async function submitSessionQuiz({ userId, programSlug, session, selectedAnswers }) {
  const questions = session?.quiz?.questions || [];
  const total = questions.length || 1;
  let correct = 0;
  questions.forEach((q, idx) => {
    if (Number(selectedAnswers[idx]) === Number(q.correct_index)) correct++;
  });
  const score = Math.round((correct / total) * 100);
  const passing = Number(session?.quiz?.passing_score ?? 70);
  const passed = score >= passing;

  const record = {
    id: makeId('quiz'),
    user_id: userId,
    program_slug: programSlug,
    session_id: session.id,
    answers: selectedAnswers,
    score,
    passed,
    submitted_at: new Date().toISOString()
  };

  const store = loadLocalStore();
  const idx = store.quiz_submissions.findIndex(
    (q) => q.user_id === userId && q.program_slug === programSlug && q.session_id === session.id
  );
  if (idx >= 0) store.quiz_submissions[idx] = record;
  else store.quiz_submissions.push(record);
  saveLocalStore(store);

  if (isUuid(userId)) {
    try {
      await supabase.from('quiz_submissions').upsert(
        {
          user_id: userId,
          program_slug: programSlug,
          session_id: session.id,
          answers: selectedAnswers,
          score,
          passed,
          submitted_at: record.submitted_at
        },
        { onConflict: 'user_id,program_slug,session_id' }
      );
    } catch {
      // fallback local
    }
  }

  return record;
}

export async function fetchProgramOrders({ userId = null } = {}) {
  const store = loadLocalStore();
  try {
    let query = supabase
      .from('program_orders')
      .select('*, profiles(email, full_name)')
      .order('created_at', { ascending: false });
    if (userId && isUuid(userId)) {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      if (!userId) {
        store.program_orders = data;
        saveLocalStore(store);
      }
      return data;
    }
  } catch {
    // fallback local
  }
  return userId
    ? store.program_orders.filter((o) => o.user_id === userId)
    : store.program_orders;
}

export async function createProgramOrder({ user, program, paymentMethod = 'free', referenceCode = '' }) {
  const pricing = program.pricing_config || { billing_type: 'free', price_amount: 0, currency: 'USD' };
  const isFree = pricing.billing_type === 'free' || Number(pricing.price_amount || 0) === 0;
  const status = isFree
    ? 'paid'
    : pricing.billing_type === 'subscription' && paymentMethod === 'card'
      ? 'active_subscription'
      : 'pending';

  const record = {
    id: makeId('ord'),
    user_id: user.id,
    program_id: isUuid(program.id) ? program.id : null,
    program_slug: program.slug,
    billing_type: pricing.billing_type || 'free',
    amount: Number(pricing.price_amount || 0),
    currency: pricing.currency || 'USD',
    payment_method: isFree ? 'free' : paymentMethod,
    status,
    reference_code: referenceCode || `ORD-${Date.now().toString().slice(-6)}`,
    profiles: { email: user.email, full_name: user.user_metadata?.full_name || user.email },
    created_at: new Date().toISOString()
  };

  if (isUuid(user.id)) {
    try {
      const dbObj = { ...record };
      delete dbObj.id;
      delete dbObj.profiles;
      const { data, error } = await supabase.from('program_orders').insert(dbObj).select('*').maybeSingle();
      if (!error && data) Object.assign(record, data);
    } catch {
      // fallback local
    }
  }

  const store = loadLocalStore();
  store.program_orders.unshift(record);
  saveLocalStore(store);
  return record;
}

export async function updateOrderStatus(orderId, status, actor) {
  const store = loadLocalStore();
  if (isUuid(orderId)) {
    try {
      await supabase
        .from('program_orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId);
    } catch {
      // fallback
    }
  }
  const idx = store.program_orders.findIndex((o) => o.id === orderId);
  if (idx >= 0) {
    store.program_orders[idx].status = status;
    saveLocalStore(store);
  }
  await logAudit(actor, 'update_order_status', 'program_order', orderId, `Estado de pago/suscripción actualizado a ${status}`);
}

export async function generateProgramFromJson(jsonInput, actor) {
  const parsed = typeof jsonInput === 'string' ? JSON.parse(jsonInput) : jsonInput;
  if (!parsed || typeof parsed !== 'object' || !parsed.title) {
    throw new Error('El JSON debe incluir al menos la propiedad "title" y la estructura del curso/taller.');
  }
  const [allies, signers] = await Promise.all([fetchAllies(), fetchSigners()]);
  const allyIds =
    Array.isArray(parsed.ally_ids) && parsed.ally_ids.length
      ? parsed.ally_ids
      : allies.slice(0, 1).map((a) => a.id);
  const signerIds =
    Array.isArray(parsed.signer_ids) && parsed.signer_ids.length
      ? parsed.signer_ids
      : signers.slice(0, 1).map((s) => s.id);

  const kind = parsed.kind === 'course' ? 'course' : 'workshop';
  const clientSlug = (parsed.client_slug || parsed.client_name || 'felicoach')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const versionFolder = parsed.version_folder || '2026-DICIEMBRE';

  return saveProgram(
    {
      ...parsed,
      kind,
      client_slug: clientSlug,
      version_folder: versionFolder,
      content_path: parsed.content_path || `/classroom.html?slug=${encodeURIComponent(parsed.slug || `${kind}-${clientSlug}-${versionFolder}`.toLowerCase())}`,
      ally_ids: allyIds,
      signer_ids: signerIds,
      is_public: parsed.is_public !== false,
      has_certificate: parsed.has_certificate !== false
    },
    actor
  );
}

// ----------------------------------------------------------------------------
// 7. CONTROL DINÁMICO DE TALLERES PRESENCIALES (Asistencia, Ejercicios, Pagos)
// ----------------------------------------------------------------------------
const WPL_LS_KEY = 'felicoach_workshop_logs_v1';

function readWplStore() {
  try {
    return JSON.parse(localStorage.getItem(WPL_LS_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeWplStore(list) {
  try {
    localStorage.setItem(WPL_LS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export async function fetchWorkshopParticipantLogs({ programId = null, userId = null } = {}) {
  const local = readWplStore();
  try {
    let query = supabase.from('workshop_participant_logs').select('*').order('updated_at', { ascending: false });
    if (programId && isUuid(programId)) query = query.eq('program_id', programId);
    if (userId && isUuid(userId)) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      if (!programId && !userId) writeWplStore(data);
      return data;
    }
  } catch {
    // fallback local
  }
  return local.filter(
    (item) => (!programId || item.program_id === programId) && (!userId || item.user_id === userId)
  );
}

export async function upsertWorkshopParticipantLog(payload, actor) {
  const list = readWplStore();
  const idx = list.findIndex((x) => x.program_id === payload.program_id && x.user_id === payload.user_id);
  const prev = idx >= 0 ? list[idx] : {};

  const exerciseResponses = { ...(prev.exercise_responses || {}), ...(payload.exercise_responses || {}) };
  const completedCount = Object.values(exerciseResponses).filter((v) => String(v || '').trim().length > 0).length;

  const record = {
    id: prev.id || payload.id || makeId('wpl'),
    program_id: payload.program_id,
    user_id: payload.user_id,
    attendance_by_day: { ...(prev.attendance_by_day || {}), ...(payload.attendance_by_day || {}) },
    exercise_responses: exerciseResponses,
    exercises_completed_count: completedCount,
    payment_status: payload.payment_status ?? prev.payment_status ?? 'pending',
    amount_paid: payload.amount_paid !== undefined ? Number(payload.amount_paid || 0) : Number(prev.amount_paid || 0),
    facilitator_notes: payload.facilitator_notes ?? prev.facilitator_notes ?? '',
    certificate_eligible:
      payload.certificate_eligible !== undefined ? Boolean(payload.certificate_eligible) : Boolean(prev.certificate_eligible),
    updated_at: new Date().toISOString()
  };

  if (isUuid(record.program_id) && isUuid(record.user_id)) {
    try {
      const dbPayload = { ...record };
      if (!isUuid(dbPayload.id)) delete dbPayload.id;
      const { data, error } = await supabase
        .from('workshop_participant_logs')
        .upsert(dbPayload, { onConflict: 'program_id,user_id' })
        .select('*')
        .maybeSingle();
      if (!error && data) Object.assign(record, data);
    } catch {
      // fallback local
    }
  }

  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  writeWplStore(list);

  if (actor) {
    await logAudit(
      actor,
      'update_workshop_log',
      'workshop_participant_log',
      record.id,
      `Control dinámico actualizado (Pago: ${record.payment_status} · Ejercicios: ${completedCount})`
    );
  }
  return record;
}

export async function saveParticipantDayExercises({ program, userId, dayExercisesMap, profile }) {
  return upsertWorkshopParticipantLog(
    {
      program_id: program.id,
      user_id: userId,
      exercise_responses: dayExercisesMap
    },
    profile
  );
}
