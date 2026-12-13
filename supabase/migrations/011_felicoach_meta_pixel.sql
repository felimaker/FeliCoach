-- ============================================================================
-- FELICOACH · META PIXEL (FACEBOOK PIXEL) & ANALÍTICA GLOBAL (011)
-- Agrega campos públicos de rastreo a site_settings (solo IDs públicos,
-- nunca tokens privados CAPI) administrables desde Admin -> Social -> Píxeles.
-- ============================================================================

alter table public.site_settings
  add column if not exists meta_pixel_id text not null default '',
  add column if not exists ga4_measurement_id text not null default '',
  add column if not exists tracking_enabled boolean not null default true;

notify pgrst, 'reload schema';
