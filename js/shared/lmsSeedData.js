// ============================================================================
// Datos Semilla Base para FeliCoach Enterprise LMS & Workshops
// Garantiza operación inmediata en dev/prod y sincronización con Supabase
// ============================================================================
import { WORKSHOP_FOLDERS } from '/talleres/index.js';
import { COURSE_FOLDERS } from '/cursos/index.js';

export const AVAILABLE_CONTENT_FOLDERS = [...WORKSHOP_FOLDERS, ...COURSE_FOLDERS];

export const CERTIFICATE_DESIGNS = [
  {
    key: 'editorial',
    name: 'Clásico Editorial FeliCoach',
    subtitle: 'Alabastro cálido, doble filete oro viejo y tipografía serif de prestigio.',
    accent: '#C5A059',
    bg: '#F5F3EE'
  },
  {
    key: 'navy_gold',
    name: 'Alta Dirección Navy & Gold',
    subtitle: 'Azul noche ejecutivo con marco geométrico dorado luminoso.',
    accent: '#EAB308',
    bg: '#0B132B'
  },
  {
    key: 'clinical_teal',
    name: 'Corporativo Salud & Aliados',
    subtitle: 'Blanco clínico, azul cielo y verde esmeralda ejecutivo (ideal Starmedica).',
    accent: '#0284C7',
    bg: '#F8FAFC'
  },
  {
    key: 'swiss_minimal',
    name: 'Minimalista Suizo Moderno',
    subtitle: 'Monografía arquitectónica limpia con columna lateral de verificación.',
    accent: '#D9381E',
    bg: '#FFFFFF'
  }
];

export const SEED_ALLIES = [
  {
    id: 'ally-starmedica',
    slug: 'starmedica',
    name: 'Starmedica',
    subtitle: 'Convenio Corporativo en Salud',
    logo_url: '/images/allies/starmedica-badge.svg',
    website_url: '',
    is_active: true,
    sort_order: 1
  },
  {
    id: 'ally-felicoach',
    slug: 'felicoach-academy',
    name: 'FeliCoach Executive Academy',
    subtitle: 'Entrenamiento Ejecutivo Internacional',
    logo_url: '/images/allies/felicoach-seal.svg',
    website_url: 'https://felicoach.com',
    is_active: true,
    sort_order: 2
  },
  {
    id: 'ally-wolfauction',
    slug: 'wolfauction-usa',
    name: 'WolfAuction USA',
    subtitle: 'Alianza Patrimonial EE. UU.',
    logo_url: '/images/portfolio/offer/Logo-WolfAuction.png',
    website_url: '',
    is_active: true,
    sort_order: 3
  }
];

export const SEED_SIGNERS = [
  {
    id: 'signer-carlos-molano',
    slug: 'carlos-molano',
    full_name: 'Carlos Molano',
    role_title: 'Master Coach & Director General',
    institution: 'FeliCoach Executive Academy',
    signature_url: '/images/signatures/carlos-molano-sign.svg',
    is_active: true,
    sort_order: 1
  }
];

export const SEED_CONNECTIONS = [
  {
    id: 'conn-smtp-principal',
    category: 'smtp',
    name: 'Correo Institucional Certificados (SMTP / Resend)',
    provider: 'smtp',
    public_config: {
      senderName: 'FeliCoach Executive Academy',
      senderEmail: 'certificados@felicoach.com',
      replyTo: 'info@felicoach.com',
      smtpHost: 'smtp.felicoach.com',
      smtpPort: '587',
      subjectTemplate: 'Tu Certificado Ejecutivo Firmado: {{programa}}'
    },
    secret_config: {},
    is_active: true,
    is_default: true
  },
  {
    id: 'conn-ai-gemini',
    category: 'ai',
    name: 'Motor IA Ejecutivo (Google Gemini 2.5)',
    provider: 'gemini',
    public_config: {
      model: 'gemini-2.5-flash',
      enableWorkbookCoach: true,
      enableAdminSummaries: true,
      systemPrompt: 'Asistente ejecutivo FeliCoach para síntesis de informes y liderazgo.'
    },
    secret_config: {},
    is_active: true,
    is_default: true
  },
  {
    id: 'conn-webhook-n8n',
    category: 'webhook',
    name: 'Automatización CRM (n8n / Make Webhook)',
    provider: 'n8n',
    public_config: {
      webhookUrl: '',
      events: ['access_requested', 'certificate_signed']
    },
    secret_config: {},
    is_active: false,
    is_default: false
  }
];

