-- ============================================================================
-- FELICOACH ENTERPRISE LMS, TALLERES CORPORATIVOS & ADMIN MASTER (MIGRACIÓN 002)
-- Migración Maestra Unificada e Idempotente (incluye todo 001 + Arquitectura 002)
-- Cubre: Auth + Roles Master, Cursos/Talleres por Periodo, Lista de Solicitudes
-- de Acceso, Ventana de 7 Días para Certificados, Estudio Multi-Diseño (Aliados
-- con Logo + Firmantes con Firma Digital), Conexiones (SMTP/IA/Webhooks),
-- Solicitudes de Cambio, Workbook Cloud Sync, Bitácora y Políticas RLS.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 0. FUNCIÓN UTILITARIA updated_at Y LISTA DE CORREOS ADMIN MASTER
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.admin_emails (
  email text primary key,
  note text default 'Master Admin',
  created_at timestamptz not null default now()
);

insert into public.admin_emails (email, note)
values
  ('felicoach@gmail.com', 'Cuenta Principal Master / Carlos Molano')
on conflict (email) do nothing;

delete from public.admin_emails
where lower(email) in ('carlos@felicoach.com', 'info@felicoach.com');

-- ----------------------------------------------------------------------------
-- 1. PERFILES DE USUARIO (profiles) + AUTO-ASIGNACIÓN DE ROL ADMIN MASTER
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text default '',
  document_id text default '',
  phone text default '',
  city text default '',
  profession text default '',
  company text default '',
  avatar_url text default '',
  newsletter_subscribed boolean default true,
  role text default 'student' check (role in ('student', 'mentor', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists document_id text default '';
alter table public.profiles add column if not exists company text default '';

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper RLS seguro sin recursión infinita
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  )
  or exists (
    select 1
    from public.admin_emails
    where lower(email) = lower(coalesce(auth.jwt()->>'email', ''))
  );
$$;

-- Trigger al registrarse por Google OAuth o Email/Password
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_allowlisted boolean;
  v_has_any_admin boolean;
  v_role text;
begin
  select exists (
    select 1 from public.admin_emails where lower(email) = lower(coalesce(new.email, ''))
  ) into v_is_allowlisted;

  select exists (
    select 1 from public.profiles where role = 'admin'
  ) into v_has_any_admin;

  -- Si está en admin_emails o es el primer usuario registrado en la plataforma, es admin
  if v_is_allowlisted or not v_has_any_admin then
    v_role := 'admin';
  else
    v_role := 'student';
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    document_id,
    phone,
    city,
    profession,
    company,
    avatar_url,
    role
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'document_id', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'city', ''),
    coalesce(new.raw_user_meta_data->>'profession', ''),
    coalesce(new.raw_user_meta_data->>'company', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', ''),
    v_role
  )
  on conflict (id) do update
  set
    email = excluded.email,
    role = case when public.profiles.role = 'admin' then 'admin' else excluded.role end,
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
-- 2. CONEXIONES ADMIN (SMTP Mail, Servicios de IA, Webhooks y WhatsApp)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_connections (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('smtp', 'ai', 'webhook', 'whatsapp')),
  name text not null,
  provider text not null default 'custom',
  public_config jsonb not null default '{}'::jsonb,
  secret_config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  is_default boolean not null default false,
  last_tested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_admin_connections_updated_at on public.admin_connections;
create trigger trg_admin_connections_updated_at
  before update on public.admin_connections
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. ALIADOS / CONVENIOS CON LOGO Y FIRMANTES DIGITALES
-- ----------------------------------------------------------------------------
create table if not exists public.allies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  subtitle text default '',
  logo_url text not null default '',
  website_url text default '',
  is_active boolean not null default true,
  sort_order int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.signers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  full_name text not null,
  role_title text not null,
  institution text default 'FeliCoach Academy',
  signature_url text not null default '',
  is_active boolean not null default true,
  sort_order int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. ESTUDIO DE PLANTILLAS DE CERTIFICADO (Parámetros + 4 Diseños + Mail)
-- ----------------------------------------------------------------------------
create table if not exists public.certificate_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  design_key text not null default 'editorial',
  layout_mode text not null default 'centered',
  section_order text not null default 'standard',
  required_profile_fields jsonb not null default '["full_name","document_id","phone","city","profession"]'::jsonb,
  min_hours int not null default 4,
  grace_days int not null default 7,
  header_kicker text not null default 'CERTIFICADO EJECUTIVO DE APROBACIÓN',
  academic_legend text not null default 'Por haber participado y cumplido satisfactoriamente con los estándares ejecutivos, prácticos y metodológicos del programa.',
  ally_ids jsonb not null default '[]'::jsonb,
  signer_ids jsonb not null default '[]'::jsonb,
  mail_connection_id uuid references public.admin_connections(id) on delete set null,
  auto_send_email boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cert_templates_updated_at on public.certificate_templates;
