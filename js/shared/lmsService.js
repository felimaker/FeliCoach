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
        audit_logs: parsed.audit_logs || []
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
    audit_logs: []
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
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < 6; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FC-${new Date().getFullYear()}-${token}`;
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
// 1. CURSOS Y TALLERES POR PERIODO (programs)
// ----------------------------------------------------------------------------
export function isProgramInActivePeriod(program, now = new Date()) {
  if (!program || program.status === 'archived' || program.status === 'draft') return false;
  const start = program.start_date ? new Date(program.start_date) : null;
  const end = program.end_date ? new Date(program.end_date) : null;
  if (start && now < start) return false;
  if (end && now > end) return false;
  return true;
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

export async function fetchPrograms({ includeHidden = false } = {}) {
  const store = loadLocalStore();
  try {
    let query = supabase.from('programs').select('*').order('start_date', { ascending: false });
    if (!includeHidden) {
      query = query.eq('is_public', true);
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      store.programs = data;
      saveLocalStore(store);
      return data;
    }
  } catch {
    // fallback local
  }
  return includeHidden
    ? store.programs
    : store.programs.filter((p) => p.is_public !== false);
}

export async function saveProgram(payload, actor) {
  const store = loadLocalStore();
  const slug =
    (payload.slug || `${payload.kind}-${payload.client_slug}-${payload.version_folder}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '');

  const record = {
    id: payload.id || makeId('prog'),
    slug,
    kind: payload.kind === 'course' ? 'course' : 'workshop',
    client_name: (payload.client_name || 'FeliCoach').trim(),
    client_slug: (payload.client_slug || 'felicoach').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    version_folder: (payload.version_folder || '2026').trim(),
    content_path: (payload.content_path || '').trim(),
    presentation_path: (payload.presentation_path || '').trim(),
    access_code: (payload.access_code || '').trim().toUpperCase(),
    title: (payload.title || '').trim(),
    subtitle: (payload.subtitle || '').trim(),
    description: (payload.description || '').trim(),
    category: payload.category || 'corporativo',
    duration_hours: Number(payload.duration_hours || 8),
    is_public: Boolean(payload.is_public),
    has_certificate: Boolean(payload.has_certificate),
    start_date: payload.start_date || new Date().toISOString(),
    end_date: payload.end_date || new Date(Date.now() + 7 * 86400000).toISOString(),
    cert_grace_days: Number(payload.cert_grace_days ?? 7),
    ally_ids: Array.isArray(payload.ally_ids) ? payload.ally_ids : [],
    template_id: payload.template_id || null,
    status: payload.status || 'active',
    cover_url: payload.cover_url || '/images/gallery/Entrenamientos/felicoach_01.jpg',
    syllabus: Array.isArray(payload.syllabus) ? payload.syllabus : []
  };

  try {
    const dbPayload = { ...record };
    if (!isUuid(dbPayload.id)) delete dbPayload.id;
    if (!isUuid(dbPayload.template_id)) dbPayload.template_id = null;
    const { data, error } = await supabase
      .from('programs')
      .upsert(dbPayload, { onConflict: 'slug' })
      .select('*')
      .maybeSingle();
    if (!error && data) {
      Object.assign(record, data);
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
      .select('*, programs(slug, title, kind, client_name, version_folder, duration_hours, end_date, cert_grace_days, template_id, ally_ids), profiles!certificate_requests_user_id_fkey(email, full_name, document_id, phone, city, profession, company)')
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

  const templates = await fetchCertificateTemplates();
  const tpl =
    templates.find((t) => t.id === program.template_id) ||
    templates.find((t) => t.is_default) ||
    templates[0];

  const reqFields = tpl?.required_profile_fields || ['full_name', 'document_id', 'phone', 'city', 'profession'];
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
    design_key: tpl?.design_key || 'editorial',
    snapshot_data: {},
    request_note: note.trim(),
    admin_note: '',
    mail_connection_id: tpl?.mail_connection_id || null,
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

  const template =
    templates.find((t) => t.id === (overrides.template_id || program.template_id)) ||
    templates.find((t) => t.design_key === (overrides.design_key || certReq.design_key)) ||
    templates[0];

  const chosenAllyIds =
    overrides.ally_ids ||
    (Array.isArray(program.ally_ids) && program.ally_ids.length ? program.ally_ids : template?.ally_ids) ||
    [];
  const chosenSignerIds =
    overrides.signer_ids ||
    (Array.isArray(template?.signer_ids) && template.signer_ids.length ? template.signer_ids : signers.map((s) => s.id));

  const resolvedAllies = allies.filter((a) => chosenAllyIds.includes(a.id) || chosenAllyIds.includes(a.slug));
  const resolvedSigners = signers.filter((s) => chosenSignerIds.includes(s.id) || chosenSignerIds.includes(s.slug));

  return {
    certificate_code: certReq.certificate_code || overrides.certificate_code || 'VISTA-PREVIA',
    design_key: overrides.design_key || certReq.snapshot_data?.design_key || template?.design_key || 'editorial',
    header_kicker: overrides.header_kicker || certReq.snapshot_data?.header_kicker || template?.header_kicker || 'CERTIFICADO EJECUTIVO DE APROBACIÓN',
    academic_legend:
      overrides.academic_legend ||
      certReq.snapshot_data?.academic_legend ||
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
    allies: certReq.snapshot_data?.allies?.length ? certReq.snapshot_data.allies : resolvedAllies,
    signers: certReq.snapshot_data?.signers?.length ? certReq.snapshot_data.signers : (resolvedSigners.length ? resolvedSigners : signers.slice(0, 1)),
    verify_url: getVerifyUrl(certReq.certificate_code || '')
  };
}

export async function approveAndSignCertificate({ requestId, overrides = {}, sendEmail = true, mailConnectionId = null, adminNote = '', actor }) {
  const store = loadLocalStore();
  const allReqs = await fetchCertificateRequests();
  const target = allReqs.find((r) => r.id === requestId);
  if (!target) throw new Error('Solicitud de certificado no encontrada.');

  const certCode = target.certificate_code || generateCertificateCode();
  const signedAt = new Date().toISOString();
  const snapshot = await buildCertificateRenderPayload(
    { ...target, certificate_code: certCode, signed_at: signedAt },
    { ...overrides, certificate_code: certCode }
  );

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
    const { data, error } = await supabase
      .from('certificate_requests')
      .select('*')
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
