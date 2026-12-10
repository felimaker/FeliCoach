// ============================================================================
// FeliCoach AI Academy — Arquitectura Curricular & Content Hub
// Ecosistema: AI Content Hub | AI Start | AI Boost | AI Master | 12 Especializaciones
// Primer Programa Insignia: AI NextGen (6 Meses · 24 Semanas · 120 Microlecciones)
// ============================================================================

export const AI_ACADEMY_ECOSYSTEM = {
  brand: 'FeliCoach AI Academy',
  tagline: 'Formación para la era de la inteligencia artificial.',
  hub: {
    name: 'AI Content Hub',
    description:
      'Repositorio centralizado de microlecciones en video (8–12 min), guías prácticas, plantillas de prompts y proyectos verificables con publicación progresiva.'
  },
  levels: [
    {
      id: 'ai-start',
      name: 'AI Start',
      verb: 'Comprender',
      summary: 'Fundamentos, alfabetización digital, ética, seguridad y comunicación efectiva con IA.'
    },
    {
      id: 'ai-boost',
      name: 'AI Boost',
      verb: 'Potenciar',
      summary: 'Aprendizaje acelerado, investigación rigurosa, datos, multimedia y productividad asistida.'
    },
    {
      id: 'ai-master',
      name: 'AI Master',
      verb: 'Construir',
      summary: 'Vibe Coding, agentes inteligentes, automatizaciones, innovación y despliegue de soluciones reales.'
    }
  ],
  specializations: [
    { id: 'ai-nextgen', name: 'AI NextGen', status: 'active', badge: 'Programa 01 · En Producción' },
    { id: 'ai-business', name: 'AI Business', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-clinics', name: 'AI Clinics', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-hospitals', name: 'AI Hospitals', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-medtech', name: 'AI MedTech', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-leadership', name: 'AI Leadership', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-education', name: 'AI Education', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-developers', name: 'AI Developers', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-entrepreneurs', name: 'AI Entrepreneurs', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-marketing', name: 'AI Marketing', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-creators', name: 'AI Creators', status: 'planned', badge: 'Roadmap' },
    { id: 'ai-for-parents', name: 'AI for Parents', status: 'planned', badge: 'Roadmap' }
  ]
};

export const AI_NEXTGEN_METRICS = {
  title: 'AI NextGen',
  subtitle: 'Construye hoy las habilidades del mañana',
  description:
    'Programa integral de inteligencia artificial, desarrollo humano, tecnología, creatividad y emprendimiento para las nuevas generaciones.',
  duration_months: 6,
  weeks_count: 24,
  weekly_hours: 5,
  total_hours: 120,
  target_audience: '13–17 años',
  units_count: 24,
  microlessons_count: 120,
  modality:
    'Formación virtual en vivo, contenido grabado, ejercicios individuales, actividades colaborativas, mentoría y desarrollo de proyectos.'
};

export const AI_NEXTGEN_PILLARS = [
  { id: 'p01', number: '01', name: 'Inteligencia artificial', competencies: 'Comprensión de la IA, modelos, capacidades y limitaciones.' },
  { id: 'p02', number: '02', name: 'Mentalidad digital', competencies: 'Adaptación tecnológica, autonomía y aprendizaje continuo.' },
  { id: 'p03', number: '03', name: 'Comunicación con IA', competencies: 'Prompt Engineering, instrucciones y asistentes personalizados.' },
  { id: 'p04', number: '04', name: 'Aprendizaje e investigación', competencies: 'Estudio autónomo, idiomas, lectura y validación de fuentes.' },
  { id: 'p05', number: '05', name: 'Pensamiento crítico y seguridad', competencies: 'Ética, privacidad, ciberseguridad e integridad académica.' },
  { id: 'p06', number: '06', name: 'Pensamiento computacional', competencies: 'Lógica, algoritmos, programación y resolución de problemas.' },
  { id: 'p07', number: '07', name: 'Datos e información', competencies: 'Organización, análisis, interpretación y visualización de datos.' },
  { id: 'p08', number: '08', name: 'Creatividad digital', competencies: 'Diseño, imágenes, audio, video y producción multimedia.' },
  { id: 'p09', number: '09', name: 'Construcción tecnológica', competencies: 'Aplicaciones, Vibe Coding, automatizaciones, agentes y robótica.' },
  { id: 'p10', number: '10', name: 'Innovación y emprendimiento', competencies: 'Design Thinking, negocios, educación financiera y creación de valor.' },
  { id: 'p11', number: '11', name: 'Desarrollo humano', competencies: 'Liderazgo, comunicación, inteligencia emocional y trabajo en equipo.' },
  { id: 'p12', number: '12', name: 'Orientación profesional', competencies: 'Descubrimiento de talentos, portafolio y profesiones del futuro.' }
];

export const AI_NEXTGEN_MONTHS = [
  {
    month: 1,
    code: 'Mes 1',
    name: 'AI Discovery',
    level: 'AI Start',
    goal: 'Descubrir y comprender la inteligencia artificial.',
    weeks: [
      {
        week: 1,
        module: 'El mundo que viene',
        project: 'Mapa personal de habilidades del futuro.',
        videos: [
          'La revolución tecnológica',
          'Profesiones del futuro',
          'Habilidades humanas indispensables',
          'Alfabetización digital',
          'Mentalidad de aprendizaje continuo'
        ]
      },
      {
        week: 2,
        module: 'Comprendiendo la IA',
        project: 'Experimentar con diferentes respuestas de una IA.',
        videos: [
          'Qué es la IA',
          'Historia y evolución',
          'Machine Learning y redes neuronales',
          'IA generativa y modelos de lenguaje',
          'Cómo aprende y por qué se equivoca'
        ]
      },
      {
        week: 3,
        module: 'Seguridad, ética y autonomía',
        project: 'Detectar errores, riesgos e información manipulada.',
        videos: [
          'Privacidad digital',
          'Alucinaciones y sesgos',
          'Deepfakes y fraudes',
          'Derechos de autor e integridad académica',
          'Bienestar y dependencia digital'
        ]
      },
      {
        week: 4,
        module: 'Herramientas y comunicación',
        project: 'Construir los primeros cinco prompts.',
        videos: [
          'Ecosistema de asistentes de IA',
          'Diferencias entre buscadores e IA',
          'Qué es un prompt',
          'Rol, contexto, instrucciones y objetivos',
          'Refinamiento de respuestas'
        ]
      }
    ]
  },
  {
    month: 2,
    code: 'Mes 2',
    name: 'AI Learning',
    level: 'AI Start',
    goal: 'Aprender cualquier disciplina utilizando inteligencia artificial.',
    weeks: [
      {
        week: 5,
        module: 'Prompt Engineering',
        project: 'Crear una biblioteca personal de prompts.',
        videos: [
          'Anatomía de un buen prompt',
          'Instrucciones con ejemplos',
          'Formatos y restricciones',
          'División de problemas complejos',
          'Plantillas reutilizables'
        ]
      },
      {
        week: 6,
        module: 'IA como tutor académico',
        project: 'Construir un tutor para una materia escolar.',
        videos: [
          'Diseño de un tutor',
          'Matemáticas paso a paso',
          'Ciencias e historia',
          'Generación de ejercicios',
          'Método socrático y autoevaluación'
        ]
      },
      {
        week: 7,
        module: 'Investigación inteligente',
        project: 'Investigar un tema y defender las conclusiones.',
        videos: [
          'Formular preguntas',
          'Búsqueda asistida',
          'Evaluación de fuentes',
          'Análisis de documentos',
          'Síntesis y citación de información'
        ]
      },
      {
        week: 8,
        module: 'Inglés, comunicación y aprendizaje',
        project: 'Presentación corta en inglés.',
        videos: [
          'Aprender idiomas con IA',
          'Conversaciones simuladas',
          'Lectura y comprensión',
          'Escritura y expresión oral',
          'Hábitos y organización del aprendizaje'
        ]
      }
    ]
  },
  {
    month: 3,
    code: 'Mes 3',
    name: 'AI Logic',
    level: 'AI Boost',
    goal: 'Desarrollar pensamiento computacional y capacidad de creación tecnológica.',
    weeks: [
      {
        week: 9,
        module: 'Pensamiento computacional',
        project: 'Diseñar un algoritmo para resolver un problema cotidiano.',
        videos: [
          'Pensamiento lógico',
          'Algoritmos',
          'Descomposición de problemas',
          'Patrones y abstracción',
          'Diagramas de flujo'
        ]
      },
      {
        week: 10,
        module: 'Programación visual',
        project: 'Crear un videojuego sencillo.',
        videos: [
          'Introducción a Scratch',
          'Eventos y movimientos',
          'Variables y condiciones',
          'Ciclos y funciones',
          'Construcción de videojuegos'
        ]
      },
      {
        week: 11,
        module: 'Introducción a Python',
        project: 'Desarrollar un programa funcional.',
        videos: [
          'Primer programa',
          'Variables y datos',
          'Condiciones y ciclos',
          'Funciones',
          'Programación asistida por IA y depuración'
        ]
      },
      {
        week: 12,
        module: 'Datos e inteligencia',
        project: 'Crear un pequeño dashboard de información.',
        videos: [
          'Qué son los datos',
          'Recolección y organización',
          'Hojas de cálculo',
          'Análisis y gráficos',
          'Interpretación y conclusiones'
        ]
      }
    ]
  },
  {
    month: 4,
    code: 'Mes 4',
    name: 'AI Creator',
    level: 'AI Boost',
    goal: 'Pasar de consumidores de tecnología a creadores digitales.',
    weeks: [
      {
        week: 13,
        module: 'Inteligencia artificial multimodal',
        project: 'Crear una pieza multimedia educativa.',
        videos: [
          'Generación de textos',
          'Generación de imágenes',
          'Audio y voz',
          'Generación de video',
          'Integración de formatos multimedia'
        ]
      },
      {
        week: 14,
        module: 'Diseño y comunicación digital',
        project: 'Crear una presentación y una identidad visual ficticia.',
        videos: [
          'Fundamentos de diseño',
          'Storytelling',
          'Presentaciones profesionales',
          'Producción de contenido',
          'Identidad y reputación digital'
        ]
      },
      {
        week: 15,
        module: 'Vibe Coding y desarrollo web',
        project: 'Construir una página web o aplicación sencilla.',
        videos: [
          'Qué es Vibe Coding',
          'Diseño de interfaces',
          'Creación de páginas web',
          'Desarrollo asistido de aplicaciones',
          'Pruebas, comprensión del código y corrección de errores'
        ]
      },
      {
        week: 16,
        module: 'Asistentes y automatizaciones',
        project: 'Crear un asistente o automatizar una tarea.',
        videos: [
          'Asistentes personalizados',
          'Instrucciones permanentes',
          'Automatizaciones sin código',
          'Disparadores y acciones',
          'Supervisión y validación'
        ]
      }
    ]
  },
  {
    month: 5,
    code: 'Mes 5',
    name: 'AI Innovator',
    level: 'AI Master',
    goal: 'Transformar ideas en soluciones que generen valor.',
    weeks: [
      {
        week: 17,
        module: 'Innovación y Design Thinking',
        project: 'Diseñar una solución para un problema real.',
        videos: [
          'Identificación de problemas',
          'Empatía y necesidades',
          'Generación de ideas',
          'Prototipado',
          'Validación de soluciones'
        ]
      },
      {
        week: 18,
        module: 'Emprendimiento y educación financiera',
        project: 'Crear un emprendimiento simulado.',
        videos: [
          'Qué es un negocio',
          'Propuesta de valor',
          'Clientes y mercado',
          'Costos, ingresos y ahorro',
          'Diseño de un modelo de negocio con IA'
        ]
      },
      {
        week: 19,
        module: 'Liderazgo y habilidades humanas',
        project: 'Resolver un reto colaborativo.',
        videos: [
          'Autoliderazgo',
          'Inteligencia emocional',
          'Trabajo en equipo',
          'Comunicación efectiva',
          'Toma de decisiones responsable'
        ]
      },
      {
        week: 20,
        module: 'Orientación vocacional y gestión de proyectos',
        project: 'Elaborar un plan personal y definir el proyecto final.',
        videos: [
          'Descubrir talentos e intereses',
          'Explorar profesiones',
          'Definir objetivos',
          'Planificar actividades y recursos',
          'Construir un portafolio privado'
        ]
      }
    ]
  },
  {
    month: 6,
    code: 'Mes 6',
    name: 'AI Builder',
    level: 'AI Master',
    goal: 'Construir, validar y presentar una solución propia.',
    weeks: [
      {
        week: 21,
        module: 'Tecnologías emergentes',
        project: 'Diseñar conceptualmente un sistema inteligente.',
        videos: [
          'Agentes inteligentes',
          'Herramientas y autonomía de los agentes',
          'Robótica',
          'Internet de las cosas',
          'Exploración de tecnologías emergentes'
        ]
      },
      {
        week: 22,
        module: 'Construcción del proyecto',
        project: 'Desarrollar el prototipo funcional.',
        videos: [
          'Definición del problema',
          'Investigación',
          'Selección de herramientas',
          'Diseño del prototipo',
          'Construcción de la primera versión'
        ]
      },
      {
        week: 23,
        module: 'Evaluación y optimización',
        project: 'Validar y mejorar el proyecto.',
        videos: [
          'Pruebas de funcionamiento',
          'Evaluación de respuestas de IA',
          'Identificación de errores',
          'Retroalimentación de usuarios',
          'Mejoramiento del producto'
        ]
      },
      {
        week: 24,
        module: 'Demo Day',
        project: 'Presentar el proyecto ante familiares e invitados.',
        videos: [
          'Documentación del proyecto',
          'Preparación del discurso',
          'Presentación del producto',
          'Defensa de decisiones',
          'Hoja de ruta de aprendizaje futuro'
        ]
      }
    ]
  }
];

/**
 * Construye las 24 unidades semanales compatibles con el motor LMS (Generados + Classroom).
 * Cada semana incluye sus 5 microlecciones listas para recibir `video_url` progresivamente.
 */
export function buildAiNextGenSyllabus(cohortStartIso = '2026-12-15T07:00:00-05:00') {
  const startDate = new Date(cohortStartIso);
  const sessions = [];

  AI_NEXTGEN_MONTHS.forEach((m) => {
    m.weeks.forEach((w) => {
      const weekOffsetDays = (w.week - 1) * 7;
      const releaseDate = new Date(startDate.getTime() + weekOffsetDays * 24 * 60 * 60 * 1000);
      const padWeek = String(w.week).padStart(2, '0');
      const isMonthCheckpoint = w.week % 4 === 0;

      sessions.push({
        id: `w${padWeek}`,
        week_number: w.week,
        month_number: m.month,
        month_label: `${m.code} — ${m.name}`,
        level: m.level,
        title: `Semana ${padWeek} · ${w.module}`,
        duration: '5h',
        release_at: w.week === 1 ? '2026-12-01T07:00:00-05:00' : releaseDate.toISOString(),
        release_during_enrollment: w.week === 1,
        visible_until: null,
        require_previous_quiz: false,
        project: w.project,
        summary: `${m.code} (${m.name}): ${w.module}. Proyecto práctico: ${w.project}`,
        lessons: w.videos.map((vTitle, idx) => ({
          id: `w${padWeek}-l${idx + 1}`,
          number: idx + 1,
          title: `${idx + 1}. ${vTitle}`,
          duration_min: '10 min',
          video_url: '',
          status: 'pending_video'
        })),
        quiz: isMonthCheckpoint
          ? {
              title: `Evaluación de Cierre · ${m.code}: ${m.name}`,
              passing_score: 70,
              required_to_advance: false,
              questions: [
                {
                  id: `q-m${m.month}-1`,
                  prompt: `¿Cuál es el propósito central de ${m.code} (${m.name})?`,
                  options: [
                    m.goal,
                    'Memorizar comandos sin validar resultados.',
                    'Evitar el uso de proyectos prácticos.'
                  ],
                  correct_index: 0
                },
                {
                  id: `q-m${m.month}-2`,
                  prompt: `¿Cuál es el entregable práctico de la Semana ${padWeek} (${w.module})?`,
                  options: [
                    'Ninguno, solo lectura pasiva.',
                    w.project,
                    'Un examen teórico sin aplicación.'
                  ],
                  correct_index: 1
                }
              ]
            }
          : null
      });
    });
  });

  return sessions;
}

export function getAcademyProductionStats(syllabus = []) {
  let totalWeeks = 0;
  let publishedWeeks = 0;
  let totalLessons = 0;
  let loadedVideos = 0;

  (syllabus || []).forEach((s) => {
    totalWeeks += 1;
    const lessons = Array.isArray(s.lessons) ? s.lessons : [];
    totalLessons += lessons.length;
    const weekLoaded = lessons.filter((l) => Boolean(String(l.video_url || '').trim())).length;
    loadedVideos += weekLoaded;
    if (lessons.length > 0 && weekLoaded === lessons.length) {
      publishedWeeks += 1;
    }
  });

  const percent = totalLessons > 0 ? Math.round((loadedVideos / totalLessons) * 100) : 0;
  return { totalWeeks, publishedWeeks, totalLessons, loadedVideos, percent };
}