create trigger trg_cert_templates_updated_at
  before update on public.certificate_templates
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. CURSOS Y TALLERES PERSONALIZADOS POR CARPETA Y PERIODO (programs)
-- ----------------------------------------------------------------------------
create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null default 'workshop' check (kind in ('course', 'workshop')),
  client_name text not null default 'FeliCoach',
  client_slug text not null default 'felicoach',
  version_folder text not null default '2026',
  content_path text not null default '',
  presentation_path text default '',
  access_code text default '',
  title text not null,
  subtitle text default '',
  description text default '',
  category text not null default 'corporativo',
  duration_hours int not null default 8,
  is_public boolean not null default true,
  has_certificate boolean not null default true,
  start_date timestamptz not null default now(),
  end_date timestamptz not null default (now() + interval '14 days'),
  cert_grace_days int not null default 7,
  ally_ids jsonb not null default '[]'::jsonb,
  signer_ids jsonb not null default '[]'::jsonb,
  certificate_config jsonb not null default '{}'::jsonb,
  enrollment_start timestamptz,
  enrollment_end timestamptz,
  content_visible_until timestamptz,
  pricing_config jsonb not null default '{"billing_type":"free","price_amount":0,"currency":"USD"}'::jsonb,
  template_id uuid references public.certificate_templates(id) on delete set null,
  status text not null default 'active' check (status in ('draft', 'active', 'completed', 'archived')),
  cover_url text default '/images/gallery/Entrenamientos/felicoach_02.jpg',
  syllabus jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_programs_updated_at on public.programs;
create trigger trg_programs_updated_at
  before update on public.programs
  for each row execute function public.set_updated_at();

-- Compatibilidad con catálogo público de la landing principal (public.courses)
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

-- ----------------------------------------------------------------------------
-- 6. LISTA DE CONTROL Y SOLICITUDES DE ACCESO A CURSOS/TALLERES (access_requests)
-- ----------------------------------------------------------------------------
create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete cascade,
  invited_email text default '',
  applicant_name text default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  access_mode text not null default 'participant' check (access_mode in ('participant', 'facilitator')),
  request_note text default '',
  admin_note text default '',
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (user_id, program_id)
);

drop trigger if exists trg_access_requests_updated_at on public.access_requests;
create trigger trg_access_requests_updated_at
  before update on public.access_requests
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. RESPUESTAS DE WORKBOOK POR PARTICIPANTE (workbook_submissions)
-- ----------------------------------------------------------------------------
create table if not exists public.workbook_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  program_slug text not null,
  answers jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, program_slug)
);

drop trigger if exists trg_workbook_updated_at on public.workbook_submissions;
create trigger trg_workbook_updated_at
  before update on public.workbook_submissions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. SOLICITUDES, APROBACIÓN Y FIRMA DE CERTIFICADOS (certificate_requests)
--    Incluye validación de ventana de 7 días post-finalización del curso/taller
-- ----------------------------------------------------------------------------
create table if not exists public.certificate_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_id uuid not null references public.programs(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved_signed', 'rejected')),
  certificate_code text unique,
  recipient_name text not null,
  recipient_document text default '',
  recipient_profession text default '',
  recipient_city text default '',
  recipient_company text default '',
  program_title text not null,
  hours int not null default 8,
  design_key text not null default 'editorial',
  snapshot_data jsonb not null default '{}'::jsonb,
  pdf_url text default '',
  request_note text default '',
  admin_note text default '',
  mail_connection_id uuid references public.admin_connections(id) on delete set null,
  mail_sent boolean not null default false,
  requested_at timestamptz not null default now(),
  signed_at timestamptz,
  signed_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (user_id, program_id)
);

drop trigger if exists trg_cert_requests_updated_at on public.certificate_requests;
create trigger trg_cert_requests_updated_at
  before update on public.certificate_requests
  for each row execute function public.set_updated_at();

-- Tabla clásica certificates para compatibilidad con verificaciones previas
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
-- 9. SOLICITUDES DE CAMBIOS, CORRECCIONES O PRÓRROGAS (change_requests)
-- ----------------------------------------------------------------------------
create table if not exists public.change_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  request_type text not null default 'profile_correction' check (
    request_type in ('profile_correction', 'certificate_extension', 'certificate_reissue', 'other')
  ),
  subject text not null,
  details text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_change_requests_updated_at on public.change_requests;
