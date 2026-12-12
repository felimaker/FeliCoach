-- ============================================================================
-- Migración 009 · Portadas Conceptuales por Título de Programa
-- Reemplaza rutas genéricas de galería por portadas profesionales dedicadas
-- para cada curso y taller oficial.
-- ============================================================================

update public.programs
set cover_url = '/images/programs/cover-liderazgo-transformacional.jpg'
where slug = 'liderazgo-transformacional-basico-32h'
  and (cover_url is null or cover_url like '/images/gallery/Entrenamientos/%');

update public.programs
set cover_url = '/images/programs/cover-comunica-conecta-impacta.jpg'
where slug = 'taller-starmedica-09-diciembre'
  and (cover_url is null or cover_url like '/images/gallery/Entrenamientos/%');

update public.programs
set cover_url = '/images/programs/cover-arquitectura-empresarial.jpg'
where slug = 'curso-arquitectura-empresarial-2026'
  and (cover_url is null or cover_url like '/images/gallery/Entrenamientos/%');

update public.programs
set cover_url = '/images/programs/cover-ai-nextgen.jpg'
where slug = 'ai-nextgen-2026'
  and (cover_url is null or cover_url like '/images/gallery/Entrenamientos/%');

update public.programs
set cover_url = '/images/programs/cover-automatizaciones-ia.jpg'
where slug = 'curso-automatizaciones-ia-2026'
  and (cover_url is null or cover_url like '/images/gallery/Entrenamientos/%');

notify pgrst, 'reload schema';
