-- ============================================================================
-- Migración 008 · Control de Registro Público por Programa + WhatsApp Directo
-- Agrega `registration_open` (false por defecto: muestra "Más información -> WhatsApp",
-- true cuando el administrador habilita "Registrarse" desde el Panel Admin).
-- ============================================================================

alter table public.programs
  add column if not exists registration_open boolean not null default false;

update public.programs
set registration_open = false
where registration_open is null;

notify pgrst, 'reload schema';
