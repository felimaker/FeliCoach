// ============================================================================
// FeliCoach Academy · Servicio Completo de Autenticación, Perfil y Roles (RLS)
// Soporta: Google OAuth, Registro Email/Password, Login, Recuperación y Cambio
//          de Contraseña, Perfil Completo (Cédula, Empresa, Tel, Ciudad, Prof)
//          y Control de Rol Estudiante vs. Administrador Master.
// ============================================================================
import { supabase } from './supabaseClient.js';
import { getPortalUrl, MASTER_ADMIN_EMAILS } from './config.js';

export const PROFILE_FIELD_LABELS = {
  full_name: 'Nombre completo',
  document_id: 'Documento / Cédula',
  email: 'Correo electrónico',
  phone: 'Teléfono / WhatsApp',
  city: 'Ciudad',
  profession: 'Profesión / Cargo',
  company: 'Empresa / Organización'
};

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAuthChange(callback) {
  return supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}

const OAUTH_REDIRECT_KEY = 'fc_oauth_redirect_target';

export function inspectOAuthCallback() {
  if (typeof window === 'undefined') {
    return { hasTokenHash: false, hasRecoveryHash: false, errorMessage: '' };
  }
  const hashRaw = window.location.hash ? window.location.hash.replace(/^#/, '') : '';
  const hashParams = new URLSearchParams(hashRaw);
  const searchParams = new URLSearchParams(window.location.search);

  const hasTokenHash =
    hashParams.has('access_token') ||
    hashParams.has('refresh_token') ||
    hashParams.has('provider_token');
  const hasRecoveryHash = hashParams.get('type') === 'recovery';
  const errorMessage =
    hashParams.get('error_description') ||
    hashParams.get('error') ||
    searchParams.get('error_description') ||
    searchParams.get('error') ||
    '';

  return { hasTokenHash, hasRecoveryHash, errorMessage };
}

export function cleanOAuthUrlParams() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  ['error', 'error_code', 'error_description'].forEach((key) => url.searchParams.delete(key));
  url.hash = '';
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
}

export function consumeOAuthRedirectTarget(fallbackUrl = getPortalUrl()) {
  if (typeof window === 'undefined') return fallbackUrl;
  try {
    const saved = sessionStorage.getItem(OAUTH_REDIRECT_KEY);
    sessionStorage.removeItem(OAUTH_REDIRECT_KEY);
    if (saved) {
      const parsed = new URL(saved, window.location.origin);
      if (parsed.origin === window.location.origin) {
        return parsed.href;
      }
    }
  } catch {
    // ignore
  }
  return fallbackUrl;
}

export async function signInWithGoogle(redirectUrl = getPortalUrl()) {
  let targetUrl = redirectUrl;
  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(redirectUrl, window.location.origin);
      targetUrl = parsed.origin === window.location.origin ? parsed.href : getPortalUrl();
      sessionStorage.setItem(OAUTH_REDIRECT_KEY, targetUrl);
    } catch {
      targetUrl = getPortalUrl();
    }
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: targetUrl,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account'
      }
    }
  });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail({
  email,
  password,
  full_name,
  document_id = '',
  phone = '',
  city = '',
  profession = '',
  company = ''
}) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const autoAdmin = MASTER_ADMIN_EMAILS.includes(cleanEmail);
  const meta = {
    full_name: (full_name || '').trim(),
    document_id: (document_id || '').trim(),
    phone: (phone || '').trim(),
    city: (city || '').trim(),
    profession: (profession || '').trim(),
    company: (company || '').trim(),
    newsletter_subscribed: true,
    role: autoAdmin ? 'admin' : 'student'
  };

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      emailRedirectTo: getPortalUrl(),
      data: meta
    }
  });
  if (error) throw error;

  if (data.user && data.session) {
    await upsertProfileRow(data.user.id, {
      email: cleanEmail,
      ...meta
    });
  }

  return data;
}

export async function signInWithEmail({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: (email || '').trim().toLowerCase(),
    password
  });
  if (error) throw error;
  return data;
}

export async function sendPasswordReset(email, redirectTarget = getPortalUrl('?mode=update-password')) {
  const { data, error } = await supabase.auth.resetPasswordForEmail(
    (email || '').trim().toLowerCase(),
    {
      redirectTo: redirectTarget
    }
  );
  if (error) throw error;
  return data;
}

export async function updateUserPassword(newPassword) {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  });
  if (error) throw error;
  return data;
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