create trigger trg_change_requests_updated_at
  before update on public.change_requests
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. SUSCRIPCIONES DE CONTENIDO Y BITÁCORA DE AUDITORÍA (audit_logs)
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

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text default '',
  action text not null,
  entity_type text not null,
  entity_id text default '',
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10B. CUESTIONARIOS POR SESIÓN Y ÓRDENES DE PAGO / SUSCRIPCIONES
-- ----------------------------------------------------------------------------
create table if not exists public.quiz_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_slug text not null,
  session_id text not null,
  answers jsonb not null default '[]'::jsonb,
  score int not null default 0,
  passed boolean not null default false,
  submitted_at timestamptz not null default now(),
  unique (user_id, program_slug, session_id)
);

create table if not exists public.program_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  program_slug text not null,
  billing_type text not null default 'free' check (billing_type in ('free', 'one_time', 'subscription', 'corporate_code')),
  amount numeric(10,2) not null default 0,
  currency text not null default 'USD',
  payment_method text default 'free',
  status text not null default 'paid' check (status in ('pending', 'paid', 'active_subscription', 'cancelled', 'refunded')),
  reference_code text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.quiz_submissions enable row level security;
alter table public.program_orders enable row level security;

drop policy if exists "Usuario gestiona sus quizzes o admin revisa" on public.quiz_submissions;
create policy "Usuario gestiona sus quizzes o admin revisa"
  on public.quiz_submissions for all
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Usuario ve sus ordenes o admin gestiona todas" on public.program_orders;
create policy "Usuario ve sus ordenes o admin gestiona todas"
  on public.program_orders for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Usuario crea su orden o admin gestiona" on public.program_orders;
create policy "Usuario crea su orden o admin gestiona"
  on public.program_orders for insert
  to authenticated
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admin actualiza ordenes y suscripciones" on public.program_orders;
create policy "Admin actualiza ordenes y suscripciones"
  on public.program_orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 11. STORAGE BUCKET PARA LOGOS DE ALIADOS Y FIRMAS DIGITALES
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('academy-assets', 'academy-assets', true)
on conflict (id) do nothing;

drop policy if exists "Lectura publica de logos y firmas" on storage.objects;
create policy "Lectura publica de logos y firmas"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'academy-assets');

drop policy if exists "Admin sube y edita logos y firmas" on storage.objects;
create policy "Admin sube y edita logos y firmas"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'academy-assets' and public.is_admin())
  with check (bucket_id = 'academy-assets' and public.is_admin());

-- ============================================================================
-- 12. PERMISOS DE ESQUEMA/TABLAS (GRANTS) + ROW LEVEL SECURITY (RLS)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.courses, public.programs, public.access_requests, public.allies, public.signers, public.certificate_templates, public.certificates, public.certificate_requests to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant insert on public.content_subscriptions to anon;
grant usage, select on all sequences in schema public to anon, authenticated;

alter table public.admin_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.admin_connections enable row level security;
alter table public.allies enable row level security;
alter table public.signers enable row level security;
alter table public.certificate_templates enable row level security;
alter table public.programs enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.access_requests enable row level security;
alter table public.workbook_submissions enable row level security;
alter table public.certificate_requests enable row level security;
alter table public.certificates enable row level security;
alter table public.change_requests enable row level security;
alter table public.content_subscriptions enable row level security;
alter table public.audit_logs enable row level security;

-- admin_emails: solo Admin Master
drop policy if exists "Admin gestiona correos master" on public.admin_emails;
create policy "Admin gestiona correos master"
  on public.admin_emails for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- profiles: usuario ve/edita el suyo; Admin Master ve/edita todos
drop policy if exists "Perfiles visibles por dueño o admin" on public.profiles;
create policy "Perfiles visibles por dueño o admin"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Usuarios crean su propio perfil" on public.profiles;
create policy "Usuarios crean su propio perfil"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "Perfiles actualizables por dueño o admin" on public.profiles;
create policy "Perfiles actualizables por dueño o admin"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- admin_connections: ESTRICTAMENTE SOLO ADMIN MASTER
drop policy if exists "Solo admin gestiona conexiones" on public.admin_connections;
create policy "Solo admin gestiona conexiones"
  on public.admin_connections for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- allies, signers, certificate_templates: lectura para renderizar certificados, escritura solo Admin
drop policy if exists "Lectura de aliados" on public.allies;
create policy "Lectura de aliados"
  on public.allies for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin gestiona aliados" on public.allies;