export const SEED_TEMPLATES = [
  {
    id: 'tpl-clinical-starmedica',
    slug: 'tpl-clinical-starmedica',
    name: 'Corporativo Salud & Aliados (Teal & Slate)',
    design_key: 'clinical_teal',
    required_profile_fields: ['full_name', 'document_id', 'phone', 'city', 'profession'],
    min_hours: 4,
    grace_days: 7,
    header_kicker: 'CERTIFICADO EJECUTIVO CORPORATIVO',
    academic_legend:
      'Por haber completado y aprobado satisfactoriamente el entrenamiento ejecutivo práctico en presentación de informes, lenguaje corporal e inteligencia artificial aplicada.',
    ally_ids: ['ally-starmedica', 'ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    mail_connection_id: 'conn-smtp-principal',
    auto_send_email: true,
    is_default: false
  },
  {
    id: 'tpl-editorial-gold',
    slug: 'tpl-editorial-gold',
    name: 'Clásico Editorial FeliCoach (Alabastro & Oro)',
    design_key: 'editorial',
    required_profile_fields: ['full_name', 'document_id', 'phone', 'city', 'profession'],
    min_hours: 8,
    grace_days: 7,
    header_kicker: 'CERTIFICADO DE APROBACIÓN EJECUTIVA',
    academic_legend:
      'Por haber participado y cumplido satisfactoriamente con los estándares estratégicos, prácticos y metodológicos de FeliCoach Executive Academy.',
    ally_ids: ['ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    mail_connection_id: 'conn-smtp-principal',
    auto_send_email: true,
    is_default: true
  },
  {
    id: 'tpl-navy-gold',
    slug: 'tpl-navy-gold',
    name: 'Alta Dirección (Midnight Navy & Gold)',
    design_key: 'navy_gold',
    required_profile_fields: ['full_name', 'document_id', 'phone', 'city', 'profession'],
    min_hours: 10,
    grace_days: 7,
    header_kicker: 'DIPLOMA DE ALTA DIRECCIÓN',
    academic_legend:
      'Otorgado en reconocimiento al dominio ejecutivo en liderazgo estratégico, toma de decisiones y arquitectura empresarial.',
    ally_ids: ['ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    mail_connection_id: 'conn-smtp-principal',
    auto_send_email: true,
    is_default: false
  },
  {
    id: 'tpl-swiss-minimal',
    slug: 'tpl-swiss-minimal',
    name: 'Minimalista Suizo Moderno (Monograph)',
    design_key: 'swiss_minimal',
    required_profile_fields: ['full_name', 'document_id', 'city', 'profession'],
    min_hours: 4,
    grace_days: 7,
    header_kicker: 'CREDENCIAL EJECUTIVA VERIFICABLE',
    academic_legend:
      'Acredita la culminación integral de las sesiones aplicadas y entregables estratégicos del programa.',
    ally_ids: ['ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    mail_connection_id: 'conn-smtp-principal',
    auto_send_email: false,
    is_default: false
  }
];

export const SEED_PROGRAMS = [
  {
    id: 'prog-starmedica-09dic',
    slug: 'taller-starmedica-09-diciembre',
    kind: 'workshop',
    client_name: 'Starmedica',
    client_slug: 'starmedica',
    version_folder: '09-DICIEMBRE',
    content_path: '/talleres/starmedica/09-DICIEMBRE/index.html',
    presentation_path: '/talleres/starmedica/09-DICIEMBRE/presentacion.html',
    access_code: 'STARMEDICA-09DIC',
    title: 'Comunica. Conecta. Impacta. — Presentación Ejecutiva de Informes',
    subtitle: 'Entrenamiento corporativo para Equipo Líder Starmedica: Foco – Prueba – Decisión, Lenguaje Corporal e IA.',
    description:
      'Taller ejecutivo personalizado de 2 jornadas para líderes de Starmedica. Entrena estructura de informes ante Junta Directiva y Cuerpo Médico, presencia escénica, feedback de alto valor y diseño asistido por Inteligencia Artificial.',
    category: 'salud-ejecutiva',
    duration_hours: 8,
    is_public: true,
    has_certificate: true,
    start_date: '2026-12-08T00:00:00-05:00',
    end_date: '2026-12-16T23:59:59-05:00',
    cert_grace_days: 7,
    ally_ids: ['ally-starmedica', 'ally-felicoach'],
    template_id: 'tpl-clinical-starmedica',
    status: 'active',
    cover_url: '/images/gallery/Entrenamientos/felicoach_01.jpg',
    syllabus: [
      {
        id: 'd1',
        title: 'Día 1 · Diagnóstico en Escena, Cajita de Feedback y Estructura Foco–Prueba–Decisión',
        duration: '4h',
        summary: 'Exposición inicial de 5 min, técnica ante Junta Directiva y Médicos, y rediseño con IA.'
      },
      {
        id: 'd2',
        title: 'Día 2 · Presencia Escénica, Lenguaje Corporal y Blindaje ante Preguntas',
        duration: '4h',
        summary: 'Ronda evolucionada con IA, feedback hablado motivador, rúbrica 1–5 y reglas de oro.'
      }
    ]
  },
  {
    id: 'prog-arquitectura-2026',
    slug: 'curso-arquitectura-empresarial-2026',
    kind: 'course',
    client_name: 'FeliCoach Executive',
    client_slug: 'felicoach-ejecutivo',
    version_folder: '2026-DICIEMBRE',
    content_path: '/cursos/felicoach-ejecutivo/2026-DICIEMBRE/index.html',
    presentation_path: '',
    access_code: 'FELICOACH-2026',
    title: 'Arquitectura Empresarial y Escala en EE. UU.',
    subtitle: 'De dueño-operador saturado a director de una empresa formal, rentable y estructurada.',
    description:
      'Curso personalizado de 6 módulos sobre claridad financiera, estructura de roles, procesos, ventas consultivas y hoja de ruta a 90 días.',
    category: 'negocios',
    duration_hours: 16,
    is_public: true,
    has_certificate: true,
    start_date: '2026-12-01T00:00:00-05:00',
    end_date: '2026-12-31T23:59:59-05:00',
    cert_grace_days: 7,
    ally_ids: ['ally-felicoach'],
    template_id: 'tpl-editorial-gold',
    status: 'active',
    cover_url: '/images/gallery/Entrenamientos/felicoach_02.jpg',
    syllabus: [
      { id: 'm1', title: '1. Diagnóstico de Cuellos de Botella', duration: '2.5h', summary: 'Auditoría real de fugas operativas y márgenes.' },
      { id: 'm2', title: '2. Claridad Financiera y Precios', duration: '3h', summary: 'Ingeniería de costos y flujo semanal.' },
      { id: 'm3', title: '3. Estructura de Roles y Procesos', duration: '2.5h', summary: 'Organigrama funcional y delegación.' },
      { id: 'm4', title: '4. Hoja de Ruta Estratégica a 90 Días', duration: '3h', summary: 'OKRs trimestrales y tablero de mando.' },
      { id: 'm5', title: '5. Ventas Consultivas y Retención', duration: '2.5h', summary: 'Cierre ético y seguimiento sistemático.' },
      { id: 'm6', title: '6. Gobierno y Escala Sostenible', duration: '2.5h', summary: 'Ritmo semanal de rendición de cuentas.' }
    ]
  },
  {
    id: 'prog-ia-negocios-2026',
    slug: 'curso-automatizaciones-ia-2026',
    kind: 'course',
    client_name: 'FeliCoach IA Lab',
    client_slug: 'felicoach-ia',
    version_folder: '2026-DICIEMBRE',
    content_path: '/cursos/felicoach-ia/2026-DICIEMBRE/index.html',
    presentation_path: '',
    access_code: 'IA-2026',
    title: 'Automatizaciones con IA para Dueños de Negocio',
    subtitle: 'Implementa asistentes de IA, CRM automatizado y seguimiento 24/7 sin multiplicar nómina.',
    description:
      'Curso personalizado práctico para conectar WhatsApp, CRM, correo y agentes de Inteligencia Artificial entrenados con datos reales de tu operación.',
    category: 'ia',
    duration_hours: 14,
    is_public: true,
    has_certificate: true,
    start_date: '2026-12-01T00:00:00-05:00',
    end_date: '2026-12-31T23:59:59-05:00',
    cert_grace_days: 7,
    ally_ids: ['ally-felicoach'],
    template_id: 'tpl-navy-gold',
    status: 'active',
    cover_url: '/images/gallery/Entrenamientos/felicoach_08.jpg',
    syllabus: [
      { id: 'm1', title: '1. Mapeo de Procesos Automatizables', duration: '2.5h', summary: 'Detección de tareas repetitivas de alto retorno.' },
      { id: 'm2', title: '2. Captura y Seguimiento Automático 24/7', duration: '3h', summary: 'Embudos sin fugas directo a tu CRM.' },
      { id: 'm3', title: '3. Flujos Inteligentes en WhatsApp y Email', duration: '3h', summary: 'Confirmación de citas y reactivación.' },
      { id: 'm4', title: '4. Agentes de IA con Datos de tu Negocio', duration: '3h', summary: 'Asistentes de atención y soporte interno.' },
      { id: 'm5', title: '5. Tableros de Control y Gobernanza', duration: '2.5h', summary: 'Monitoreo, seguridad y adopción.' }
    ]
  }
];
