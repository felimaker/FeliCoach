// ============================================================================
// FeliCoach Academy · Servicio de Cursos, Progreso y Suscripciones
// ============================================================================
import { supabase } from './supabaseClient.js';
import { DEFAULT_COURSES } from './catalogData.js';

const LOCAL_ENROLL_KEY = 'felicoach_enrollments_v1';
const LOCAL_SUB_KEY = 'felicoach_subscription_v1';

function readLocalEnrollments(userId) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_ENROLL_KEY) || '{}');
    return all[userId] || {};
  } catch {
    return {};
  }
}

function writeLocalEnrollment(userId, slug, record) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_ENROLL_KEY) || '{}');
    all[userId] = all[userId] || {};
    all[userId][slug] = record;
    localStorage.setItem(LOCAL_ENROLL_KEY, JSON.stringify(all));
  } catch {
    // Ignorar en modo incógnito restringido
  }
}

export async function fetchCourses() {
  try {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      const merged = data.map(row => {
        const seed = DEFAULT_COURSES.find(c => c.slug === row.slug);
        return {
          ...seed,
          ...row,
          categoryLabel: seed?.categoryLabel || row.category,
          syllabus: Array.isArray(row.syllabus) && row.syllabus.length ? row.syllabus : (seed?.syllabus || [])
        };
      });
      DEFAULT_COURSES.forEach(seed => {
        if (!merged.some(m => m.slug === seed.slug)) {
          if (seed.is_premium) merged.unshift(seed);
          else merged.push(seed);
        }
      });
      return merged;
    }
  } catch {
    // Fallback limpio al catálogo semilla
  }
  return DEFAULT_COURSES;
}

export async function fetchUserEnrollments(userId, courses = DEFAULT_COURSES) {
  if (!userId) return {};
  const map = { ...readLocalEnrollments(userId) };

  try {
    const { data, error } = await supabase
      .from('enrollments')
      .select('*, courses(slug)')
      .eq('user_id', userId);

    if (!error && Array.isArray(data)) {
      data.forEach(row => {
        const courseObj = courses.find(c => c.id === row.course_id) ||
          courses.find(c => c.slug === row.courses?.slug);
        const slug = courseObj?.slug || row.courses?.slug;
        if (slug) {
          const normalized = {
            id: row.id,
            course_id: row.course_id,
            slug,
            progress_percent: row.progress_percent || 0,
            completed_modules: Array.isArray(row.completed_modules) ? row.completed_modules : [],
            status: row.status || 'active',
            enrolled_at: row.enrolled_at
          };
          map[slug] = normalized;
          writeLocalEnrollment(userId, slug, normalized);
        }
      });
    }
  } catch {
    // Mantiene estado local sincronizado
  }
  return map;
}

export async function enrollUserInCourse(userId, course) {
  const existing = readLocalEnrollments(userId)[course.slug];
  if (existing) return existing;

  const record = {
    course_id: course.id,
    slug: course.slug,
    progress_percent: 0,
    completed_modules: [],
    status: 'active',
    enrolled_at: new Date().toISOString()
  };
  writeLocalEnrollment(userId, course.slug, record);

  // Si el id es un UUID real de Supabase, sincroniza en public.enrollments
  if (/^[0-9a-f-]{36}$/i.test(course.id)) {
    try {
      await supabase.from('enrollments').upsert(
        {
          user_id: userId,
          course_id: course.id,
          progress_percent: 0,
          completed_modules: [],
          status: 'active'
        },
        { onConflict: 'user_id,course_id' }
      );
    } catch {
      // Fallback local activo
    }
  }
  return record;
}

export async function toggleCourseModule(userId, course, moduleId) {
  const currentMap = readLocalEnrollments(userId);
  const current = currentMap[course.slug] || {
    course_id: course.id,
    slug: course.slug,
    progress_percent: 0,
    completed_modules: [],
    status: 'active',
    enrolled_at: new Date().toISOString()
  };

  const set = new Set(current.completed_modules || []);
  if (set.has(moduleId)) set.delete(moduleId);
  else set.add(moduleId);

  const total = Math.max(1, (course.syllabus || []).length || course.modules_count || 1);
  const completed_modules = Array.from(set);
  const progress_percent = Math.min(100, Math.round((completed_modules.length / total) * 100));
  const status = progress_percent >= 100 ? 'completed' : 'active';

  const updated = {
    ...current,
    completed_modules,
    progress_percent,
    status,
    completed_at: status === 'completed' ? new Date().toISOString() : null
  };
  writeLocalEnrollment(userId, course.slug, updated);

  if (/^[0-9a-f-]{36}$/i.test(course.id)) {
    try {
      await supabase.from('enrollments').upsert(
        {
          user_id: userId,
          course_id: course.id,
          progress_percent,
          completed_modules,
          status,
          completed_at: updated.completed_at
        },
        { onConflict: 'user_id,course_id' }
      );
    } catch {
      // Continúa sin bloqueo
    }
  }
  return updated;
}

export async function subscribeToContent({ userId = null, email, full_name = '', topics = ['negocios', 'ia', 'liderazgo'] }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Ingresa un correo electrónico válido.');
  }

  const payload = {
    user_id: userId,
    email: cleanEmail,
    full_name: (full_name || '').trim(),
    topics,
    is_active: true
  };

  try {
    localStorage.setItem(LOCAL_SUB_KEY, JSON.stringify({ ...payload, updated_at: new Date().toISOString() }));
  } catch {
    // ignore
  }

  try {
    const { error: rpcError } = await supabase.rpc('subscribe_newsletter', {
      p_email: cleanEmail,
      p_full_name: (full_name || '').trim(),
      p_topics: topics
    });
    if (rpcError) {
      const { error: insErr } = await supabase
        .from('content_subscriptions')
        .insert(payload);
      if (insErr && insErr.code !== '23505') {
        console.warn('[FeliCoach] Aviso suscripción:', insErr.message);
      }
    }
  } catch {
    // Si la tabla aún no fue migrada, queda registrado localmente
  }

  return payload;
}

export async function fetchSubscriptionState(userId, email) {
  try {
    if (userId || email) {
      const { data, error } = await supabase
        .from('content_subscriptions')
        .select('*')
        .eq('email', (email || '').trim().toLowerCase())
        .maybeSingle();
      if (!error && data) return data;
    }
  } catch {
    // Fallback local
  }
  try {
    const cached = JSON.parse(localStorage.getItem(LOCAL_SUB_KEY) || 'null');
    if (cached && (!email || cached.email === email.toLowerCase())) return cached;
  } catch {
    // ignore
  }
  return null;
}