create policy "Admin gestiona aliados"
  on public.allies for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Lectura de firmantes" on public.signers;
create policy "Lectura de firmantes"
  on public.signers for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin gestiona firmantes" on public.signers;
create policy "Admin gestiona firmantes"
  on public.signers for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Lectura de plantillas de certificado" on public.certificate_templates;
create policy "Lectura de plantillas de certificado"
  on public.certificate_templates for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin gestiona plantillas de certificado" on public.certificate_templates;
create policy "Admin gestiona plantillas de certificado"
  on public.certificate_templates for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- programs: usuarios ven los públicos/activos o donde tengan solicitud; Admin gestiona todo
drop policy if exists "Lectura de programas disponibles o asignados" on public.programs;
create policy "Lectura de programas disponibles o asignados"
  on public.programs for select
  to anon, authenticated
  using (
    is_public = true
    or public.is_admin()
    or exists (
      select 1 from public.access_requests ar
      where ar.program_id = public.programs.id
        and ar.user_id = auth.uid()
    )
  );

drop policy if exists "Admin gestiona programas" on public.programs;
create policy "Admin gestiona programas"
  on public.programs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- access_requests: usuario crea su solicitud pending y ve las suyas; Admin aprueba/rechaza/gestiona todas
drop policy if exists "Usuario ve sus solicitudes de acceso o admin todas" on public.access_requests;
create policy "Usuario ve sus solicitudes de acceso o admin todas"
  on public.access_requests for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Usuario solicita acceso a programa" on public.access_requests;
create policy "Usuario solicita acceso a programa"
  on public.access_requests for insert
  to authenticated
  with check (
    public.is_admin()
    or (auth.uid() = user_id and status = 'pending')
  );

drop policy if exists "Admin controla aprobaciones de acceso" on public.access_requests;
create policy "Admin controla aprobaciones de acceso"
  on public.access_requests for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin elimina solicitudes de acceso" on public.access_requests;
create policy "Admin elimina solicitudes de acceso"
  on public.access_requests for delete
  to authenticated
  using (public.is_admin());

-- workbook_submissions: dueño o Admin
drop policy if exists "Participante guarda su workbook o admin revisa" on public.workbook_submissions;
create policy "Participante guarda su workbook o admin revisa"
  on public.workbook_submissions for all
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- certificate_requests: usuario solicita dentro de ventana de 7 días; verificación pública cuando está firmado; Admin firma/aprueba
drop policy if exists "Lectura de certificados propios, firmados o admin" on public.certificate_requests;
create policy "Lectura de certificados propios, firmados o admin"
  on public.certificate_requests for select
  to anon, authenticated
  using (
    status = 'approved_signed'
    or auth.uid() = user_id
    or public.is_admin()
  );

drop policy if exists "Usuario solicita certificado dentro de ventana permitida" on public.certificate_requests;
create policy "Usuario solicita certificado dentro de ventana permitida"
  on public.certificate_requests for insert
  to authenticated
  with check (
    public.is_admin()
    or (
      auth.uid() = user_id
      and status = 'pending'
      and exists (
        select 1
        from public.programs p
        join public.access_requests ar on ar.program_id = p.id
        where p.id = program_id
          and p.has_certificate = true
          and ar.user_id = auth.uid()
          and ar.status = 'approved'
          and now() <= (p.end_date + make_interval(days => coalesce(p.cert_grace_days, 7)))
      )
    )
  );

drop policy if exists "Admin aprueba y firma certificados" on public.certificate_requests;
create policy "Admin aprueba y firma certificados"
  on public.certificate_requests for update
  to authenticated
  using (public.is_admin() or (auth.uid() = user_id and status = 'rejected'))
  with check (public.is_admin() or (auth.uid() = user_id and status = 'pending'));

drop policy if exists "Admin elimina solicitudes de certificado" on public.certificate_requests;
create policy "Admin elimina solicitudes de certificado"
  on public.certificate_requests for delete
  to authenticated
  using (public.is_admin());

-- change_requests: usuario crea y ve las suyas; Admin resuelve todas
drop policy if exists "Lectura de solicitudes de cambio" on public.change_requests;
create policy "Lectura de solicitudes de cambio"
  on public.change_requests for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Usuario crea solicitud de cambio" on public.change_requests;
create policy "Usuario crea solicitud de cambio"
  on public.change_requests for insert
  to authenticated
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admin resuelve solicitudes de cambio" on public.change_requests;
create policy "Admin resuelve solicitudes de cambio"
  on public.change_requests for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- audit_logs: solo Admin
