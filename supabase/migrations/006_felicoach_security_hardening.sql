-- ============================================================================
-- FELICOACH SECURITY HARDENING · MIGRACIÓN 006
-- Cierra escritura pública en certificates, revoca SELECT anónimo innecesario
-- y reafirma protección de profiles.role y verificación segura vía RPC.
-- ============================================================================

-- 1. Cerrar escritura no autorizada en tabla clásica public.certificates
drop policy if exists "Verificación pública de certificados" on public.certificates;
drop policy if exists "Usuarios ven y emiten sus certificados" on public.certificates;
drop policy if exists "Lectura de certificados propios o admin (legacy)" on public.certificates;
drop policy if exists "Solo admin emite o modifica certificados (legacy)" on public.certificates;

create policy "Lectura de certificados propios o admin (legacy)"
  on public.certificates for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "Solo admin emite o modifica certificados (legacy)"
  on public.certificates for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Revocar SELECT anónimo directo en tablas privadas / PII
revoke select on public.access_requests from anon;
revoke select on public.certificate_requests from anon;
revoke select on public.certificates from anon;

-- 3. Asegurar que verify_certificate_by_code cubra ambas tablas sin listar PII ni cédulas
create or replace function public.verify_certificate_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.certificate_requests%rowtype;
  v_leg public.certificates%rowtype;
  v_snap jsonb;
begin
  select *
  into v_row
  from public.certificate_requests
  where upper(certificate_code) = upper(trim(coalesce(p_code, '')))
    and status = 'approved_signed'
  limit 1;

  if found then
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
  end if;

  select *
  into v_leg
  from public.certificates
  where upper(certificate_code) = upper(trim(coalesce(p_code, '')))
  limit 1;

  if found then
    return jsonb_build_object(
      'certificate_code', v_leg.certificate_code,
      'recipient_name', v_leg.recipient_name,
      'recipient_city', v_leg.recipient_city,
      'recipient_profession', v_leg.recipient_profession,
      'recipient_company', '',
      'program_title', v_leg.course_title,
      'hours', v_leg.hours,
      'design_key', 'editorial',
      'status', 'approved_signed',
      'signed_at', v_leg.issued_at,
      'snapshot_data', '{}'::jsonb
    );
  end if;

  return null;
end;
$$;
grant execute on function public.verify_certificate_by_code(text) to anon, authenticated;

notify pgrst, 'reload schema';
