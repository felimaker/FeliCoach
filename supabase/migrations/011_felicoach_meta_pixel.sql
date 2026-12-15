-- ============================================================================
-- FELICOACH · META PIXEL (FACEBOOK PIXEL) & ANALÍTICA GLOBAL (011)
-- Agrega campos públicos de rastreo a site_settings e inicializa el Pixel
-- oficial de FeliCoach (3088689691474214).
-- ============================================================================

alter table public.site_settings
  add column if not exists meta_pixel_id text not null default '3088689691474214',
  add column if not exists ga4_measurement_id text not null default '',
  add column if not exists tracking_enabled boolean not null default true;

update public.site_settings
set meta_pixel_id = '3088689691474214'
where id = 'default' and coalesce(trim(meta_pixel_id), '') = '';

notify pgrst, 'reload schema';
