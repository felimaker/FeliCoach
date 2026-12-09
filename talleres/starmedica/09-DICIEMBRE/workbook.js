// ============================================================================
// Starmedica · 09-DICIEMBRE — Executive Communication Workbook
// Sincroniza automáticamente en localStorage + Supabase (workbook_submissions)
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';

export const WORKBOOK_STORAGE_KEY = 'starmedica_09dic_workbook_v1';
const PROGRAM_SLUG = 'taller-starmedica-09-diciembre';

let activeUserId = null;
let syncTimer = null;

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function loadWorkbookData() {
  try {
    const raw = localStorage.getItem(WORKBOOK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalWorkbook(data) {
  try {
    localStorage.setItem(WORKBOOK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export async function hydrateWorkbookFromCloud(user, profile, onStatus) {
  activeUserId = user?.id || null;
  const local = loadWorkbookData();

  // Autocompletar identificación si aún está vacía
  if (profile) {
    if (!local.nombre && profile.full_name) local.nombre = profile.full_name;
    if (!local.cedula && profile.document_id) local.cedula = profile.document_id;
    if (!local.cargo && profile.profession) local.cargo = profile.profession;
    if (!local.sede && (profile.company || profile.city)) {
      local.sede = [profile.company, profile.city].filter(Boolean).join(' · ');
    }
    if (!local.fecha) local.fecha = '09 de diciembre de 2026';
    writeLocalWorkbook(local);
  }

  if (!activeUserId) return local;

  try {
    const { data, error } = await supabase
      .from('workbook_submissions')
      .select('answers')
      .eq('user_id', activeUserId)
      .eq('program_slug', PROGRAM_SLUG)
      .maybeSingle();

    if (!error && data?.answers && typeof data.answers === 'object') {
      const merged = { ...local, ...data.answers };
      writeLocalWorkbook(merged);
      if (onStatus) onStatus('Sincronizado con tu cuenta');
      return merged;
    }
  } catch {
    // Fallback local
  }
  return local;
}

function scheduleCloudSync(onStatus) {
  if (!activeUserId) return;
  if (onStatus) onStatus('Guardando...');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      const answers = loadWorkbookData();
      const { error } = await supabase.from('workbook_submissions').upsert(
        {
          user_id: activeUserId,
          program_slug: PROGRAM_SLUG,
          answers,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id,program_slug' }
      );
      if (onStatus) {
        onStatus(error ? 'Guardado en este dispositivo' : 'Guardado en la nube ✓');
      }
    } catch {
      if (onStatus) onStatus('Guardado en este dispositivo');
    }
  }, 650);
}

export function saveWorkbookField(key, value, onStatus) {
  const data = loadWorkbookData();
  data[key] = value;
  writeLocalWorkbook(data);
  scheduleCloudSync(onStatus);
}

export function clearWorkbookData(onStatus) {
  try {
    localStorage.removeItem(WORKBOOK_STORAGE_KEY);
    scheduleCloudSync(onStatus);
  } catch {
    // ignore
  }
}

const AI_TOOLS = [
  { name: 'Gamma (gamma.app)', use: 'Genera presentaciones completas desde un guion o esquema con diseño limpio y tarjetas.' },
  { name: 'Napkin AI (napkin.ai)', use: 'Convierte texto o datos en diagramas, flujos e infografías ejecutivas en segundos.' },
  { name: 'Canva Magic Design', use: 'Crea diapositivas con identidad visual, gráficos y animaciones sutiles.' },
  { name: 'Beautiful.ai', use: 'Alinea automáticamente tablas, gráficas y texto con estética corporativa.' },
  { name: 'Gemini / ChatGPT', use: 'Depura titulares, sintetiza textos largos y sugiere estructura visual por lámina.' }
];

const AI_PROMPTS = [
  {
    id: 'prompt-a',
    title: 'Prompt 1 — Estructura de diapositivas (Foco – Prueba – Decisión)',
    text: '«Actúa como diseñador de presentaciones ejecutivas en salud. Convierte este informe en máximo 4 diapositivas limpias. Para cada lámina dame: 1) titular ejecutivo de máx. 10 palabras, 2) máx. 3 viñetas cortas y 3) qué gráfico o diagrama usar: [PEGA TU TEXTO]»'
  },
  {
    id: 'prompt-b',
    title: 'Prompt 2 — Diseño visual y animaciones sobrias',
    text: '«Para estas 4 diapositivas, sugiéreme: 1) jerarquía visual (qué va grande y qué va secundario), 2) paleta limpia con un solo color de acento para el dato clave y 3) animaciones o transiciones sutiles (ej. aparición progresiva por punto) que no distraigan a la Junta Directiva: [PEGA TU ESQUEMA]»'
  },
  {
    id: 'prompt-c',
    title: 'Prompt 3 — Síntesis de tablas a gráficos de 5 segundos',
    text: '«Tengo esta tabla con datos operativos. Dime cuál es el único mensaje clave que debe entender un médico o directivo en 5 segundos y qué tipo de gráfico (barras, línea, comparativo) lo muestra mejor sin saturar la pantalla: [PEGA TUS DATOS]»'
  }
];

function wbVal(data, key) {
  return data[key] || '';
}

function wbChecked(data, key) {
  return data[key] ? 'checked' : '';
}

function wbNotebookLines(count) {
  return `<div class="wb-notebook-lines" aria-hidden="true">${'<div class="wb-nb-line"></div>'.repeat(count)}</div>`;
}

export function renderWorkbook(container, showToast, onSyncStatus) {
  const d = loadWorkbookData();

  container.innerHTML = `
    <div class="wb-shell">
      <!-- HOJA 1: PORTADA + PREPARACIÓN RÁPIDA -->
      <section class="wb-sheet wb-cover" id="wb-prep">
        <div class="wb-cover-top">
          <div class="wb-kicker">FeliCoach × Starmedica · 09-DICIEMBRE</div>
          <h2 class="wb-main-title">EXECUTIVE COMMUNICATION WORKBOOK</h2>
          <p class="wb-subtitle">Programa: <strong>Comunica. Conecta. Impacta.</strong></p>
          <p class="wb-desc">Entrenamiento en Presentación Ejecutiva de Informes y Lenguaje Corporal</p>
        </div>

        <div class="wb-id-box">
          <h3>Identificación del Participante</h3>
          <div class="wb-id-grid">
            <div class="wb-field">
              <label for="wb-cedula">Cédula (ID único)</label>
              <input id="wb-cedula" class="wb-line-input" data-wb="cedula" type="text" value="${escapeHtml(wbVal(d, 'cedula'))}" />
            </div>
            <div class="wb-field">
              <label for="wb-nombre">Nombre completo</label>
              <input id="wb-nombre" class="wb-line-input" data-wb="nombre" type="text" value="${escapeHtml(wbVal(d, 'nombre'))}" />
            </div>
            <div class="wb-field">
              <label for="wb-cargo">Cargo / Área en Starmedica</label>
              <input id="wb-cargo" class="wb-line-input" data-wb="cargo" type="text" value="${escapeHtml(wbVal(d, 'cargo'))}" />
            </div>
            <div class="wb-field">
              <label for="wb-sede">Sede</label>
              <input id="wb-sede" class="wb-line-input" data-wb="sede" type="text" value="${escapeHtml(wbVal(d, 'sede'))}" />
            </div>
            <div class="wb-field">
              <label for="wb-fecha">Fecha</label>
              <input id="wb-fecha" class="wb-line-input" data-wb="fecha" type="text" value="${escapeHtml(wbVal(d, 'fecha'))}" />
            </div>
          </div>
        </div>

        <div class="wb-divider"></div>

        <header class="wb-session-header">
          <div class="wb-session-tag">DÍA 1 · SESIÓN 1 <span class="wb-time">08:25 a. m. – 08:33 a. m.</span></div>
          <h2>1. Preparación Rápida <span class="wb-hint">(8 minutos antes de pasar)</span></h2>
        </header>

        <div class="wb-block">
          <div class="wb-field">
            <label>Tema / Informe que voy a presentar hoy <span class="wb-muted">(Si no trajiste material listo, anota el título de tu Tarjeta Comodín)</span></label>
            <textarea class="wb-lined-area" rows="3" data-wb="d1s1_tema">${escapeHtml(wbVal(d, 'd1s1_tema'))}</textarea>
            ${wbNotebookLines(3)}
          </div>
          <div class="wb-field">
            <label>En una sola frase, ¿qué quiero que entienda o decida la sala al escucharme?</label>
            <textarea class="wb-lined-area" rows="3" data-wb="d1s1_frase">${escapeHtml(wbVal(d, 'd1s1_frase'))}</textarea>
            ${wbNotebookLines(3)}
          </div>
          <div class="wb-field">
            <label>Mis 3 puntos esenciales (sin relleno):</label>
            <div class="wb-numbered-list">
              <div class="wb-num-item"><span>1.</span><input type="text" class="wb-line-input" data-wb="d1s1_p1" value="${escapeHtml(wbVal(d, 'd1s1_p1'))}" /></div>
              <div class="wb-num-item"><span>2.</span><input type="text" class="wb-line-input" data-wb="d1s1_p2" value="${escapeHtml(wbVal(d, 'd1s1_p2'))}" /></div>
              <div class="wb-num-item"><span>3.</span><input type="text" class="wb-line-input" data-wb="d1s1_p3" value="${escapeHtml(wbVal(d, 'd1s1_p3'))}" /></div>
            </div>
          </div>
        </div>
      </section>

      <!-- HOJA 2: FEEDBACK (APERTURA DE CAJA + REFLEXIÓN) -->
      <section class="wb-sheet wb-page-break" id="wb-feedback">
        <header class="wb-session-header">
          <div class="wb-session-tag">DÍA 1 · SESIÓN 1 <span class="wb-time">09:00 a. m. – 09:05 a. m.</span></div>
          <h2>Feedback</h2>
        </header>

        <div class="wb-block">
          <h3>Apertura de «La Cajita de Retroalimentación» <span class="wb-hint">(Lectura individual en silencio)</span></h3>
          <p class="wb-lead">Tras tu intervención de máximo 5 minutos, lee con calma los papeles que tus compañeros depositaron en tu cajita y clasifica los hallazgos:</p>
          <div class="wb-field">
            <label>Lo que más gustó de mi presentación (fortalezas visibles en mi voz, cuerpo o mensaje):</label>
            <textarea class="wb-lined-area" rows="5" data-wb="d1s1_gusto">${escapeHtml(wbVal(d, 'd1s1_gusto'))}</textarea>
            ${wbNotebookLines(5)}
          </div>
          <div class="wb-field">
            <label>Lo que el equipo sintió que hizo falta (claridad, estructura, postura, cierre, datos):</label>
            <textarea class="wb-lined-area" rows="5" data-wb="d1s1_falto">${escapeHtml(wbVal(d, 'd1s1_falto'))}</textarea>
            ${wbNotebookLines(5)}
          </div>
        </div>

        <div class="wb-block">
          <h3>Preguntas de Reflexión e Interpretación <span class="wb-hint">(Cierre de Sesión 1)</span></h3>
          <div class="wb-field">
            <label>1. ¿Qué fue lo que más me resonó o sorprendió de lo que leí en mi cajita?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d1s1_r1">${escapeHtml(wbVal(d, 'd1s1_r1'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
          <div class="wb-field">
            <label>2. Mirándome con total honestidad, ¿qué pienso o creo yo mismo que debo mejorar en mi forma de presentar?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d1s1_r2">${escapeHtml(wbVal(d, 'd1s1_r2'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
          <div class="wb-field">
            <label>3. ¿Cuál es el hábito puntual (verbal, corporal o de desorden en la información) que decido corregir desde la siguiente sesión?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d1s1_r3">${escapeHtml(wbVal(d, 'd1s1_r3'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
        </div>
      </section>

      <!-- HOJA 3: TÉCNICA -->
      <section class="wb-sheet wb-page-break" id="wb-tecnica">
        <header class="wb-session-header s2">
          <div class="wb-session-tag">DÍA 1 · SESIÓN 2 <span class="wb-time">09:15 a. m. – 09:32 a. m.</span></div>
          <h2>Técnica</h2>
        </header>

        <div class="wb-block wb-callout">
          <h3>1. Método Asertivo: Foco – Prueba – Decisión</h3>
          <p class="wb-lead">Hablarle a la Junta Directiva y a los médicos exige precisión total: los directivos buscan claridad, impacto y decisiones; los médicos buscan criterio, coherencia y cero relleno.</p>
          <div class="wb-pillars">
            <div class="wb-pillar">
              <strong>Foco (30–45 seg)</strong>
              <p>Di de entrada cuál es el tema central y qué decisión, aprobación o alineación buscas. Cero disculpas iniciales ni rodeos.</p>
            </div>
            <div class="wb-pillar">
              <strong>Prueba (cuerpo)</strong>
              <p>Presenta únicamente la evidencia, indicadores o procesos que sostienen tu punto (máximo 3 pilares), sin leer tablas saturadas.</p>
            </div>
            <div class="wb-pillar">
              <strong>Decisión (cierre)</strong>
              <p>Resume en una frase qué cambia o qué paso sigue y abre a preguntas con serenidad y postura firme.</p>
            </div>
          </div>
        </div>

        <div class="wb-block">
          <h3>2. Checklist de Lenguaje Corporal y Presencia Escénica</h3>
          <div class="wb-checklist">
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_c1" ${wbChecked(d, 'd1s2_c1')} /><span><strong>Anclaje:</strong> Pies firmes al ancho de los hombros, sin balanceos ni pasos nerviosos.</span></label>
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_c2" ${wbChecked(d, 'd1s2_c2')} /><span><strong>Postura abierta:</strong> Pecho hacia la sala, hombros relajados y manos visibles acompañando las ideas (nunca en los bolsillos ni cruzadas).</span></label>
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_c3" ${wbChecked(d, 'd1s2_c3')} /><span><strong>Mirada distribuida:</strong> Contacto visual alternando entre directivos y cuerpo médico (nunca leer mirando la pantalla o el piso).</span></label>
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_c4" ${wbChecked(d, 'd1s2_c4')} /><span><strong>Control de ritmo y pausas:</strong> Frases cortas, proyección clara de voz y 2 segundos de silencio antes o después de un dato clave.</span></label>
          </div>
        </div>

        <div class="wb-block">
          <h3>3. Notas Clave de la Capacitación</h3>
          <textarea class="wb-lined-area" rows="6" data-wb="d1s2_notas_tecnica">${escapeHtml(wbVal(d, 'd1s2_notas_tecnica'))}</textarea>
          ${wbNotebookLines(6)}
        </div>
      </section>

      <!-- HOJA 4: REINGENIERÍA (TAREA ENTRE DÍAS) -->
      <section class="wb-sheet wb-page-break" id="wb-reingenieria">
        <header class="wb-session-header s2">
          <div class="wb-session-tag">DÍA 1 · SESIÓN 2 <span class="wb-time">09:32 a. m. – 09:57 a. m.</span></div>
          <h2>Reingeniería <span class="wb-hint">(Plan de mejora para tu informe · Tarea entre Día 1 y Día 2)</span></h2>
        </header>

        <div class="wb-block">
          <p class="wb-lead">Aplica la técnica <strong>Foco – Prueba – Decisión</strong> para rediseñar tu informe y llegar listo a tu exposición de 5 minutos en el Día 2.</p>

          <div class="wb-field">
            <label>Mi nueva apertura de 30 segundos (Foco directo, sin disculpas):</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d1s2_apertura">${escapeHtml(wbVal(d, 'd1s2_apertura'))}</textarea>
            ${wbNotebookLines(4)}
          </div>

          <div class="wb-field">
            <label>Traductor de Datos Operativos a Lenguaje Ejecutivo:</label>
            <div class="wb-translator">
              <div class="wb-trans-head">
                <span>Dato o indicador operativo</span>
                <span></span>
                <span>Decisión o impacto para Junta / Médicos</span>
              </div>
              <div class="wb-trans-row">
                <input type="text" class="wb-line-input" data-wb="d1s2_d1" value="${escapeHtml(wbVal(d, 'd1s2_d1'))}" />
                <span class="wb-arrow">→</span>
                <input type="text" class="wb-line-input" data-wb="d1s2_i1" value="${escapeHtml(wbVal(d, 'd1s2_i1'))}" />
              </div>
              <div class="wb-trans-row">
                <input type="text" class="wb-line-input" data-wb="d1s2_d2" value="${escapeHtml(wbVal(d, 'd1s2_d2'))}" />
                <span class="wb-arrow">→</span>
                <input type="text" class="wb-line-input" data-wb="d1s2_i2" value="${escapeHtml(wbVal(d, 'd1s2_i2'))}" />
              </div>
              <div class="wb-trans-row">
                <input type="text" class="wb-line-input" data-wb="d1s2_d3" value="${escapeHtml(wbVal(d, 'd1s2_d3'))}" />
                <span class="wb-arrow">→</span>
                <input type="text" class="wb-line-input" data-wb="d1s2_i3" value="${escapeHtml(wbVal(d, 'd1s2_i3'))}" />
              </div>
            </div>
          </div>

          <div class="wb-field">
            <label>Mi cierre concreto (Decisión o siguiente paso):</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d1s2_cierre">${escapeHtml(wbVal(d, 'd1s2_cierre'))}</textarea>
            ${wbNotebookLines(4)}
          </div>

          <div class="wb-field">
            <label>Ajustes visuales que haré a mis diapositivas:</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d1s2_ajustes_visuales">${escapeHtml(wbVal(d, 'd1s2_ajustes_visuales'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
        </div>
      </section>

      <!-- HOJA 5: HERRAMIENTAS IA Y PROMPTS -->
      <section class="wb-sheet wb-page-break" id="wb-herramientas">
        <header class="wb-session-header s2">
          <div class="wb-session-tag">DÍA 1 · SESIÓN 2 <span class="wb-time">Caja de Herramientas Digital</span></div>
          <h2>Herramientas de IA y Prompts para Presentaciones, Diapositivas y Animaciones</h2>
        </header>

        <div class="wb-block">
          <h3>1. Páginas y Herramientas Recomendadas</h3>
          <div class="wb-tools-grid">
            ${AI_TOOLS.map(
              (t) => `
              <div class="wb-tool-item">
                <strong>${escapeHtml(t.name)}</strong>
                <span>${escapeHtml(t.use)}</span>
              </div>
            `
            ).join('')}
          </div>
        </div>

        <div class="wb-block">
          <h3>2. Prompts Concretos para Diapositivas, Gráficos y Animaciones</h3>
          <div class="wb-prompts">
            ${AI_PROMPTS.map(
              (p) => `
              <div class="wb-prompt-card">
                <div class="wb-prompt-head">
                  <strong>${escapeHtml(p.title)}</strong>
                  <button type="button" class="btn btn-ghost btn-sm no-print copy-prompt-btn" data-prompt="${escapeHtml(p.text)}">Copiar</button>
                </div>
                <p>${escapeHtml(p.text)}</p>
              </div>
            `
            ).join('')}
          </div>
        </div>

        <div class="wb-block">
          <h3>3. Mis Prompts o Ideas de Diseño</h3>
          <textarea class="wb-lined-area" rows="4" data-wb="d1s2_mis_prompts">${escapeHtml(wbVal(d, 'd1s2_mis_prompts'))}</textarea>
          ${wbNotebookLines(4)}
        </div>
      </section>

      <!-- HOJA 6: REFLEXIÓN DE CIERRE Y TAREA -->
      <section class="wb-sheet wb-page-break" id="wb-cierre-d1">
        <header class="wb-session-header s2">
          <div class="wb-session-tag">DÍA 1 · CIERRE <span class="wb-time">09:57 a. m. – 10:15 a. m.</span></div>
          <h2>Reflexión de Cierre y Tarea para el Día 2</h2>
        </header>

        <div class="wb-block">
          <h3>1. ¿Qué debo mejorar teniendo en cuenta lo vivido hoy?</h3>
          <div class="wb-field">
            <label>¿Qué me llevo de esta jornada y qué voy a cambiar en mi presentación antes de mañana?</label>
            <textarea class="wb-lined-area" rows="6" data-wb="d1s2_reflexion">${escapeHtml(wbVal(d, 'd1s2_reflexion'))}</textarea>
            ${wbNotebookLines(6)}
          </div>
        </div>

        <div class="wb-block">
          <h3>2. Listado de Tarea Obligatoria (Para traer lista a las 08:15 a. m. del Día 2)</h3>
          <div class="wb-checklist">
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_t1" ${wbChecked(d, 'd1s2_t1')} /><span>Reestructuré mi informe bajo <em>Foco – Prueba – Decisión</em>.</span></label>
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_t2" ${wbChecked(d, 'd1s2_t2')} /><span>Apliqué IA para limpiar textos, diseñar gráficos claros y mejorar mis diapositivas.</span></label>
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_t3" ${wbChecked(d, 'd1s2_t3')} /><span>Cronometré mi nueva exposición para que dure <strong>máximo 5 minutos</strong>.</span></label>
            <label class="wb-check"><input type="checkbox" data-wb-check="d1s2_t4" ${wbChecked(d, 'd1s2_t4')} /><span>Ensayé en voz alta cuidando postura, manos y contacto visual.</span></label>
          </div>
        </div>
      </section>

      <!-- HOJA 7: DÍA 2 · SESIÓN 1 -->
      <section class="wb-sheet wb-page-break" id="wb-d2-s1">
        <header class="wb-session-header">
          <div class="wb-session-tag">DÍA 2 · SESIÓN 1 <span class="wb-time">08:15 a. m. – 09:05 a. m.</span></div>
          <h2>Prueba en Vivo (5 Minutos), Feedback Hablado Motivador y Registro de Evolución</h2>
        </header>

        <div class="wb-block">
          <h3>1. Evaluación de la Tarea Antes de Pasar</h3>
          <div class="wb-field">
            <label>¿Qué ajuste concreto logré implementar anoche con la técnica y la IA?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s1_ajuste">${escapeHtml(wbVal(d, 'd2s1_ajuste'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
        </div>

        <div class="wb-block">
          <h3>2. Registro del Feedback Hablado y Motivador Recibido en Sala</h3>
          <p class="wb-lead">Inmediatamente después de tu presentación de 5 minutos y de escuchar a tus compañeros, registra lo más valioso:</p>
          <div class="wb-field">
            <label>Lo que el equipo reconoció que evolucionó en mí respecto a ayer (lenguaje corporal, claridad, seguridad, diseño):</label>
            <textarea class="wb-lined-area" rows="5" data-wb="d2s1_evolucion">${escapeHtml(wbVal(d, 'd2s1_evolucion'))}</textarea>
            ${wbNotebookLines(5)}
          </div>
          <div class="wb-field">
            <label>El impulso o recomendación final que me dieron para pulir aún más mi intervención:</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s1_impulso">${escapeHtml(wbVal(d, 'd2s1_impulso'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
        </div>

        <div class="wb-block">
          <h3>3. Interpretación y Descubrimiento del Participante <span class="wb-hint">(Cierre de Sesión 1)</span></h3>
          <div class="wb-field">
            <label>1. ¿Qué pienso de lo que acaba de suceder en esta segunda exposición frente a lo que viví ayer?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s1_r1">${escapeHtml(wbVal(d, 'd2s1_r1'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
          <div class="wb-field">
            <label>2. ¿Qué interpreté y descubrí sobre mí mismo a partir del feedback hablado de mis compañeros?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s1_r2">${escapeHtml(wbVal(d, 'd2s1_r2'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
          <div class="wb-field">
            <label>3. ¿Cuál fue el cambio más concreto que sentí en mi postura, mi voz y mi dominio del informe?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s1_r3">${escapeHtml(wbVal(d, 'd2s1_r3'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
        </div>
      </section>

      <!-- HOJA 8: DÍA 2 · SESIÓN 2 -->
      <section class="wb-sheet wb-page-break" id="wb-d2-s2">
        <header class="wb-session-header s2">
          <div class="wb-session-tag">DÍA 2 · SESIÓN 2 <span class="wb-time">09:15 a. m. – 10:15 a. m.</span></div>
          <h2>Blindaje Final, Introspección Profunda y Compromiso Proactivo</h2>
        </header>

        <div class="wb-block wb-callout">
          <h3>1. Tres Reglas de Oro para el Día Real ante Junta Directiva y Médicos</h3>
          <ol class="wb-gold-rules">
            <li><strong>Abre con certeza:</strong> Jamás inicies con disculpas («perdón por el tiempo», «no alcancé a…»). Empieza firme con tu titular central.</li>
            <li><strong>Respeta el silencio visual:</strong> Al proyectar un gráfico o indicador clave, haz una pausa de 2 segundos para que la sala lo lea antes de hablar.</li>
            <li><strong>Escucha sin ponerte a la defensiva:</strong> Ante una pregunta exigente de un médico o directivo, sostén postura abierta, deja terminar la pregunta y responde con hecho + acción concreta.</li>
          </ol>
        </div>

        <div class="wb-block">
          <h3>2. Introspección Profunda <span class="wb-hint">(Comparando el Día 1 con el Día 2)</span></h3>
          <div class="wb-field">
            <label>1. ¿Qué creía antes sobre mi forma de presentar informes que hoy sé que puedo dominar?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s2_i1">${escapeHtml(wbVal(d, 'd2s2_i1'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
          <div class="wb-field">
            <label>2. ¿Qué fortaleza comunicativa o de liderazgo descubrí en mí en estas dos jornadas que quiero sostener frente a la Junta Directiva y los médicos?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s2_i2">${escapeHtml(wbVal(d, 'd2s2_i2'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
          <div class="wb-field">
            <label>3. ¿Cómo aporta esta nueva claridad mía al equipo y a los objetivos de Starmedica?</label>
            <textarea class="wb-lined-area" rows="4" data-wb="d2s2_i3">${escapeHtml(wbVal(d, 'd2s2_i3'))}</textarea>
            ${wbNotebookLines(4)}
          </div>
        </div>

        <div class="wb-block">
          <h3>3. Contrato de Compromiso Pre-Presentación</h3>
          <div class="wb-field">
            <label>Mis 3 acciones concretas antes de la presentación oficial:</label>
            <div class="wb-numbered-list">
              <div class="wb-num-item"><span>1.</span><input type="text" class="wb-line-input" data-wb="d2s2_a1" value="${escapeHtml(wbVal(d, 'd2s2_a1'))}" /></div>
              <div class="wb-num-item"><span>2.</span><input type="text" class="wb-line-input" data-wb="d2s2_a2" value="${escapeHtml(wbVal(d, 'd2s2_a2'))}" /></div>
              <div class="wb-num-item"><span>3.</span><input type="text" class="wb-line-input" data-wb="d2s2_a3" value="${escapeHtml(wbVal(d, 'd2s2_a3'))}" /></div>
            </div>
          </div>

          <div class="wb-id-grid">
            <div class="wb-field">
              <label>Fecha y hora de mi ensayo general cronometrado</label>
              <input type="text" class="wb-line-input" data-wb="d2s2_ensayo" value="${escapeHtml(wbVal(d, 'd2s2_ensayo'))}" />
            </div>
            <div class="wb-field">
              <label>Firma del Participante</label>
              <input type="text" class="wb-line-input" data-wb="d2s2_firma" value="${escapeHtml(wbVal(d, 'd2s2_firma'))}" />
            </div>
          </div>

          <div class="wb-field">
            <label>Mi frase de compromiso en el círculo de cierre:</label>
            <div class="wb-sentence-box">
              <span>«Me voy de este entrenamiento con</span>
              <input type="text" class="wb-line-input" data-wb="d2s2_c1" value="${escapeHtml(wbVal(d, 'd2s2_c1'))}" />
              <span>y mi compromiso en Starmedica es</span>
              <input type="text" class="wb-line-input" data-wb="d2s2_c2" value="${escapeHtml(wbVal(d, 'd2s2_c2'))}" />
              <span>.»</span>
            </div>
          </div>
        </div>
      </section>

      <!-- HOJA 9: PAPELETAS RECORTABLES PARA LA CAJITA -->
      <section class="wb-sheet wb-page-break" id="wb-papeletas">
        <header class="wb-session-header">
          <div class="wb-session-tag">MATERIAL RECORTABLE <span class="wb-time">Ejercicio Día 1 · La Cajita de Feedback</span></div>
          <h2>Papeletas de Retroalimentación ✂</h2>
        </header>
        <p class="wb-lead no-print">Imprime esta hoja y recorta por las líneas punteadas para entregar papeletas a los participantes.</p>
        <div class="wb-cut-grid">
          ${Array.from({ length: 8 })
            .map(
              () => `
            <div class="wb-cut-card">
              <div class="wb-cut-head">
                <span>FC × Starmedica</span>
                <span>Para: ______________________</span>
              </div>
              <div class="wb-cut-row">
                <strong>Lo que me gustó:</strong>
                <div class="wb-cut-line"></div>
                <div class="wb-cut-line"></div>
              </div>
              <div class="wb-cut-row">
                <strong>Lo que hizo falta:</strong>
                <div class="wb-cut-line"></div>
                <div class="wb-cut-line"></div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-wb]').forEach((el) => {
    el.addEventListener('input', () => saveWorkbookField(el.dataset.wb, el.value, onSyncStatus));
  });

  container.querySelectorAll('[data-wb-check]').forEach((el) => {
    el.addEventListener('change', () => saveWorkbookField(el.dataset.wbCheck, el.checked, onSyncStatus));
  });

  container.querySelectorAll('.copy-prompt-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.prompt);
        showToast('Prompt copiado al portapapeles');
      } catch {
        showToast('No se pudo copiar');
      }
    });
  });
}