drop policy if exists "Admin consulta y registra auditoria" on public.audit_logs;
create policy "Admin consulta y registra auditoria"
  on public.audit_logs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- courses, enrollments, certificates, content_subscriptions (compatibilidad landing)
drop policy if exists "Cursos publicados visibles para todos" on public.courses;
create policy "Cursos publicados visibles para todos"
  on public.courses for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "Admin gestiona catalogo courses" on public.courses;
create policy "Admin gestiona catalogo courses"
  on public.courses for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Usuarios gestionan sus inscripciones" on public.enrollments;
create policy "Usuarios gestionan sus inscripciones"
  on public.enrollments for all
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Verificación pública de certificados" on public.certificates;
create policy "Verificación pública de certificados"
  on public.certificates for select
  to anon, authenticated
  using (true);

drop policy if exists "Usuarios ven y emiten sus certificados" on public.certificates;
create policy "Usuarios ven y emiten sus certificados"
  on public.certificates for all
  to authenticated
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "Suscripción abierta por email" on public.content_subscriptions;
create policy "Suscripción abierta por email"
  on public.content_subscriptions for insert
  to anon, authenticated
  with check (email is not null and length(trim(email)) > 4);

drop policy if exists "Usuarios o admin ven suscripciones" on public.content_subscriptions;
create policy "Usuarios o admin ven suscripciones"
  on public.content_subscriptions for select
  to authenticated
  using (public.is_admin() or auth.uid() = user_id or lower(email) = lower(coalesce(auth.jwt()->>'email', '')));

-- ============================================================================
-- 13. SEMILLAS INICIALES: ALIADOS, FIRMANTE, 4 DISEÑOS, CONEXIONES Y STARMEDICA
-- ============================================================================

insert into public.allies (slug, name, subtitle, logo_url, sort_order)
values
  ('starmedica', 'Starmedica', 'Convenio Corporativo en Salud', '/images/allies/starmedica-badge.svg', 1),
  ('felicoach-academy', 'FeliCoach Executive Academy', 'Entrenamiento Ejecutivo Internacional', '/images/allies/felicoach-seal.svg', 2),
  ('wolfauction-usa', 'WolfAuction USA', 'Alianza Patrimonial EE. UU.', '/images/portfolio/offer/Logo-WolfAuction.png', 3)
on conflict (slug) do update
set
  name = excluded.name,
  subtitle = excluded.subtitle,
  logo_url = excluded.logo_url;

insert into public.signers (slug, full_name, role_title, institution, signature_url, sort_order)
values
  ('carlos-molano', 'Carlos Molano', 'Master Coach & Director General', 'FeliCoach Executive Academy', '/images/signatures/carlos-molano-sign.svg', 1)
on conflict (slug) do update
set
  full_name = excluded.full_name,
  role_title = excluded.role_title,
  institution = excluded.institution,
  signature_url = excluded.signature_url;

insert into public.certificate_templates (slug, name, design_key, header_kicker, academic_legend, grace_days, is_default)
values
  (
    'tpl-clinical-starmedica',
    'Corporativo Salud & Aliados (Teal & Slate)',
    'clinical_teal',
    'CERTIFICADO EJECUTIVO CORPORATIVO',
    'Por haber completado y aprobado satisfactoriamente el entrenamiento ejecutivo presencial-práctico en comunicación de alto impacto, estructura de informes, presencia escénica e inteligencia artificial aplicada.',
    7,
    false
  ),
  (
    'tpl-editorial-gold',
    'Clásico Editorial FeliCoach (Alabastro & Oro)',
    'editorial',
    'CERTIFICADO DE APROBACIÓN EJECUTIVA',
    'Por haber participado y cumplido con excelencia los estándares estratégicos, prácticos y metodológicos de FeliCoach Executive Academy.',
    7,
    true
  ),
  (
    'tpl-navy-gold',
    'Alta Dirección (Midnight Navy & Gold)',
    'navy_gold',
    'DIPLOMA DE ALTA DIRECCIÓN',
    'Otorgado en reconocimiento al dominio ejecutivo en liderazgo estratégico, toma de decisiones y arquitectura empresarial.',
    7,
    false
  ),
  (
    'tpl-swiss-minimal',
    'Minimalista Suizo Moderno (Monograph)',
    'swiss_minimal',
    'CREDENCIAL EJECUTIVA VERIFICABLE',
    'Acredita la culminación integral de las sesiones aplicadas y entregables estratégicos del programa.',
    7,
    false
  )
on conflict (slug) do update
set
  name = excluded.name,
  design_key = excluded.design_key,
  header_kicker = excluded.header_kicker,
  academic_legend = excluded.academic_legend;

