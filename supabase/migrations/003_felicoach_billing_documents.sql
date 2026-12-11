-- ============================================================================
-- FELICOACH ADMIN · MÓDULO DE DOCUMENTOS Y CUENTAS DE COBRO (MIGRACIÓN 003)
-- Almacena documentos generados (Cuentas de Cobro, variables, liquidación,
-- datos bancarios, declaración Art. 383 y estado de pago) con RLS Solo-Admin.
-- ============================================================================

create table if not exists public.billing_documents (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null default 'cuenta_cobro' check (doc_type in ('cuenta_cobro', 'cotizacion', 'recibo')),
  doc_number text not null unique,
  status text not null default 'draft' check (status in ('draft', 'issued', 'sent', 'paid', 'cancelled')),
  city_date text not null default '',
  issue_date date not null default current_date,
  currency text not null default 'COP',

  -- Prestador / Acreedor ("DEBE A")
  issuer_name text not null default '',
  issuer_doc_label text not null default 'C.C.',
  issuer_doc_number text not null default '',
  issuer_phone text not null default '',
  issuer_email text default '',
  issuer_tax_regime text not null default 'No responsable de IVA (Persona Natural)',

  -- Cliente / Deudor ("LA EMPRESA")
  client_name text not null default '',
  client_nit text default '',
  client_city text default '',
  client_contact text default '',

  -- Concepto, Variables, Detalle de Liquidación y Pago
  concept_text text not null default '',
  metadata_rows jsonb not null default '[]'::jsonb,
  line_items jsonb not null default '[]'::jsonb,
  total_amount numeric(14,2) not null default 0,
  amount_in_words text not null default '',
  bank_info jsonb not null default '{}'::jsonb,

  -- Declaración tributaria, firma y nota contable
  include_sworn_declaration boolean not null default true,
  sworn_declaration_text text not null default '',
  footer_note text default '',
  include_digital_signature boolean not null default true,
  signature_url text default '',
  payload jsonb not null default '{}'::jsonb,

  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_billing_documents_updated_at on public.billing_documents;
create trigger trg_billing_documents_updated_at
  before update on public.billing_documents
  for each row execute function public.set_updated_at();

alter table public.billing_documents enable row level security;

drop policy if exists "Solo admin gestiona documentos contables" on public.billing_documents;
create policy "Solo admin gestiona documentos contables"
  on public.billing_documents for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update, delete on public.billing_documents to authenticated;

notify pgrst, 'reload schema';
