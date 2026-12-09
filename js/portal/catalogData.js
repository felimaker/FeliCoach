// ============================================================================
// FeliCoach Academy · Catálogo Semilla Modular (Sincronizado con Migración 001)
// ============================================================================

export const DEFAULT_COURSES = [
  {
    id: 'c-arquitectura-eeuu',
    slug: 'arquitectura-empresarial-eeuu',
    title: 'Arquitectura Empresarial y Escala en EE. UU.',
    subtitle: 'De dueño-operador saturado a director de una empresa formal, rentable y estructurada.',
    category: 'negocios',
    categoryLabel: 'Negocios & Estrategia',
    level: 'Ejecutivo',
    duration_hours: 16,
    modules_count: 6,
    badge: 'Certificable · 16h',
    cover_url: '/images/gallery/Entrenamientos/felicoach_02.jpg',
    description:
      'Domina las 6 fases del Método FeliCoach para ordenar finanzas, definir roles, estructurar procesos y construir un plan de crecimiento a 90 días en el mercado estadounidense.',
    syllabus: [
      { id: 'm1', title: '1. Diagnóstico de Cuellos de Botella', duration: '2.5h', summary: 'Auditoría real de fugas operativas, tiempo del fundador y márgenes netos.' },
      { id: 'm2', title: '2. Claridad Financiera y Precios', duration: '3h', summary: 'Ingeniería de costos, flujo de caja semanal y separación de finanzas personales.' },
      { id: 'm3', title: '3. Estructura de Roles y Procesos', duration: '2.5h', summary: 'Organigrama funcional, manuales ligeros y delegación con métricas.' },
      { id: 'm4', title: '4. Hoja de Ruta Estratégica a 90 Días', duration: '3h', summary: 'OKRs trimestrales y tablero de mando para dueños de negocio.' },
      { id: 'm5', title: '5. Ventas Consultivas y Retención', duration: '2.5h', summary: 'Conversaciones de cierre ético y seguimiento sistemático.' },
      { id: 'm6', title: '6. Gobierno y Escala Sostenible', duration: '2.5h', summary: 'Ritmo semanal de rendición de cuentas y autonomía del equipo.' }
    ]
  },
  {
    id: 'c-automatizaciones-ia',
    slug: 'automatizaciones-ia-negocios',
    title: 'Automatizaciones con IA para Dueños de Negocio',
    subtitle: 'Implementa asistentes de IA, CRM automatizado y seguimiento 24/7 sin multiplicar nómina.',
    category: 'ia',
    categoryLabel: 'Inteligencia Artificial',
    level: 'Práctico',
    duration_hours: 14,
    modules_count: 5,
    badge: 'Certificable · 14h',
    cover_url: '/images/gallery/Entrenamientos/felicoach_08.jpg',
    description:
      'Curso aplicado para conectar WhatsApp, CRM, correo y agentes de Inteligencia Artificial (Make, n8n, Zapier) entrenados con la información real de tu empresa.',
    syllabus: [
      { id: 'm1', title: '1. Mapeo de Procesos Automatizables', duration: '2.5h', summary: 'Cómo detectar tareas repetitivas de alto retorno en marketing, ventas y operación.' },
      { id: 'm2', title: '2. Captura y Seguimiento Automático 24/7', duration: '3h', summary: 'Embudos sin fugas desde formularios y anuncios directo a tu CRM.' },
      { id: 'm3', title: '3. Flujos Inteligentes en WhatsApp y Email', duration: '3h', summary: 'Confirmación de citas, recordatorios y reactivación de prospectos.' },
      { id: 'm4', title: '4. Agentes de IA con Datos de tu Negocio', duration: '3h', summary: 'Entrenamiento de asistentes de atención y soporte interno.' },
      { id: 'm5', title: '5. Tableros de Control y Gobernanza', duration: '2.5h', summary: 'Monitoreo de errores, seguridad de accesos y adopción del equipo.' }
    ]
  },
  {
    id: 'c-liderazgo-ejecutivo',
    slug: 'liderazgo-transformacional-ejecutivo',
    title: 'Liderazgo Transformacional e Inteligencia Emocional',
    subtitle: 'Responsabilidad radical, dominio emocional bajo presión y equipos de alto impacto.',
    category: 'liderazgo',
    categoryLabel: 'Liderazgo Corporativo',
    level: 'Intensivo',
    duration_hours: 24,
    modules_count: 6,
    badge: 'Insignia · 24h',
    cover_url: '/images/gallery/Entrenamientos/felicoach_01.jpg',
    description:
      'Basado en el modelo original de Carlos Molano con más de 500 líderes entrenados en Colombia, México y Estados Unidos. Alinea mentalidad, comunicación y resultados.',
    syllabus: [
      { id: 'm1', title: '1. Autoliderazgo y Responsabilidad Radical', duration: '4h', summary: 'Salir del modo víctima o excusa para asumir el control total de resultados.' },
      { id: 'm2', title: '2. Ruptura de Creencias Limitantes', duration: '4h', summary: 'Neurocoaching aplicado a los techos invisibles del líder.' },
      { id: 'm3', title: '3. Inteligencia Emocional bajo Presión', duration: '4h', summary: 'Regulación del estrés ejecutivo y calma estratégica en crisis.' },
      { id: 'm4', title: '4. Comunicación Honesta y Sin Fricción', duration: '4h', summary: 'Conversaciones difíciles, acuerdos claros y eliminación de silos.' },
      { id: 'm5', title: '5. De Individuos a Sistema de Equipo', duration: '4h', summary: 'Cohesión, confianza activa y compromiso compartido.' },
      { id: 'm6', title: '6. Plan de Legado y Acción a 90 Días', duration: '4h', summary: 'Integración personal, familiar y empresarial con métricas.' }
    ]
  },
  {
    id: 'c-wolfauction',
    slug: 'wolfauction-subastas-estrategicas',
    title: 'WolfAuction · Subastas Estratégicas en EE. UU.',
    subtitle: 'Fórmula Empresa + Crédito = Capital en 5 nichos rentables del mercado norteamericano.',
    category: 'patrimonio',
    categoryLabel: 'Inversión & Patrimonio',
    level: 'Estratégico',
    duration_hours: 18,
    modules_count: 6,
    badge: 'Certificable · 18h',
    cover_url: '/images/portfolio/offer/Logo-WolfAuction.png',
    description:
      'Aprende a estructurar legal y financieramente un negocio de inversión y reventa en subastas de Estados Unidos: vehículos, liquidaciones, industria y equipos biomédicos.',
    syllabus: [
      { id: 'm1', title: '1. Mentalidad WolfAuctioneer y Base Legal', duration: '3h', summary: 'Registro de LLC, cuenta bancaria comercial y separación financiera.' },
      { id: 'm2', title: '2. Reglas del Mercado y Oferta Máxima', duration: '3h', summary: 'Plataformas, comisiones, costos ocultos y cálculo de margen real.' },
      { id: 'm3', title: '3. Nichos Vehículos y Liquidación de Almacenes', duration: '3h', summary: 'Lectura de reportes, títulos, pallets y reventa multicanal.' },
      { id: 'm4', title: '4. Nichos Industrial, Coleccionables y Biomédico', duration: '3h', summary: 'Equipos de alto margen, logística especializada y debida diligencia.' },
      { id: 'm5', title: '5. Crédito Empresarial, Impuestos y Capital', duration: '3h', summary: 'Apalancamiento responsable para escalar inventario.' },
      { id: 'm6', title: '6. IA para Subastas y Plan de 90 Días', duration: '3h', summary: 'Automatización de análisis de lotes, inventario y delegación.' }
    ]
  },
  {
    id: 'c-emerge-grandeza',
    slug: 'emerge-raices-y-grandeza',
    title: 'Masterclass · Emerge Hacia Tu Grandeza & Orden Familiar',
    subtitle: 'Sana tus raíces, libera el ruido mental y alinea tu paz personal con tu prosperidad.',
    category: 'familia',
    categoryLabel: 'Transformación & Familia',
    level: 'Transformacional',
    duration_hours: 10,
    modules_count: 5,
    badge: 'Certificable · 10h',
    cover_url: '/images/portfolio/offer/Emerge_Hacia_tu_Grandeza_Carlos_Molano.jpg',
    description:
      'Inspirado en los libros Emerge Hacia Tu Grandeza y Cuando Soltar Lo Cambia Todo. Un recorrido profundo por el orden sistémico familiar, la pareja y la libertad interior.',
    syllabus: [
      { id: 'm1', title: '1. Sobrevivir No Es Vivir', duration: '2h', summary: 'Identificación de jaulas mentales y la trampa del confort.' },
      { id: 'm2', title: '2. Papá, Mamá y el Orden Sistémico', duration: '2h', summary: 'Sanar las conversaciones silenciosas que impactan tus finanzas y relaciones.' },
      { id: 'm3', title: '3. Cuando Soltar Lo Cambia Todo', duration: '2h', summary: 'Apagar el ruido mental y soltar el control rígido.' },
      { id: 'm4', title: '4. Acuerdos Conscientes en Pareja y Casa', duration: '2h', summary: 'Liderar con ejemplo, límites con amor y visión compartida.' },
      { id: 'm5', title: '5. Tu Legado Comienza Hoy', duration: '2h', summary: 'Rituales diarios de enfoque, presencia y expansión.' }
    ]
  }
];

export const SUBSCRIPTION_TOPICS = [
  { id: 'negocios', label: 'Estructura Empresarial y Finanzas en EE. UU.' },
  { id: 'ia', label: 'Automatizaciones e Inteligencia Artificial Aplicada' },
  { id: 'liderazgo', label: 'Liderazgo Transformacional y Equipos' },
  { id: 'patrimonio', label: 'WolfAuction, Subastas y Creación de Patrimonio' },
  { id: 'familia', label: 'Orden Familiar, Pareja y Crecimiento Personal' }
];
