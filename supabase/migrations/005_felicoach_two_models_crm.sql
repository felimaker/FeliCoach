-- ============================================================================
-- FELICOACH ACADEMY · MIGRACIÓN 005
-- Arquitectura Dual (Selectos & Talleres Presenciales 32h vs Cursos Virtuales)
-- Control Dinámico de Participantes (Asistencia, Ejercicios Diarios, Pagos)
-- Semillas Insignia: AI NextGen (120h) + Liderazgo Transformacional Básico (32h)
-- ============================================================================

-- 1. Extensión de columnas en public.programs
alter table public.programs add column if not exists show_public_qr boolean not null default true;
alter table public.programs add column if not exists delivery_mode text not null default 'virtual_course';
alter table public.programs add column if not exists is_flagship boolean not null default false;
alter table public.programs add column if not exists max_capacity int;
alter table public.programs add column if not exists training_days jsonb not null default '[]'::jsonb;
alter table public.programs add column if not exists production_plan jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'programs_delivery_mode_check'
  ) then
    alter table public.programs
      add constraint programs_delivery_mode_check
      check (delivery_mode in ('select_corporate', 'select_workshop', 'virtual_course'));
  end if;
end $$;

create index if not exists idx_programs_delivery_mode on public.programs(delivery_mode);

-- 2. Tabla de Control Dinámico por Participante en Talleres y Cohortes Selectas
create table if not exists public.workshop_participant_logs (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  attendance_by_day jsonb not null default '{}'::jsonb,
  exercise_responses jsonb not null default '{}'::jsonb,
  exercises_completed_count int not null default 0,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'partial', 'paid', 'corporate_covered')),
  amount_paid numeric not null default 0,
  facilitator_notes text default '',
  certificate_eligible boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, user_id)
);

drop trigger if exists trg_workshop_participant_logs_updated_at on public.workshop_participant_logs;
create trigger trg_workshop_participant_logs_updated_at
  before update on public.workshop_participant_logs
  for each row execute function public.set_updated_at();

create index if not exists idx_wpl_program on public.workshop_participant_logs(program_id);
create index if not exists idx_wpl_user on public.workshop_participant_logs(user_id);

alter table public.workshop_participant_logs enable row level security;

drop policy if exists "Participante lee su propio log de taller" on public.workshop_participant_logs;
create policy "Participante lee su propio log de taller"
  on public.workshop_participant_logs for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Participante guarda sus propios ejercicios de taller" on public.workshop_participant_logs;
create policy "Participante guarda sus propios ejercicios de taller"
  on public.workshop_participant_logs for insert
  to authenticated
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Participante actualiza sus propios ejercicios de taller" on public.workshop_participant_logs;
create policy "Participante actualiza sus propios ejercicios de taller"
  on public.workshop_participant_logs for update
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admin gestiona logs de talleres" on public.workshop_participant_logs;
create policy "Admin gestiona logs de talleres"
  on public.workshop_participant_logs for delete
  to authenticated
  using (public.is_admin());

-- 3. Clasificar programas existentes según modelo dual
update public.programs
set delivery_mode = 'select_corporate',
    max_capacity = coalesce(max_capacity, 15)
where slug = 'taller-starmedica-09-diciembre';

update public.programs
set delivery_mode = 'virtual_course',
    is_flagship = true
where slug = 'ai-nextgen-2026';

update public.programs
set delivery_mode = 'virtual_course'
where slug = 'curso-arquitectura-empresarial-2026';

