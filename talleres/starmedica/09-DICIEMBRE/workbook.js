// ============================================================================
// Starmedica · 09-DICIEMBRE — Executive Communication Workbook
// Sincroniza automáticamente en localStorage + Supabase (workbook_submissions)
// ============================================================================
import { supabase } from '/js/portal/supabaseClient.js';
import { jsPDF } from 'jspdf';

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

async function flushCloudSync(onStatus) {
  if (!activeUserId) return;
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
      onStatus(error ? 'Guardado automático local ✓' : 'Guardado en la nube ✓');
    }
  } catch {
    if (onStatus) onStatus('Guardado automático local ✓');
  }
}

function scheduleCloudSync(onStatus) {
  if (onStatus) onStatus(activeUserId ? 'Guardando...' : 'Guardado automático ✓');
  if (!activeUserId) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => flushCloudSync(onStatus), 450);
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
    el.addEventListener('change', () => saveWorkbookField(el.dataset.wb, el.value, onSyncStatus));
    el.addEventListener('blur', () => flushCloudSync(onSyncStatus));
  });

  container.querySelectorAll('[data-wb-check]').forEach((el) => {
    el.addEventListener('change', () => {
      saveWorkbookField(el.dataset.wbCheck, el.checked, onSyncStatus);
      flushCloudSync(onSyncStatus);
    });
  });

  if (typeof window !== 'undefined' && !window._fcWbUnloadBound) {
    window._fcWbUnloadBound = true;
    window.addEventListener('beforeunload', () => flushCloudSync());
  }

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

function resolveFieldLabel(el) {
  const id = el.id;
  if (id) {
    const explicit = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (explicit?.textContent) return explicit.textContent.trim();
  }
  const parentLabel = el.closest('label');
  if (parentLabel?.textContent) return parentLabel.textContent.replace(/\s+/g, ' ').trim();
  const fieldWrap = el.closest('.wb-field, .wb-box, .wb-grid-cell, div');
  const nearbyLabel = fieldWrap?.querySelector('label, strong, h3, h4, .wb-label');
  if (nearbyLabel && !nearbyLabel.contains(el) && nearbyLabel.textContent) {
    return nearbyLabel.textContent.replace(/\s+/g, ' ').trim();
  }
  return el.getAttribute('placeholder') || el.dataset.wb || el.dataset.wbCheck || 'Respuesta';
}

