-- ============================================================================
-- Migración 007 · Unificación de Linktree y Landings bajo /instagram/
-- Idempotente: actualiza rutas /lp/* -> /instagram/*, limpia fotos de
-- entrenamientos para mostrar iconos modernos, destaca Entrenamiento de
-- Transformación como "Más Popular" y deja enlace WhatsApp como "WhatsApp".
-- ============================================================================

insert into public.social_links (slug, title, subtitle, badge, url, image_url, is_featured, sort_order, is_active)
values
  (
    'pack-videos',
    'Quiero el pack para hacer videos',
    'Sistema completo de guiones con IA, flujo de grabación y kit recomendado para crear contenido profesional.',
    'Pack Videos',
    '/instagram/pack-videos.html',
    '',
    false,
    1,
    true
  ),
  (
    'curso-ia',
    'Quiero el curso de IA',
    'FeliCoach AI Academy · Domina la Inteligencia Artificial aplicada, automatizaciones y proyectos reales.',
    'Academia IA',
    '/instagram/curso-ia.html',
    '',
    false,
    2,
    true
  ),
  (
    'comprar-libro',
    'Quiero comprar un libro',
    'Emerge Hacia Tu Grandeza & Cuando Soltar Lo Cambia Todo (Físico, Digital y Audiolibro).',
    'Libros Oficiales',
    '/instagram/libros.html',
    '',
    false,
    3,
    true
  ),
  (
    'entrenamiento',
    'Quiero un entrenamiento',
    'Entrenamiento de Transformación y Liderazgo · Talleres Corporativos y Mentoría 1:1.',
    'Más Popular',
    '/instagram/entrenamientos.html',
    '',
    true,
    4,
    true
  ),
  (
    'whatsapp-directo',
    'WhatsApp',
    'Escríbenos directamente para resolver dudas, agendar diagnóstico o solicitar cotización.',
    'Directo',
    'https://wa.me/14695596166?text=Hola%20Carlos%2C%20vengo%20desde%20felicoach.com%2Finstagram%20y%20quiero%20informaci%C3%B3n.',
    '',
    false,
    5,
    true
  )
on conflict (slug) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  badge = excluded.badge,
  url = excluded.url,
  image_url = excluded.image_url,
  is_featured = excluded.is_featured,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active,
  updated_at = now();

notify pgrst, 'reload schema';
