// ============================================================================
// Registro de Carpetas Físicas de Talleres Personalizados (/talleres/<cliente>/<MES-DIA>)
// ============================================================================
export const WORKSHOP_FOLDERS = [
  {
    slug: 'liderazgo-transformacional-basico-32h',
    kind: 'workshop',
    delivery_mode: 'select_workshop',
    client_name: 'FeliCoach · Cohorte Selecta',
    client_slug: 'liderazgo-transformacional',
    version_folder: 'NIVEL-BASICO',
    folder_label: 'talleres/liderazgo-transformacional/NIVEL-BASICO',
    content_path: '/classroom.html?slug=liderazgo-transformacional-basico-32h',
    presentation_path: '',
    title: 'Taller de Liderazgo Transformacional · Nivel Básico (32h)',
    duration_hours: 32
  },
  {
    slug: 'taller-starmedica-09-diciembre',
    kind: 'workshop',
    delivery_mode: 'select_corporate',
    client_name: 'Starmedica',
    client_slug: 'starmedica',
    version_folder: '09-DICIEMBRE',
    folder_label: 'talleres/starmedica/09-DICIEMBRE',
    content_path: '/talleres/starmedica/09-DICIEMBRE/index.html',
    presentation_path: '/talleres/starmedica/09-DICIEMBRE/presentacion.html',
    title: 'Comunica. Conecta. Impacta. — Presentación Ejecutiva de Informes',
    duration_hours: 8
  }
];