async function upsertProfileRow(userId, payload) {
  try {
    const { error } = await supabase
      .from('profiles')
      .upsert(
        { id: userId, ...payload, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      );
    if (error) {
      console.warn('[FeliCoach Auth] Aviso sincronizando tabla profiles:', error.message);
    }
  } catch (err) {
    console.warn('[FeliCoach Auth] Respaldo en user_metadata:', err);
  }
}

export function isMasterEmail(email) {
  return MASTER_ADMIN_EMAILS.includes((email || '').trim().toLowerCase());
}

export async function getUserProfile(user) {
  if (!user) return null;
  const meta = user.user_metadata || {};
  const cleanEmail = (user.email || '').trim().toLowerCase();
  const defaultRole = isMasterEmail(cleanEmail)
    ? 'admin'
    : 'student';

  const fallback = {
    id: user.id,
    email: user.email || '',
    full_name: meta.full_name || meta.name || '',
    document_id: meta.document_id || '',
    phone: meta.phone || '',
    city: meta.city || '',
    profession: meta.profession || '',
    company: meta.company || '',
    avatar_url: meta.avatar_url || meta.picture || '',
    newsletter_subscribed: meta.newsletter_subscribed !== false,
    role: defaultRole
  };

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (!error && data) {
      const resolvedRole =
        data.role === 'admin' || isMasterEmail(cleanEmail) ? 'admin' : data.role || fallback.role;
      return {
        ...fallback,
        ...data,
        full_name: data.full_name || fallback.full_name,
        document_id: data.document_id || fallback.document_id,
        phone: data.phone || fallback.phone,
        city: data.city || fallback.city,
        profession: data.profession || fallback.profession,
        company: data.company || fallback.company,
        avatar_url: data.avatar_url || fallback.avatar_url,
        role: resolvedRole
      };
    }
  } catch {
    // Fallback limpio a user_metadata si aún no se ha ejecutado el SQL en Supabase
  }
  return fallback;
}

export function isAdminUser(profile, user = null) {
  if (profile?.role === 'admin') return true;
  const email = profile?.email || user?.email || '';
  return isMasterEmail(email);
}

export async function saveUserProfile(user, fields) {
  if (!user) throw new Error('Sesión no activa.');
  const current = await getUserProfile(user);
  const clean = {
    full_name: (fields.full_name ?? current?.full_name ?? '').trim(),
    document_id: (fields.document_id ?? current?.document_id ?? '').trim(),
    phone: (fields.phone ?? current?.phone ?? '').trim(),
    city: (fields.city ?? current?.city ?? '').trim(),
    profession: (fields.profession ?? current?.profession ?? '').trim(),
    company: (fields.company ?? current?.company ?? '').trim(),
    newsletter_subscribed:
      fields.newsletter_subscribed !== undefined
        ? Boolean(fields.newsletter_subscribed)
        : Boolean(current?.newsletter_subscribed)
  };

  const { data: authData, error: authErr } = await supabase.auth.updateUser({
    data: {
      ...clean,
      role: current?.role || 'student'
    }
  });
  if (authErr) throw authErr;

  await upsertProfileRow(user.id, {
    email: user.email || '',
    ...clean,
    role: current?.role || 'student'
  });

  return getUserProfile(authData.user || user);
}

export function getMissingProfileFields(
  profile,
  requiredFields = ['full_name', 'document_id', 'phone', 'city', 'profession']
) {
  if (!profile) return requiredFields;
  return requiredFields.filter((key) => {
    const val = profile[key];
    return !val || String(val).trim().length === 0;
  });
}

export function isProfileIncomplete(
  profile,
  requiredFields = ['full_name', 'phone', 'city', 'profession']
) {
  return getMissingProfileFields(profile, requiredFields).length > 0;
}

export async function checkSupabaseSchemaStatus() {
  try {
    const { error } = await supabase.from('programs').select('id').limit(1);
    if (error && /Could not find the table|relation .* does not exist/i.test(error.message)) {
      return { migrated: false, reason: error.message };
    }
    return { migrated: !error, reason: error?.message || '' };
  } catch (err) {
    return { migrated: false, reason: String(err) };
  }
}

export async function getLinkedIdentities(user = null) {
  try {
    const { data, error } = await supabase.auth.getUserIdentities();
    if (!error && Array.isArray(data?.identities)) {
      return data.identities;
    }
  } catch {
    // fallback
  }
  return Array.isArray(user?.identities) ? user.identities : [];
}

export async function linkSocialIdentity(provider, redirectTarget = getPortalUrl('?tab=account')) {
  const { data, error } = await supabase.auth.linkIdentity({
    provider,
    options: { redirectTo: redirectTarget }
  });
  if (error) throw error;
  return data;
}

export async function saveSocialConnections(user, { linkedin_url = '', facebook_url = '' } = {}) {
  if (!user) throw new Error('Sesión no activa.');
  const { data, error } = await supabase.auth.updateUser({
    data: {
      linkedin_url: String(linkedin_url || '').trim(),
      facebook_url: String(facebook_url || '').trim()
    }
  });
  if (error) throw error;
  return data.user;
}
