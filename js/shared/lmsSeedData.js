// ============================================================================
// Datos Semilla Base para FeliCoach Enterprise LMS & Workshops
// Garantiza operación inmediata en dev/prod y sincronización con Supabase
// ============================================================================
import { WORKSHOP_FOLDERS } from '/talleres/index.js';
import { COURSE_FOLDERS } from '/cursos/index.js';
import { buildAiNextGenSyllabus } from './aiAcademyData.js';

export const AVAILABLE_CONTENT_FOLDERS = [...WORKSHOP_FOLDERS, ...COURSE_FOLDERS];

export const CERTIFICATE_DESIGNS = [
  {
    key: 'editorial',
    name: '1. Clásico Editorial FeliCoach',
    subtitle: 'Alabastro cálido, doble filete oro viejo y tipografía serif de prestigio.',
    accent: '#C5A059',
    bg: '#F5F3EE'
  },
  {
    key: 'navy_gold',
    name: '2. Alta Dirección Navy & Gold',
    subtitle: 'Azul noche ejecutivo con marco geométrico dorado luminoso.',
    accent: '#EAB308',
    bg: '#091124'
  },
  {
    key: 'clinical_teal',
    name: '3. Corporativo Salud & Aliados',
    subtitle: 'Blanco clínico, azul cielo y verde esmeralda ejecutivo (ideal Starmedica).',
    accent: '#0284C7',
    bg: '#F8FAFC'
  },
  {
    key: 'swiss_minimal',
    name: '4. Minimalista Suizo Moderno',
    subtitle: 'Monografía arquitectónica limpia con columna lateral de verificación.',
    accent: '#E63926',
    bg: '#FFFFFF'
  },
  {
    key: 'obsidian_vermilion',
    name: '5. Obsidian & Vermilion Executive',
    subtitle: 'Fondo negro profundo con acentos vermilion de alto impacto.',
    accent: '#E63926',
    bg: '#09090B'
  },
  {
    key: 'emerald_prestige',
    name: '6. Esmeralda & Champagne',
    subtitle: 'Verde bosque institucional con marco champagne y sello dorado.',
    accent: '#D4AF37',
    bg: '#06281E'
  },
  {
    key: 'royal_burgundy',
    name: '7. Borgoña Imperial & Marfil',
    subtitle: 'Estética académica clásica en crema marfil y burdeos real.',
    accent: '#7F1D1D',
    bg: '#FBF7F0'
  },
  {
    key: 'aurora_tech',
    name: '8. Innovación IA & Futuro',
    subtitle: 'Azul cobalto tecnológico con acentos cian e índigo para programas de IA.',
    accent: '#6366F1',
    bg: '#0B1026'
  },
  {
    key: 'titanium_corporate',
    name: '9. Titanio Corporativo',
    subtitle: 'Gris grafito y plata cepillada sobria para juntas directivas.',
    accent: '#334155',
    bg: '#F1F5F9'
  },
  {
    key: 'warm_terracotta',
    name: '10. Terracota & Liderazgo',
    subtitle: 'Paleta cálida editorial para mentorías humanas y transformación.',
    accent: '#C2410C',
    bg: '#FFFBF5'
  }
];

export const CERTIFICATE_LAYOUTS = [
  { key: 'centered', name: 'Centrado Clásico Simétrico' },
  { key: 'left_editorial', name: 'Editorial Izquierdo (Barra Lateral)' },
  { key: 'top_ribbon', name: 'Banda Superior Institucional' },
  { key: 'double_seal', name: 'Marco Doble con Sello Circular' }
];

