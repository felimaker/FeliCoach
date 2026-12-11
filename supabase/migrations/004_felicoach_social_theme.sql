-- ============================================================================
-- FELICOACH · MÓDULO SOCIAL (felicoach.com/instagram), LEADS SMTP Y TEMA GLOBAL (004)
-- ============================================================================

-- 1. CONFIGURACIÓN GLOBAL DEL SITIO Y TEMA ACTIVO (5 diseños profesionales)
create table if not exists public.site_settings (
  id text primary key default 'default',
  active_theme text not null default 'editorial-obsidian' check (
    active_theme in (
      'editorial-obsidian',
      'executive-azure',
      'ivory-gold',
      'emerald-slate',
      'cyber-indigo'
    )
  ),
  site_title text not null default 'FeliCoach · Carlos Molano',
  site_description text default 'Mentoría empresarial, IA aplicada y liderazgo transformacional.',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- 2. PERFIL PÚBLICO SOCIAL (felicoach.com/instagram)
create table if not exists public.social_profile (
  id text primary key default 'default',
  display_name text not null default 'Carlos Molano · FeliCoach',
  handle text not null default '@felicoach',
  bio text not null default 'Mentor de Negocios, IA Aplicada & Liderazgo Transformacional. Dallas, TX · Cali, CO.',
  avatar_url text not null default '/images/site/carlos_molano.jpg',
  whatsapp_number text not null default '14695596166',
  whatsapp_message text not null default 'Hola Carlos, vengo desde tu perfil de Instagram (felicoach.com/instagram) y quiero más información.',
  social_networks jsonb not null default '[
    {"id":"instagram","label":"Instagram","url":"https://instagram.com/felicoach"},
    {"id":"facebook","label":"Facebook","url":"https://facebook.com/felicoach"},
    {"id":"linkedin","label":"LinkedIn","url":"https://linkedin.com/in/felicoach"},
    {"id":"web","label":"Web Oficial","url":"https://felicoach.com"}
  ]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_social_profile_updated_at on public.social_profile;
create trigger trg_social_profile_updated_at
  before update on public.social_profile
  for each row execute function public.set_updated_at();

-- 3. ENLACES TIPO LINKTREE (felicoach.com/instagram)
create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text default '',
  badge text default '',
  url text not null,
  image_url text default '',
  is_featured boolean not null default false,
  sort_order int not null default 1,
  is_active boolean not null default true,
  click_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_social_links_updated_at on public.social_links;
create trigger trg_social_links_updated_at
  before update on public.social_links
  for each row execute function public.set_updated_at();

-- 4. LEADS DE FORMULARIOS DE CONTACTO (4 LANDINGS + LINKTREE)
create table if not exists public.social_leads (
  id uuid primary key default gen_random_uuid(),
  source_page text not null default 'ig',
  interest text default '',
  full_name text not null,
  email text not null,
  phone text default '',
  city_company text default '',
  message text default '',
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  email_sent boolean not null default false,
  email_provider text default '',
  email_error text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_social_leads_updated_at on public.social_leads;
create trigger trg_social_leads_updated_at
  before update on public.social_leads
  for each row execute function public.set_updated_at();

-- RLS
alter table public.site_settings enable row level security;
alter table public.social_profile enable row level security;
alter table public.social_links enable row level security;
alter table public.social_leads enable row level security;

drop policy if exists "Lectura publica de configuracion global" on public.site_settings;
create policy "Lectura publica de configuracion global"
  on public.site_settings for select to anon, authenticated
  using (true);

drop policy if exists "Admin gestiona configuracion global" on public.site_settings;
create policy "Admin gestiona configuracion global"
  on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Lectura publica de perfil social" on public.social_profile;
create policy "Lectura publica de perfil social"
  on public.social_profile for select to anon, authenticated
  using (true);

drop policy if exists "Admin gestiona perfil social" on public.social_profile;
create policy "Admin gestiona perfil social"
  on public.social_profile for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Lectura publica de enlaces sociales activos" on public.social_links;
create policy "Lectura publica de enlaces sociales activos"
  on public.social_links for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin gestiona enlaces sociales" on public.social_links;
create policy "Admin gestiona enlaces sociales"
  on public.social_links for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Registro publico de leads sociales" on public.social_leads;
create policy "Registro publico de leads sociales"
  on public.social_leads for insert to anon, authenticated
  with check (length(trim(email)) > 3 and length(trim(full_name)) > 1);

drop policy if exists "Solo admin gestiona leads sociales" on public.social_leads;
create policy "Solo admin gestiona leads sociales"
  on public.social_leads for select to authenticated
  using (public.is_admin());

drop policy if exists "Solo admin actualiza leads sociales" on public.social_leads;
create policy "Solo admin actualiza leads sociales"
  on public.social_leads for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Solo admin elimina leads sociales" on public.social_leads;
create policy "Solo admin elimina leads sociales"
  on public.social_leads for delete to authenticated
  using (public.is_admin());

-- RPC segura para registrar clics anónimos en enlaces de felicoach.com/instagram
create or replace function public.increment_social_link_click(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.social_links
  set click_count = coalesce(click_count, 0) + 1
  where id = p_link_id;
end;
$$;
grant execute on function public.increment_social_link_click(uuid) to anon, authenticated;

grant select on public.site_settings, public.social_profile, public.social_links to anon, authenticated;
grant insert on public.social_leads to anon, authenticated;
grant all on public.site_settings, public.social_profile, public.social_links, public.social_leads to authenticated;

-- SEMILLAS INICIALES
insert into public.site_settings (id, active_theme)
values ('default', 'editorial-obsidian')
on conflict (id) do nothing;

insert into public.social_profile (id, display_name, handle, bio, avatar_url, whatsapp_number)
values (
  'default',
  'Carlos Molano · FeliCoach',
  '@felicoach',
  'Estructura empresarial, automatización con IA y liderazgo transformacional. Dallas–Fort Worth, TX · Cali, Colombia.',
  '/images/site/carlos_molano.jpg',
  '14695596166'
)
on conflict (id) do nothing;

insert into public.social_links (slug, title, subtitle, badge, url, image_url, is_featured, sort_order, is_active)
values
  (
    'pack-videos',
    'Quiero el pack para hacer videos',
    'Sistema completo de guiones con IA, flujo de grabación y kit recomendado para crear contenido profesional.',
    'Popular',
    '/lp/pack-videos.html',
    '/images/gallery/Entrenamientos/felicoach_08.jpg',
    true,
    1,
    true
  ),
  (
    'curso-ia',
    'Quiero el curso de IA',
    'FeliCoach AI Academy · Domina la Inteligencia Artificial aplicada, automatizaciones y proyectos reales.',
    'Academia IA',
    '/lp/curso-ia.html',
    '/images/gallery/Entrenamientos/felicoach_02.jpg',
    false,
    2,
    true
  ),
  (
    'comprar-libro',
    'Quiero comprar un libro',
    'Emerge Hacia Tu Grandeza & Cuando Soltar Lo Cambia Todo (Físico, Digital y Audiolibro).',
    'Libros Oficiales',
    '/lp/libros.html',
    '/images/portfolio/offer/Emerge_Hacia_tu_Grandeza_Carlos_Molano.jpg',
    false,
    3,
    true
  ),
  (
    'entrenamiento',
    'Quiero un entrenamiento',
    'Liderazgo Transformacional, Talleres Corporativos y Mentoría 1:1 para empresas y equipos.',
    'Ejecutivo',
    '/lp/entrenamientos.html',
    '/images/gallery/Entrenamientos/felicoach_01.jpg',
    false,
    4,
    true
  ),
  (
    'whatsapp-directo',
    'Hablar por WhatsApp (+1 469-559-6166)',
    'Escríbenos directamente para resolver dudas, agendar diagnóstico o solicitar cotización.',
    'Directo',
    'https://wa.me/14695596166?text=Hola%20Carlos%2C%20vengo%20desde%20felicoach.com%2Finstagram%20y%20quiero%20informaci%C3%B3n.',
    '/images/site/carlos_molano.jpg',
    false,
    5,
    true
  )
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