-- Primer Taller Real: Starmedica / 09-DICIEMBRE + Cursos Personalizados en cursos/
insert into public.programs (
  slug,
  kind,
  client_name,
  client_slug,
  version_folder,
  content_path,
  presentation_path,
  access_code,
  title,
  subtitle,
  description,
  category,
  duration_hours,
  is_public,
  has_certificate,
  start_date,
  end_date,
  cert_grace_days,
  status,
  cover_url,
  syllabus
)
values
  (
    'taller-starmedica-09-diciembre',
    'workshop',
    'Starmedica',
    'starmedica',
    '09-DICIEMBRE',
    '/talleres/starmedica/09-DICIEMBRE/index.html',
    '/talleres/starmedica/09-DICIEMBRE/presentacion.html',
    'STARMEDICA-09DIC',
    'Comunica. Conecta. Impacta. — Presentación Ejecutiva de Informes',
    'Entrenamiento corporativo para Equipo Líder Starmedica: Foco – Prueba – Decisión, Lenguaje Corporal e IA.',
    'Taller ejecutivo personalizado de 2 jornadas para líderes de Starmedica. Entrena estructura de informes ante Junta Directiva y Cuerpo Médico, presencia escénica, feedback de alto valor y diseño asistido por Inteligencia Artificial.',
    'salud-ejecutiva',
    8,
    true,
    true,
    '2026-12-08T00:00:00-05:00',
    '2026-12-16T23:59:59-05:00',
    7,
    'active',
    '/images/gallery/Entrenamientos/felicoach_01.jpg',
    '[
      {"id":"d1","title":"Día 1 · Diagnóstico en Escena, Cajita de Feedback y Estructura Foco–Prueba–Decisión","duration":"4h (práctica + preparación)","summary":"Exposición inicial de 5 min, técnica ante Junta Directiva y Médicos, y rediseño con IA."},
      {"id":"d2","title":"Día 2 · Presencia Escénica, Lenguaje Corporal y Blindaje ante Preguntas","duration":"4h (práctica + cierre)","summary":"Ronda evolucionada con IA, feedback hablado motivador, rúbrica 1–5 y reglas de oro."}
    ]'::jsonb
  ),
  (
    'curso-arquitectura-empresarial-2026',
    'course',
    'FeliCoach Executive',
    'felicoach-ejecutivo',
    '2026-DICIEMBRE',
    '/cursos/felicoach-ejecutivo/2026-DICIEMBRE/index.html',
    '',
    'FELICOACH-2026',
    'Arquitectura Empresarial y Escala en EE. UU.',
    'De dueño-operador saturado a director de una empresa formal, rentable y estructurada.',
    'Programa personalizado de 6 módulos sobre claridad financiera, estructura de roles, procesos, ventas consultivas y hoja de ruta a 90 días.',
    'negocios',
    16,
    true,
    true,
    '2026-12-01T00:00:00-05:00',
    '2026-12-31T23:59:59-05:00',
    7,
    'active',
    '/images/gallery/Entrenamientos/felicoach_02.jpg',
    '[
      {"id":"m1","title":"1. Diagnóstico de Cuellos de Botella","duration":"2.5h","summary":"Auditoría real de fugas operativas, tiempo del fundador y márgenes netos."},
      {"id":"m2","title":"2. Claridad Financiera y Precios","duration":"3h","summary":"Ingeniería de costos, flujo de caja semanal y separación de finanzas."},
      {"id":"m3","title":"3. Estructura de Roles y Procesos","duration":"2.5h","summary":"Organigrama funcional, manuales ligeros y delegación con métricas."},
      {"id":"m4","title":"4. Hoja de Ruta Estratégica a 90 Días","duration":"3h","summary":"OKRs trimestrales y tablero de mando ejecutivo."},
      {"id":"m5","title":"5. Ventas Consultivas y Retención","duration":"2.5h","summary":"Conversaciones de cierre ético y seguimiento sistemático."},
      {"id":"m6","title":"6. Gobierno y Escala Sostenible","duration":"2.5h","summary":"Ritmo semanal de rendición de cuentas y autonomía."}
    ]'::jsonb
  ),
  (
    'curso-automatizaciones-ia-2026',
    'course',
    'FeliCoach IA Lab',
    'felicoach-ia',
    '2026-DICIEMBRE',
    '/cursos/felicoach-ia/2026-DICIEMBRE/index.html',
    '',
    'IA-2026',
    'Automatizaciones con IA para Dueños de Negocio',
    'Implementa asistentes de IA, CRM automatizado y seguimiento 24/7 sin multiplicar nómina.',
    'Curso personalizado práctico para conectar WhatsApp, CRM, correo y agentes de Inteligencia Artificial entrenados con datos reales de tu operación.',
    'ia',
    14,
    true,
    true,
    '2026-12-01T00:00:00-05:00',
    '2026-12-31T23:59:59-05:00',
    7,
    'active',
    '/images/gallery/Entrenamientos/felicoach_08.jpg',
    '[
      {"id":"m1","title":"1. Mapeo de Procesos Automatizables","duration":"2.5h","summary":"Detección de tareas repetitivas de alto retorno."},
      {"id":"m2","title":"2. Captura y Seguimiento Automático 24/7","duration":"3h","summary":"Embudos sin fugas directo a tu CRM."},
      {"id":"m3","title":"3. Flujos Inteligentes en WhatsApp y Email","duration":"3h","summary":"Confirmación de citas, recordatorios y reactivación."},
      {"id":"m4","title":"4. Agentes de IA con Datos de tu Negocio","duration":"3h","summary":"Asistentes de atención y soporte interno."},
      {"id":"m5","title":"5. Tableros de Control y Gobernanza","duration":"2.5h","summary":"Monitoreo, seguridad de accesos y adopción del equipo."}
    ]'::jsonb
  )
