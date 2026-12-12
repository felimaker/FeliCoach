-- ============================================================================
-- FELICOACH SECURITY LINTER FIXES · MIGRACIÓN 010
-- Resuelve de forma segura y sin romper la web pública los warnings del
-- Database Linter de Supabase:
--   1. function_search_path_mutable en public.set_updated_at
--   2. public_bucket_allows_listing en storage.buckets / academy-assets (+ MIME)
--   3. rls_policy_always_true en public.store_orders
--   4. Trigger functions SECURITY DEFINER (guard_profile_role / handle_new_user)
--   5. Separar políticas SELECT to anon para revocar anon EXECUTE en is_admin()
--   6. Endurecer handle_new_user() quitando escalación si profiles está vacía
-- ============================================================================

-- 1. Fijar search_path en public.set_updated_at()
alter function public.set_updated_at() set search_path = public;

-- 2. Cerrar listado anónimo de archivos en bucket público academy-assets
--    (Las URLs directas siguen funcionando porque el bucket es public = true)
drop policy if exists "Lectura publica de logos y firmas" on storage.objects;
drop policy if exists "Solo admin lista archivos de academy-assets" on storage.objects;
create policy "Solo admin lista archivos de academy-assets"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'academy-assets' and public.is_admin());

-- Restringir bucket a imágenes seguras (máx. 5 MB, bloquea SVG/HTML ejecutables)
update storage.buckets
set
  file_size_limit = 5242880,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
where id = 'academy-assets';

-- 3. Endurecer RLS INSERT en public.store_orders (reemplaza WITH CHECK (true))
drop policy if exists "Anyone can create store order" on public.store_orders;
create policy "Anyone can create store order"
  on public.store_orders for insert
  to anon, authenticated
  with check (
    length(trim(coalesce(order_code, ''))) > 2
    and length(trim(coalesce(customer_name, ''))) > 1
    and length(trim(coalesce(customer_email, ''))) > 3
    and customer_email like '%@%.%'
    and total_amount >= 0
    and jsonb_typeof(coalesce(items, '[]'::jsonb)) = 'array'
    and jsonb_array_length(coalesce(items, '[]'::jsonb)) > 0
  );

-- 4. Endurecer handle_new_user(): solo public.admin_emails otorga rol admin
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_allowlisted boolean;
  v_role text;
begin
  select exists (
    select 1 from public.admin_emails where lower(email) = lower(coalesce(new.email, ''))
  ) into v_is_allowlisted;

  if v_is_allowlisted then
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

-- 5. Revocar ejecución HTTP/RPC de funciones de trigger (los triggers siguen funcionando)
revoke execute on function public.guard_profile_role() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 6. Separar políticas SELECT to anon vs authenticated para revocar anon EXECUTE en is_admin()
-- 6a. public.programs
drop policy if exists "Lectura de programas disponibles o asignados" on public.programs;
drop policy if exists "Lectura anonima de programas publicos" on public.programs;
create policy "Lectura anonima de programas publicos"
  on public.programs for select
  to anon
  using (is_public = true);

create policy "Lectura de programas disponibles o asignados"
  on public.programs for select
  to authenticated
  using (
    is_public = true
    or public.is_admin()
    or exists (
      select 1 from public.access_requests ar
      where ar.program_id = public.programs.id
        and ar.user_id = auth.uid()
    )
  );

-- 6b. public.courses
drop policy if exists "Cursos publicados visibles para todos" on public.courses;
drop policy if exists "Cursos publicados visibles para anon" on public.courses;
drop policy if exists "Cursos publicados visibles para usuarios o admin" on public.courses;
create policy "Cursos publicados visibles para anon"
  on public.courses for select
  to anon
  using (is_published = true);

create policy "Cursos publicados visibles para usuarios o admin"
  on public.courses for select
  to authenticated
  using (is_published = true or public.is_admin());

-- 6c. public.social_links
drop policy if exists "Lectura publica de enlaces sociales activos" on public.social_links;
drop policy if exists "Lectura anonima de enlaces sociales activos" on public.social_links;
drop policy if exists "Lectura de enlaces sociales para usuarios o admin" on public.social_links;
create policy "Lectura anonima de enlaces sociales activos"
  on public.social_links for select
  to anon
  using (is_active = true);

create policy "Lectura de enlaces sociales para usuarios o admin"
  on public.social_links for select
  to authenticated
  using (is_active = true or public.is_admin());

-- 6d. public.store_products
drop policy if exists "Public can read active store products" on public.store_products;
drop policy if exists "Anon can read active store products" on public.store_products;
drop policy if exists "Authenticated can read active store products or admin" on public.store_products;
create policy "Anon can read active store products"
  on public.store_products for select
  to anon
  using (is_active = true);

create policy "Authenticated can read active store products or admin"
  on public.store_products for select
  to authenticated
  using (is_active = true or public.is_admin());

-- Ahora sí: anon ya no necesita llamar public.is_admin()
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

notify pgrst, 'reload schema';