-- 4. Semilla Oficial del Taller Insignia: Liderazgo Transformacional Nivel Básico (32 horas)
insert into public.programs (
  slug,
  kind,
  delivery_mode,
  is_flagship,
  max_capacity,
  client_name,
  client_slug,
  version_folder,
  content_path,
  access_code,
  show_public_qr,
  title,
  subtitle,
  description,
  category,
  duration_hours,
  is_public,
  has_certificate,
  start_date,
  end_date,
  enrollment_start,
  enrollment_end,
  pricing_config,
  cert_grace_days,
  status,
  cover_url,
  training_days,
  syllabus
)
values (
  'liderazgo-transformacional-basico-32h',
  'workshop',
  'select_workshop',
  true,
  25,
  'FeliCoach · Cohorte Selecta',
  'liderazgo-transformacional',
  'NIVEL-BASICO',
  '/classroom.html?slug=liderazgo-transformacional-basico-32h',
  '3201',
  true,
  'Taller de Liderazgo Transformacional · Nivel Básico (32h)',
  'Entrenamiento presencial intensivo de 4 jornadas (32 horas) con ejercicios vivenciales diarios y certificación oficial.',
  'Taller insignia de transformación personal y liderazgo consciente conducido por Carlos Molano. Cupo selecto con inscripción individual y pago por el taller completo de 32 horas; incluye ejercicios prácticos diarios en plataforma durante cada jornada.',
  'liderazgo',
  32,
  true,
  true,
  '2026-12-15T08:00:00-05:00',
  '2027-02-28T20:00:00-05:00',
  '2026-12-01T00:00:00-05:00',
  '2027-02-28T20:00:00-05:00',
  '{"billing_type":"one_time","price_amount":450,"currency":"USD","billing_interval":"once","label":"Taller Completo (32 Horas · Cupo Selecto)"}'::jsonb,
  15,
  'active',
  '/images/gallery/Entrenamientos/felicoach_01.jpg',
  '[
    {
      "id": "day_1",
      "day_number": 1,
      "title": "Día 1 · Despertar, Consciencia y Responsabilidad Radical",
      "hours": "8h",
      "focus": "Identificación de conversaciones limitantes, ruptura del rol de víctima y contrato personal de compromiso.",
      "exercises": [
        { "id": "d1_e1", "label": "¿Cuál es el resultado principal que vienes a transformar en estas 32 horas?", "placeholder": "Describe tu meta concreta personal, familiar o empresarial..." },
        { "id": "d1_e2", "label": "Diagnóstico de excusas: ¿qué conversación repetitiva has usado para postergar tu siguiente nivel?", "placeholder": "Escribe con total honestidad el patrón que hoy decides soltar..." },
        { "id": "d1_e3", "label": "Mi declaración de Responsabilidad Radical al cierre del Día 1:", "placeholder": "Desde hoy me hago 100% responsable de..." }
      ]
    },
    {
      "id": "day_2",
      "day_number": 2,
      "title": "Día 2 · Inteligencia Emocional y Conversaciones Difíciles",
      "hours": "8h",
      "focus": "Regulación emocional bajo presión, escucha generativa, gestión de quiebres y acuerdos claros.",
      "exercises": [
        { "id": "d2_e1", "label": "Mapa de quiebre: ¿con qué persona o área necesitas tener una conversación pendiente y honesta?", "placeholder": "Persona / área y tema central del acuerdo..." },
        { "id": "d2_e2", "label": "Diseño de conversación: Hecho observable + Impacto + Pedido concreto", "placeholder": "Redacta el guion de tu conversación sin juicios ni ataques..." },
        { "id": "d2_e3", "label": "Aprendizaje emocional clave de las dinámicas del Día 2:", "placeholder": "¿Qué descubriste sobre tu reacción ante la presión?" }
      ]
    },
    {
      "id": "day_3",
      "day_number": 3,
      "title": "Día 3 · Visión, Enrollamiento y Trabajo en Equipo",
      "hours": "8h",
      "focus": "Construcción de confianza activa, liderazgo de servicio, enrollamiento y resultados colectivos.",
      "exercises": [
        { "id": "d3_e1", "label": "Declaración de Visión a 1 año (¿qué quieres ver materializado y con quiénes?):", "placeholder": "Describe tu visión con claridad medible..." },
        { "id": "d3_e2", "label": "Feedback de alto impacto recibido o entregado hoy en equipo:", "placeholder": "Anota el insight más poderoso que te dejó tu equipo..." }
      ]
    },
    {
      "id": "day_4",
      "day_number": 4,
      "title": "Día 4 · Integración y Plan de Acción 30-60-90 Días",
      "hours": "8h",
      "focus": "Consolidación de hábitos, compromisos públicos medibles y cierre certificable del Nivel Básico.",
      "exercises": [
        { "id": "d4_e1", "label": "3 Compromisos innegociables para los próximos 30 días (con fecha y métrica):", "placeholder": "1) ... 2) ... 3) ..." },
        { "id": "d4_e2", "label": "Carta de cierre: ¿quién eres hoy al completar las 32 horas de Nivel Básico?", "placeholder": "Tu declaración final de liderazgo transformacional..." }
      ]
    }
  ]'::jsonb,
  '[
    { "id": "s1", "title": "Jornada 1 · Despertar y Responsabilidad Radical", "duration": "8h", "release_during_enrollment": true, "summary": "Contrato personal, ruptura de paradigmas limitantes y toma de responsabilidad." },
    { "id": "s2", "title": "Jornada 2 · Inteligencia Emocional y Quiebres", "duration": "8h", "release_during_enrollment": true, "summary": "Gestión emocional bajo presión, escucha profunda y conversaciones difíciles." },
    { "id": "s3", "title": "Jornada 3 · Visión, Confianza y Equipos", "duration": "8h", "release_during_enrollment": true, "summary": "Dinámicas vivenciales de enrollamiento, feedback y liderazgo colectivo." },
    { "id": "s4", "title": "Jornada 4 · Integración y Plan 30-60-90", "duration": "8h", "release_during_enrollment": true, "summary": "Declaración final de propósito, compromisos medibles y ceremonia de cierre." }
  ]'::jsonb
)
on conflict (slug) do update set
  delivery_mode = excluded.delivery_mode,
  is_flagship = excluded.is_flagship,
  max_capacity = excluded.max_capacity,
  duration_hours = excluded.duration_hours,
  training_days = excluded.training_days,
  syllabus = excluded.syllabus,
  updated_at = now();