export function downloadWorkbookPdf() {
  // Sincronizar en tiempo real todos los campos visibles del DOM antes de generar el PDF
  const data = loadWorkbookData();
  document.querySelectorAll('[data-wb]').forEach((el) => {
    data[el.dataset.wb] = el.value;
  });
  document.querySelectorAll('[data-wb-check]').forEach((el) => {
    data[el.dataset.wbCheck] = el.checked;
  });
  writeLocalWorkbook(data);
  flushCloudSync();

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxW = pageW - margin * 2;
  let y = 0;

  // Recolectar secciones y calcular progreso real del participante
  const sections = Array.from(document.querySelectorAll('.wb-shell > section, .wb-shell > header, .wb-section'));
  const processedEls = new Set();
  const collectedSections = [];
  let totalFields = 0;
  let completedFields = 0;

  if (sections.length > 0) {
    sections.forEach((sec, idx) => {
      if (sec.id === 'wb-papeletas') return;
      const heading = sec.querySelector('h2, h1, h3')?.textContent?.replace(/\s+/g, ' ').trim() || `Bloque ${idx + 1}`;
      const inputs = Array.from(sec.querySelectorAll('[data-wb], [data-wb-check]')).filter((el) => !processedEls.has(el));
      if (!inputs.length) return;
      const fields = inputs.map((el) => {
        processedEls.add(el);
        const label = resolveFieldLabel(el);
        const isCheck = el.hasAttribute('data-wb-check');
        const rawVal = isCheck ? el.checked : String(el.value || '').trim();
        totalFields += 1;
        if (isCheck ? el.checked : rawVal.length > 0) completedFields += 1;
        return { label, isCheck, checked: isCheck ? el.checked : false, value: isCheck ? '' : rawVal };
      });
      collectedSections.push({ heading, fields });
    });
  } else {
    const entries = Object.entries(data);
    totalFields = entries.length;
    completedFields = entries.filter(([, v]) => (typeof v === 'boolean' ? v : String(v || '').trim().length > 0)).length;
    collectedSections.push({
      heading: 'Respuestas del Workbook',
      fields: entries.map(([k, v]) => ({
        label: k.replace(/_/g, ' ').toUpperCase(),
        isCheck: typeof v === 'boolean',
        checked: Boolean(v),
        value: typeof v === 'boolean' ? '' : String(v || '').trim()
      }))
    });
  }

  const pct = totalFields > 0 ? Math.round((completedFields / totalFields) * 100) : 0;

  const drawCoverBanner = () => {
    // Bloque superior editorial Obsidian + Champagne + Vermilion
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, pageW, 44, 'F');
    doc.setFillColor(230, 57, 38);
    doc.rect(0, 44, pageW * 0.35, 2, 'F');
    doc.setFillColor(197, 160, 89);
    doc.rect(pageW * 0.35, 44, pageW * 0.65, 2, 'F');

    doc.setTextColor(226, 199, 133);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('FELICOACH ACADEMY × STARMEDICA · 09-DICIEMBRE', margin, 12);

    doc.setTextColor(250, 250, 250);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('Comunica. Conecta. Impacta.', margin, 22);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(212, 212, 216);
    doc.text('Executive Communication Workbook · Portafolio Personal del Participante', margin, 30);

    // Chip de progreso en cabecera derecha
    doc.setFillColor(24, 24, 27);
    doc.roundedRect(pageW - margin - 46, 11, 46, 22, 3, 3, 'F');
    doc.setDrawColor(197, 160, 89);
    doc.roundedRect(pageW - margin - 46, 11, 46, 22, 3, 3, 'S');
    doc.setTextColor(226, 199, 133);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${pct}%`, pageW - margin - 23, 21, { align: 'center' });
    doc.setFontSize(7.5);
    doc.setTextColor(250, 250, 250);
    doc.text(`${completedFields}/${totalFields} completados`, pageW - margin - 23, 28, { align: 'center' });

    // Tarjeta resumen de participante
    y = 52;
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(228, 228, 231);
    doc.roundedRect(margin, y, maxW, 20, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(9, 9, 11);
    doc.text(String(data.nombre || 'Participante Starmedica'), margin + 4, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(82, 82, 91);
    const metaLine = [
      data.cargo ? `Cargo: ${data.cargo}` : null,
      data.cedula ? `ID: ${data.cedula}` : null,
      data.sede ? `Sede: ${data.sede}` : null,
      `Fecha: ${data.fecha || new Date().toLocaleDateString('es-CO')}`
    ]
      .filter(Boolean)
      .join('   ·   ');
    doc.text(metaLine, margin + 4, y + 14.5);
    y += 27;
  };

  const drawContinuationHeader = () => {
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, pageW, 16, 'F');
    doc.setFillColor(197, 160, 89);
    doc.rect(0, 16, pageW, 0.8, 'F');
    doc.setTextColor(250, 250, 250);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('FELICOACH × STARMEDICA · EXECUTIVE COMMUNICATION WORKBOOK', margin, 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(226, 199, 133);
    doc.text(String(data.nombre || 'Participante'), pageW - margin, 10.5, { align: 'right' });
    y = 24;
  };

  const ensureSpace = (needed = 16) => {
    if (y + needed > pageH - 18) {
      doc.addPage();
      drawContinuationHeader();
    }
  };

  drawCoverBanner();

  collectedSections.forEach(({ heading, fields }) => {
    ensureSpace(22);
    // Encabezado de sección con barra lateral vermilion
    doc.setFillColor(244, 244, 245);
    doc.roundedRect(margin, y, maxW, 9, 2, 2, 'F');
    doc.setFillColor(230, 57, 38);
    doc.rect(margin, y, 2.2, 9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(9, 9, 11);
    const titleLine = doc.splitTextToSize(heading.toUpperCase(), maxW - 8)[0] || heading;
    doc.text(titleLine, margin + 5, y + 6);
    y += 12.5;

    fields.forEach((f) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      const labelLines = doc.splitTextToSize(f.label, maxW - 8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const displayText = f.isCheck
        ? f.checked
          ? '✓ Completado / Verificado'
          : 'Pendiente por marcar'
        : f.value || '— (Sin completar aún)';
      const valLines = doc.splitTextToSize(displayText, maxW - 8);

      const boxH = 5 + labelLines.length * 3.8 + valLines.length * 4.3 + 3.5;
      ensureSpace(boxH + 3);

      // Tarjeta limpia por respuesta
      doc.setFillColor(f.value || f.checked ? 255 : 250, f.value || f.checked ? 255 : 250, f.value || f.checked ? 255 : 251);
      doc.setDrawColor(228, 228, 231);
      doc.roundedRect(margin, y, maxW, boxH, 2, 2, 'FD');

      let innerY = y + 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(63, 63, 70);
      labelLines.forEach((lLine) => {
        doc.text(lLine, margin + 4, innerY);
        innerY += 3.8;
      });

      innerY += 1;
      doc.setFont('helvetica', f.value || f.checked ? 'normal' : 'italic');
      doc.setFontSize(9);
      if (f.isCheck && f.checked) {
        doc.setTextColor(5, 150, 105);
      } else if (f.value) {
        doc.setTextColor(9, 9, 11);
      } else {
        doc.setTextColor(161, 161, 170);
      }
      valLines.forEach((vLine) => {
        doc.text(vLine, margin + 4, innerY);
        innerY += 4.3;
      });

      y += boxH + 3;
    });

    y += 3;
  });

  // Numeración editorial en todas las páginas
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text('FeliCoach Academy × Starmedica · Documento Ejecutivo del Participante', margin, pageH - 7.5);
    doc.text(`Página ${p} de ${totalPages}`, pageW - margin, pageH - 7.5, { align: 'right' });
  }

  const fileName = `Workbook-Starmedica-09-DICIEMBRE-${String(data.nombre || 'Participante').replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
  doc.save(fileName);
  return fileName;
}