on conflict (slug) do update
set
  title = excluded.title,
  subtitle = excluded.subtitle,
  description = excluded.description,
  content_path = excluded.content_path,
  presentation_path = excluded.presentation_path,
  start_date = excluded.start_date,
  end_date = excluded.end_date;

-- Vincular plantilla clínica y aliado Starmedica al taller Starmedica 09-DICIEMBRE
update public.programs
set
  template_id = (select id from public.certificate_templates where slug = 'tpl-clinical-starmedica' limit 1),
  ally_ids = coalesce(
    (select jsonb_agg(id) from public.allies where slug in ('starmedica', 'felicoach-academy')),
    '[]'::jsonb
  )
where slug = 'taller-starmedica-09-diciembre';

-- Semilla para public.courses (usada en la sección de cursos de index.html y /en/)
insert into public.courses (slug, title, subtitle, category, level, duration_hours, modules_count, badge, cover_url, sort_order, description)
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
    '/images/gallery/Entrenamientos/felicoach_02.jpg',
    1,
    'Domina las 6 fases del Método FeliCoach para ordenar finanzas, definir roles, estructurar procesos y construir un plan de crecimiento a 90 días.'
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
    '/images/gallery/Entrenamientos/felicoach_08.jpg',
    2,
    'Curso aplicado para conectar WhatsApp, CRM, correo y agentes de Inteligencia Artificial entrenados con la información real de tu empresa.'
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
    '/images/gallery/Entrenamientos/felicoach_01.jpg',
    3,
    'Basado en el modelo original de Carlos Molano con más de 500 líderes entrenados en Colombia, México y Estados Unidos.'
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
    '/images/portfolio/offer/Logo-WolfAuction.png',
    4,
    'Estructura legal y financieramente un negocio de inversión y reventa en subastas de Estados Unidos.'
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
    '/images/portfolio/offer/Emerge_Hacia_tu_Grandeza_Carlos_Molano.jpg',
    5,
    'Inspirado en los libros Emerge Hacia Tu Grandeza y Cuando Soltar Lo Cambia Todo.'
  )
on conflict (slug) do update
set
  title = excluded.title,
  subtitle = excluded.subtitle,
  cover_url = excluded.cover_url,
  description = excluded.description;