export const CERTIFICATE_SECTION_ORDERS = [
  { key: 'standard', name: 'Estándar: Aliados Arriba → Participante → Programa → Firmas' },
  { key: 'recipient_first', name: 'Protagonista: Participante Arriba → Programa → Aliados → Firmas' },
  { key: 'allies_bottom', name: 'Institucional: Título → Participante → Programa → Aliados y Firmas Abajo' }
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
    access_code: '1209',
    show_public_qr: true,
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
    enrollment_start: '2026-12-01T00:00:00-05:00',
    enrollment_end: '2026-12-16T23:59:59-05:00',
    content_visible_until: null,
    pricing_config: {
      billing_type: 'corporate_code',
      price_amount: 0,
      currency: 'USD',
      billing_interval: 'once',
      label: 'Convenio Corporativo Starmedica'
    },
    cert_grace_days: 7,
    ally_ids: ['ally-starmedica', 'ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    template_id: 'tpl-clinical-starmedica',
    certificate_config: {
      design_key: 'clinical_teal',
      layout_mode: 'top_ribbon',
      section_order: 'standard',
      header_kicker: 'CERTIFICADO EJECUTIVO CORPORATIVO',
      academic_legend:
        'Por haber completado y aprobado satisfactoriamente el entrenamiento ejecutivo práctico en presentación de informes, lenguaje corporal e inteligencia artificial aplicada.',
      required_profile_fields: ['full_name', 'document_id', 'phone', 'city', 'profession'],
      mail_connection_id: 'conn-smtp-principal',
      auto_send_email: true
    },
    status: 'active',
    cover_url: '/images/gallery/Entrenamientos/felicoach_01.jpg',
    syllabus: [
      {
        id: 's1',
        title: 'Sesión 1 · Diagnóstico en Escena y Cajita de Feedback',
        duration: '2h',
        release_at: '2026-12-08T07:00:00-05:00',
        release_during_enrollment: true,
        visible_until: null,
        require_previous_quiz: false,
        summary: 'Exposición inicial de 5 min, lectura de fortalezas y brechas frente a Junta Directiva y Médicos.'
      },
      {
        id: 's2',
        title: 'Sesión 2 · Técnica Foco–Prueba–Decisión e IA Aplicada',
        duration: '2h',
        release_at: '2026-12-08T11:00:00-05:00',
        release_during_enrollment: true,
        visible_until: null,
        require_previous_quiz: false,
        summary: 'Estructura ejecutiva de 3 pasos y prompts de IA para limpiar láminas y gráficos.',
        quiz: {
          title: 'Cuestionario de Alineación · Día 1',
          passing_score: 70,
          required_to_advance: false,
          questions: [
            {
              id: 'q1',
              prompt: '¿Qué busca principalmente la Junta Directiva en los primeros 30 segundos?',
              options: [
                'Leer todas las tablas operativas detalladas',
                'Claridad estratégica, impacto y decisión concreta',
                'Escuchar disculpas por el tiempo disponible'
              ],
              correct_index: 1
            },
            {
              id: 'q2',
              prompt: '¿Cuál es la secuencia correcta del método ejecutivo?',
              options: [
                'Foco – Prueba – Decisión',
                'Antecedentes – Tablas – Anexos',
                'Saludo – Historia – Despedida'
              ],
              correct_index: 0
            }
          ]
        }
      },
      {
        id: 's3',
        title: 'Sesión 3 · Presencia Escénica, Voz y Prueba en Vivo',
        duration: '2h',
        release_at: '2026-12-09T07:00:00-05:00',
        release_during_enrollment: false,
        visible_until: null,
        require_previous_quiz: false,
        summary: 'Anclaje postural, mirada distribuida, pausas de 2 segundos y ronda evolucionada de 5 min.'
      },
      {
        id: 's4',
        title: 'Sesión 4 · Blindaje ante Preguntas y Compromiso Final',
        duration: '2h',
        release_at: '2026-12-09T11:00:00-05:00',
        release_during_enrollment: false,
        visible_until: null,
        require_previous_quiz: false,
        summary: 'Tres reglas de oro, introspección profunda y cierre ejecutivo ante Starmedica.'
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
    access_code: '2026',
    show_public_qr: true,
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
    enrollment_start: '2026-12-01T00:00:00-05:00',
    enrollment_end: '2026-12-31T23:59:59-05:00',
    content_visible_until: null,
    pricing_config: {
      billing_type: 'one_time',
      price_amount: 297,
      currency: 'USD',
      billing_interval: 'once',
      label: 'Programa Ejecutivo · Pago Único'
    },
    cert_grace_days: 7,
    ally_ids: ['ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    template_id: 'tpl-editorial-gold',
    certificate_config: {
      design_key: 'editorial',
      layout_mode: 'double_seal',
      section_order: 'standard',
      header_kicker: 'CERTIFICADO DE APROBACIÓN EJECUTIVA',
      academic_legend:
        'Por haber participado y cumplido satisfactoriamente con los estándares estratégicos, prácticos y metodológicos de FeliCoach Executive Academy.',
      required_profile_fields: ['full_name', 'document_id', 'phone', 'city', 'profession'],
      mail_connection_id: 'conn-smtp-principal',
      auto_send_email: true
    },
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
    id: 'prog-ai-nextgen-2026',
    slug: 'ai-nextgen-2026',
    kind: 'course',
    client_name: 'FeliCoach AI Academy',
    client_slug: 'ai-academy',
    version_folder: 'ai-nextgen',
    content_path: '/cursos/ai-academy/ai-nextgen/index.html',
    presentation_path: '',
    access_code: '3010',
    show_public_qr: true,
    title: 'FeliCoach AI Academy · AI NextGen',
    subtitle: 'Construye hoy las habilidades del mañana (13–17 años · 6 Meses · 24 Semanas · 120 Microlecciones).',
    description:
      'Programa integral de inteligencia artificial, desarrollo humano, pensamiento computacional, creatividad digital y emprendimiento para las nuevas generaciones.',
    category: 'ia',
    duration_hours: 120,
    is_public: false,
    has_certificate: true,
    start_date: '2026-12-01T00:00:00-05:00',
    end_date: '2027-06-30T23:59:59-05:00',
    enrollment_start: '2026-12-01T00:00:00-05:00',
    enrollment_end: '2027-01-31T23:59:59-05:00',
    content_visible_until: null,
    pricing_config: {
      billing_type: 'subscription',
      price_amount: 49,
      currency: 'USD',
      billing_interval: 'monthly',
      label: 'Programa 6 Meses · Suscripción Mensual'
    },
    cert_grace_days: 15,
    ally_ids: ['ally-felicoach'],
    signer_ids: ['signer-carlos-molano'],
    template_id: 'tpl-navy-gold',
    certificate_config: {
      design_key: 'aurora_tech',
      layout_mode: 'double_seal',
      section_order: 'standard',
      header_kicker: 'FELICOACH AI ACADEMY · AI NEXTGEN',
      academic_legend:
        'Por haber completado las 24 unidades de aprendizaje (120 horas) en Inteligencia Artificial, Pensamiento Computacional, Creatividad Digital, Liderazgo e Innovación.',
      required_profile_fields: ['full_name', 'document_id', 'phone', 'city', 'profession'],
      mail_connection_id: 'conn-smtp-principal',
      auto_send_email: true
    },
    status: 'draft',
    cover_url: '/images/gallery/Entrenamientos/felicoach_08.jpg',
    syllabus: buildAiNextGenSyllabus('2026-12-15T07:00:00-05:00')
  }
];
