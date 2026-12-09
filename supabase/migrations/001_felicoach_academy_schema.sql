-- ============================================================================
-- FELICOACH ACADEMY · ESQUEMA COMPLETO DE SUPABASE (MIGRACIÓN 001)
-- Incluye: Perfiles, Cursos, Inscripciones/Progreso, Certificados Online,
--          Suscripciones de Contenido, Triggers Auth y Políticas RLS.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLA DE PERFILES DE USUARIO (conectada a auth.users)
--    Registra: email, nombre, teléfono, ciudad donde viven y profesión
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text default '',
  phone text default '',
  city text default '',
  profession text default '',
  avatar_url text default '',
  newsletter_subscribed boolean default true,
  role text default 'student' check (role in ('student', 'mentor', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Trigger automático al registrarse con Email/Password o Google OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    phone,
    city,
    profession,
    avatar_url
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'city', ''),
    coalesce(new.raw_user_meta_data->>'profession', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end,
    avatar_url = case when public.profiles.avatar_url = '' then excluded.avatar_url else public.profiles.avatar_url end,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. CATÁLOGO DE CURSOS ONLINE (Estructura Escalable Modular)
-- ----------------------------------------------------------------------------
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text default '',
  category text not null default 'negocios',
  level text not null default 'Ejecutivo',
  duration_hours int not null default 12,
  modules_count int not null default 6,
  description text default '',
  cover_url text default '',
  badge text default 'Certificable',
  is_published boolean not null default true,
  sort_order int not null default 1,
  syllabus jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. INSCRIPCIONES Y PROGRESO POR MÓDULO (Dashboard del Estudiante)
-- ----------------------------------------------------------------------------
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  progress_percent int not null default 0 check (progress_percent >= 0 and progress_percent <= 100),
  completed_modules jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active', 'completed')),
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

drop trigger if exists trg_enrollments_updated_at on public.enrollments;
create trigger trg_enrollments_updated_at
  before update on public.enrollments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. GESTIÓN Y GENERACIÓN DE CERTIFICADOS ONLINE VERIFICABLES
-- ----------------------------------------------------------------------------
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  course_slug text default '',
  recipient_name text not null,
  recipient_profession text default '',
  recipient_city text default '',
  course_title text not null,
  hours int not null default 12,
  issued_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. SUSCRIPCIÓN A CONTENIDO Y BOLETINES ESTRATÉGICOS
-- ----------------------------------------------------------------------------
create table if not exists public.content_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  email text not null unique,
  full_name text default '',
  topics text[] not null default array['negocios', 'ia', 'liderazgo'],
  is_active boolean not null default true,
  subscribed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_subscriptions_updated_at on public.content_subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.content_subscriptions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) — SEGURIDAD POR FILA
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.certificates enable row level security;
alter table public.content_subscriptions enable row level security;

-- Políticas: profiles
drop policy if exists "Usuarios ven su propio perfil" on public.profiles;
create policy "Usuarios ven su propio perfil"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Usuarios crean su propio perfil" on public.profiles;
create policy "Usuarios crean su propio perfil"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Usuarios actualizan su propio perfil" on public.profiles;
create policy "Usuarios actualizan su propio perfil"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Políticas: courses (públicos para lectura)
drop policy if exists "Cursos publicados visibles para todos" on public.courses;
create policy "Cursos publicados visibles para todos"
  on public.courses for select
  to anon, authenticated
  using (is_published = true);

-- Políticas: enrollments
drop policy if exists "Usuarios gestionan sus inscripciones" on public.enrollments;
create policy "Usuarios gestionan sus inscripciones"
  on public.enrollments for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas: certificates (el dueño crea/ve los suyos; verificación pública por código)
drop policy if exists "Usuarios ven y emiten sus certificados" on public.certificates;
create policy "Usuarios ven y emiten sus certificados"
  on public.certificates for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Verificación pública de certificados" on public.certificates;
create policy "Verificación pública de certificados"
  on public.certificates for select
  to anon
  using (true);

-- Políticas: content_subscriptions (permite suscripción desde landing y desde dashboard)
drop policy if exists "Suscripción abierta por email" on public.content_subscriptions;
create policy "Suscripción abierta por email"
  on public.content_subscriptions for insert
  to anon, authenticated
  with check (email is not null and length(trim(email)) > 4);

drop policy if exists "Usuarios gestionan su suscripción" on public.content_subscriptions;
create policy "Usuarios gestionan su suscripción"
  on public.content_subscriptions for select
  to authenticated
  using (auth.uid() = user_id or lower(email) = lower(coalesce(auth.jwt()->>'email', '')));

drop policy if exists "Usuarios actualizan su suscripción" on public.content_subscriptions;
create policy "Usuarios actualizan su suscripción"
  on public.content_subscriptions for update
  to authenticated
  using (auth.uid() = user_id or lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
  with check (auth.uid() = user_id or lower(email) = lower(coalesce(auth.jwt()->>'email', '')));

-- ============================================================================
-- 7. DATOS SEMILLA: CURSOS INICIALES DE FELICOACH ACADEMY
-- ============================================================================
insert into public.courses (slug, title, subtitle, category, level, duration_hours, modules_count, badge, cover_url, sort_order, description, syllabus)
values
(
  'arquitectura-empresarial-eeuu',
  'Arquitectura Empresarial y Escala en EE. UU.',
  'De dueño-operador saturado a director de una empresa formal, rentable y estructurada.',
  'negocios',
  'Ejecutivo',
  16,
  6,
  'Certificable · 16h',
  'images/gallery/Entrenamientos/felicoach_02.jpg',
  1,
  'Domina las 6 fases del Método FeliCoach para ordenar finanzas, definir roles, estructurar procesos y construir un plan de crecimiento a 90 días en el mercado estadounidense.',
  '[
    {"id":"m1","title":"1. Diagnóstico de Cuellos de Botella","duration":"2.5h","summary":"Auditoría real de fugas operativas, tiempo del fundador y márgenes netos."},
    {"id":"m2","title":"2. Claridad Financiera y Precios","duration":"3h","summary":"Ingeniería de costos, flujo de caja semanal y separación de finanzas personales."},
    {"id":"m3","title":"3. Estructura de Roles y Procesos","duration":"2.5h","summary":"Organigrama funcional, manuales ligeros y delegación con métricas."},
    {"id":"m4","title":"4. Hoja de Ruta Estratégica a 90 Días","duration":"3h","summary":"OKRs trimestrales y tablero de mando para dueños de negocio."},
    {"id":"m5","title":"5. Ventas Consultivas y Retención","duration":"2.5h","summary":"Conversaciones de cierre ético y seguimiento sistemático."},
    {"id":"m6","title":"6. Gobierno y Escala Sostenible","duration":"2.5h","summary":"Ritmo semanal de rendición de cuentas y autonomía del equipo."}
  ]'::jsonb
),
(
  'automatizaciones-ia-negocios',
  'Automatizaciones con IA para Dueños de Negocio',
  'Implementa asistentes de IA, CRM automatizado y seguimiento 24/7 sin multiplicar nómina.',
  'ia',
  'Práctico',
  14,
  5,
  'Certificable · 14h',
  'images/gallery/Entrenamientos/felicoach_08.jpg',
  2,
  'Curso aplicado para conectar WhatsApp, CRM, correo y agentes de Inteligencia Artificial (Make, n8n, Zapier) entrenados con la información real de tu empresa.',
  '[
    {"id":"m1","title":"1. Mapeo de Procesos Automatizables","duration":"2.5h","summary":"Cómo detectar tareas repetitivas de alto retorno en marketing, ventas y operación."},
    {"id":"m2","title":"2. Captura y Seguimiento Automático 24/7","duration":"3h","summary":"Embudos sin fugas desde formularios y anuncios directo a tu CRM."},
    {"id":"m3","title":"3. Flujos Inteligentes en WhatsApp y Email","duration":"3h","summary":"Confirmación de citas, recordatorios y reactivación de prospectos."},
    {"id":"m4","title":"4. Agentes de IA con Datos de tu Negocio","duration":"3h","summary":"Entrenamiento de asistentes de atención y soporte interno."},
    {"id":"m5","title":"5. Tableros de Control y Gobernanza","duration":"2.5h","summary":"Monitoreo de errores, seguridad de accesos y adopción del equipo."}
  ]'::jsonb
),
(
  'liderazgo-transformacional-ejecutivo',
  'Liderazgo Transformacional e Inteligencia Emocional',
  'Responsabilidad radical, dominio emocional bajo presión y equipos de alto impacto.',
  'liderazgo',
  'Intensivo',
  24,
  6,
  'Insignia · 24h',
  'images/gallery/Entrenamientos/felicoach_01.jpg',
  3,
  'Basado en el modelo original de Carlos Molano con más de 500 líderes entrenados en Colombia, México y Estados Unidos. Alinea mentalidad, comunicación y resultados.',
  '[
    {"id":"m1","title":"1. Autoliderazgo y Responsabilidad Radical","duration":"4h","summary":"Salir del modo víctima o excusa para asumir el control total de resultados."},
    {"id":"m2","title":"2. Ruptura de Creencias Limitantes","duration":"4h","summary":"Neurocoaching aplicado a los techos invisibles del líder."},
    {"id":"m3","title":"3. Inteligencia Emocional bajo Presión","duration":"4h","summary":"Regulación del estrés ejecutivo y calma estratégica en crisis."},
    {"id":"m4","title":"4. Comunicación Honesta y Sin Fricción","duration":"4h","summary":"Conversaciones difíciles, acuerdos claros y eliminación de silos."},
    {"id":"m5","title":"5. De Individuos a Sistema de Equipo","duration":"4h","summary":"Cohesión, confianza activa y compromiso compartido."},
    {"id":"m6","title":"6. Plan de Legado y Acción a 90 Días","duration":"4h","summary":"Integración personal, familiar y empresarial con métricas."}
  ]'::jsonb
),
(
  'wolfauction-subastas-estrategicas',
  'WolfAuction · Subastas Estratégicas en EE. UU.',
  'Fórmula Empresa + Crédito = Capital en 5 nichos rentables del mercado norteamericano.',
  'patrimonio',
  'Estratégico',
  18,
  6,
  'Certificable · 18h',
  'images/portfolio/offer/Logo-WolfAuction.png',
  4,
  'Aprende a estructurar legal y financieramente un negocio de inversión y reventa en subastas de Estados Unidos: vehículos, liquidaciones, industria y equipos biomédicos.',
  '[
    {"id":"m1","title":"1. Mentalidad WolfAuctioneer y Base Legal","duration":"3h","summary":"Registro de LLC, cuenta bancaria comercial y separación financiera."},
    {"id":"m2","title":"2. Reglas del Mercado y Oferta Máxima","duration":"3h","summary":"Plataformas, comisiones, costos ocultos y cálculo de margen real."},
    {"id":"m3","title":"3. Nichos Vehículos y Liquidación de Almacenes","duration":"3h","summary":"Lectura de reportes, títulos, pallets y reventa multicanal."},
    {"id":"m4","title":"4. Nichos Industrial, Coleccionables y Biomédico","duration":"3h","summary":"Equipos de alto margen, logística especializada y debida diligencia."},
    {"id":"m5","title":"5. Crédito Empresarial, Impuestos y Capital","duration":"3h","summary":"Apalancamiento responsable para escalar inventario."},
    {"id":"m6","title":"6. IA para Subastas y Plan de 90 Días","duration":"3h","summary":"Automatización de análisis de lotes, inventario y delegación."}
  ]'::jsonb
),
(
  'emerge-raices-y-grandeza',
  'Masterclass · Emerge Hacia Tu Grandeza & Orden Familiar',
  'Sana tus raíces, libera el ruido mental y alinea tu paz personal con tu prosperidad.',
  'familia',
  'Transformacional',
  10,
  5,
  'Certificable · 10h',
  'images/portfolio/offer/Emerge_Hacia_tu_Grandeza_Carlos_Molano.jpg',
  5,
  'Inspirado en los libros Emerge Hacia Tu Grandeza y Cuando Soltar Lo Cambia Todo. Un recorrido profundo por el orden sistémico familiar, la pareja y la libertad interior.',
  '[
    {"id":"m1","title":"1. Sobrevivir No Es Vivir","duration":"2h","summary":"Identificación de jaulas mentales y la trampa del confort."},
    {"id":"m2","title":"2. Papá, Mamá y el Orden Sistémico","duration":"2h","summary":"Sanar las conversaciones silenciosas que impactan tus finanzas y relaciones."},
    {"id":"m3","title":"3. Cuando Soltar Lo Cambia Todo","duration":"2h","summary":"Apagar el ruido mental y soltar el control rígido."},
    {"id":"m4","title":"4. Acuerdos Conscientes en Pareja y Casa","duration":"2h","summary":"Liderar con ejemplo, límites con amor y visión compartida."},
    {"id":"m5","title":"5. Tu Legado Comienza Hoy","duration":"2h","summary":"Rituales diarios de enfoque, presencia y expansión."}
  ]'::jsonb
)
on conflict (slug) do update
set
  title = excluded.title,
  subtitle = excluded.subtitle,
  category = excluded.category,
  level = excluded.level,
  duration_hours = excluded.duration_hours,
  modules_count = excluded.modules_count,
  badge = excluded.badge,
  cover_url = excluded.cover_url,
  sort_order = excluded.sort_order,
  description = excluded.description,
  syllabus = excluded.syllabus;