-- RPC segura para suscripción al boletín desde anónimo o autenticado (sin errores 401/409)
create or replace function public.subscribe_newsletter(
  p_email text,
  p_full_name text default '',
  p_topics text[] default array['negocios','ia','liderazgo']
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.content_subscriptions (user_id, email, full_name, topics, is_active)
  values (auth.uid(), lower(trim(p_email)), coalesce(trim(p_full_name), ''), coalesce(p_topics, array['negocios','ia','liderazgo']), true)
  on conflict (email) do update
  set
    user_id = coalesce(public.content_subscriptions.user_id, excluded.user_id),
    full_name = case when excluded.full_name <> '' then excluded.full_name else public.content_subscriptions.full_name end,
    topics = excluded.topics,
    is_active = true,
    updated_at = now();
end;
$$;
grant execute on function public.subscribe_newsletter(text, text, text[]) to anon, authenticated;

-- ============================================================================
-- 14. TIENDA PÚBLICA TIPO SHOPIFY CONFIGURABLE DESDE ADMIN (store_products / store_orders / store_settings)
-- ============================================================================
create table if not exists public.store_products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  subtitle text default '',
  description text default '',
  category text not null default 'libros',
  badge text default '',
  format_label text default 'Físico · Digital · Audiolibro',
  price_amount numeric(12,2) not null default 0,
  compare_at_price numeric(12,2),
  currency text not null default 'USD',
  stock integer not null default 100,
  cover_url text default '',
  checkout_url text default '',
  external_url text default '',
  is_active boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 1,
  variants jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id text primary key default 'default',
  store_name text not null default 'FeliCoach Store',
  store_tagline text not null default 'Libros, herramientas y programas oficiales de Carlos Molano.',
  currency text not null default 'USD',
  whatsapp_number text default '12145368516',
  shipping_note text default 'Envíos físicos a EE. UU. y Colombia · Acceso digital inmediato por correo.',
  payment_instructions text default 'Pago seguro vía enlace de checkout, Stripe, Zelle o coordinación directa por WhatsApp.',
  is_store_open boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.store_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text default '',
  customer_city text default '',
  shipping_address text default '',
  notes text default '',
  items jsonb not null default '[]'::jsonb,
  total_amount numeric(12,2) not null default 0,
  currency text not null default 'USD',
  payment_method text not null default 'checkout_link',
  status text not null default 'pending' check (status in ('pending','paid','shipped','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.store_products enable row level security;
alter table public.store_settings enable row level security;
alter table public.store_orders enable row level security;

drop policy if exists "Public can read active store products" on public.store_products;
create policy "Public can read active store products"
  on public.store_products for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin manages store products" on public.store_products;
create policy "Admin manages store products"
  on public.store_products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings"
  on public.store_settings for select to anon, authenticated
  using (true);

drop policy if exists "Admin manages store settings" on public.store_settings;
create policy "Admin manages store settings"
  on public.store_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Anyone can create store order" on public.store_orders;
create policy "Anyone can create store order"
  on public.store_orders for insert to anon, authenticated
  with check (true);

drop policy if exists "Admin manages store orders" on public.store_orders;
create policy "Admin manages store orders"
  on public.store_orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.store_products, public.store_settings to anon, authenticated;
grant insert on public.store_orders to anon, authenticated;
grant all on public.store_products, public.store_settings, public.store_orders to authenticated;

-- ============================================================================
-- 15. HARDENING DE SEGURIDAD (Anti-Escalación de Roles + Verificador sin PII)
-- ============================================================================
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_allowlisted boolean;
begin
  -- Si la operación la ejecuta un Admin Master o un proceso interno sin auth.uid() (ej. handle_new_user)
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select exists (
      select 1 from public.admin_emails where lower(email) = lower(coalesce(new.email, ''))
    ) into v_is_allowlisted;
    if not v_is_allowlisted then
      new.role := 'student';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.role is distinct from old.role then
      new.role := old.role;
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before insert or update on public.profiles
  for each row execute function public.guard_profile_role();

-- Restringir SELECT de certificate_requests para evitar enumeración pública de PII
drop policy if exists "Lectura de certificados propios, firmados o admin" on public.certificate_requests;
drop policy if exists "Lectura de certificados propios o admin" on public.certificate_requests;
create policy "Lectura de certificados propios o admin"
  on public.certificate_requests for select
  to authenticated
  using (
    auth.uid() = user_id
    or public.is_admin()
  );

-- RPC pública segura para verificar un certificado por código exacto sin exponer documentos de identidad
create or replace function public.verify_certificate_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.certificate_requests%rowtype;
  v_snap jsonb;
begin
  select *
  into v_row
  from public.certificate_requests
  where upper(certificate_code) = upper(trim(coalesce(p_code, '')))
    and status = 'approved_signed'
  limit 1;

  if not found then
    return null;
  end if;

  v_snap := coalesce(v_row.snapshot_data, '{}'::jsonb) - 'recipient_document';

  return jsonb_build_object(
    'certificate_code', v_row.certificate_code,
    'recipient_name', v_row.recipient_name,
    'recipient_city', v_row.recipient_city,
    'recipient_profession', v_row.recipient_profession,
    'recipient_company', v_row.recipient_company,
    'program_title', v_row.program_title,
    'hours', v_row.hours,
    'design_key', v_row.design_key,
    'status', v_row.status,
    'signed_at', v_row.signed_at,
    'snapshot_data', v_snap
  );
end;
$$;
grant execute on function public.verify_certificate_by_code(text) to anon, authenticated;

-- Recargar caché de esquema PostgREST inmediatamente tras crear las tablas
notify pgrst, 'reload schema';
