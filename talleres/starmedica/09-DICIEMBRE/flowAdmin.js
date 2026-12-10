// ============================================================================
// Starmedica · 09-DICIEMBRE — Aula Protegida por Lista de Acceso + Vista por Rol
// - Admin / Facilitador: Flow Diario (Día 1 y Día 2) + Presentador + Workbook
// - Participante Aprobado: Executive Communication Workbook + Rúbrica + PDF
// ============================================================================
import { getCurrentSession, getUserProfile, isAdminUser } from '/js/portal/authService.js';
import { checkProgramAccess } from '/js/shared/lmsService.js';
import { bindDialogLightDismissFallback } from '/js/shared/dialogUtils.js';
import {
  renderWorkbook,
  clearWorkbookData,
  hydrateWorkbookFromCloud,
  downloadWorkbookPdf,
  escapeHtml
} from './workbook.js';

const STORAGE_KEY = 'starmedica_09dic_flow_edits_v1';
const PROGRAM_SLUG = 'taller-starmedica-09-diciembre';

const DEFAULT_DATA = {
  1: {
    label: 'Día 1 — 08:15 a. m. a 10:15 a. m. (2 horas · 10 min receso)',
    blocks: [
      {
        id: 'd1-1',
        session: 'Sesión 1',
        time: '08:15 a. m. – 08:21 a. m.',
        duration: '6 min',
        title: 'Introducción',
        script: '«En una sala con la Junta Directiva y los médicos, nadie pierde una presentación porque falte información; se pierde cuando tienes los datos correctos y no logras que la sala decida. Hoy cada uno representa un área clave de Starmedica, y frente a directivos que buscan decisiones firmes y médicos que exigen rigor y respeto por su tiempo, hablar como siempre ya no es suficiente. En estos dos días vamos a ordenar cómo presentas, entrenar tu presencia y usar la inteligencia artificial para que tu mensaje entre limpio y convincente. Soy Carlos Molano, de FeliCoach, y estoy aquí para entrenar a este equipo para que su voz esté a la altura de lo que construyen todos los días.»',
        note: ''
      },
      {
        id: 'd1-2',
        session: 'Sesión 1',
        time: '08:21 a. m. – 08:25 a. m.',
        duration: '4 min',
        title: 'Explicación Dinámica y Cajita de Feedback',
        script: '«El ejercicio es sencillo: cada persona que salga al azar tendrá máximo 5 minutos para presentar su idea o el tema que traiga. Si hoy no trajiste material o no tienes la data lista, tomas una tarjeta con un tema puntual y sus características y lo presentas igual; aquí evaluamos cómo ordenas y expresas la idea, no si ya traías el archivo perfecto. Cada uno tiene su cajita identificada: cuando termine quien expone, todos escribimos en un papel individual lo que nos gustó y lo que hizo falta, y lo dejamos dentro de su cajita para que al final lo lea y lo conserve.»',
        note: ''
      },
      {
        id: 'd1-3',
        session: 'Sesión 1',
        time: '08:25 a. m. – 08:33 a. m.',
        duration: '8 min',
        title: 'Preparación del Participante',
        script: '«Tienen 8 minutos exactos en este momento para ordenar lo que van a presentar o tomar su tarjeta temática y definir su hilo principal. Vayan directo a lo esencial: qué van a decir, por qué importa y qué quieren lograr. Aprovechen estos minutos a fondo y yo reviso con ustedes.»',
        note: ''
      },
      {
        id: 'd1-4',
        session: 'Sesión 1',
        time: '08:33 a. m. – 09:00 a. m.',
        duration: '27 min',
        title: 'Exposiciones al Azar (Máx. 5 min) y Cajita',
        script: '«Arrancamos con el sorteo al azar. Recuerden: máximo 5 minutos en escena. Cuando el tiempo llegue al límite, cerramos con respeto para darle paso a los papeles en la cajita. ¡Adelante con el primer turno!»',
        note: 'Entre cada turno de hasta 5 minutos, das el espacio breve para que depositen su papel en la cajita del expositor.'
      },
      {
        id: 'd1-5',
        session: 'Sesión 1',
        time: '09:00 a. m. – 09:05 a. m.',
        duration: '5 min',
        title: 'Revisión de la Cajita y Escritura en Workbook',
        script: '«Recojan su cajita, lean con calma lo que escribió el equipo y pasen a su Workbook. Escriban qué fue lo que más les resonó de lo que leyeron y qué piensan o creen ustedes mismos que deben mejorar en su forma de presentar.»',
        note: ''
      },
      {
        id: 'd1-6',
        session: 'Receso',
        time: '09:05 a. m. – 09:15 a. m.',
        duration: '10 min',
        title: 'Receso de Café',
        script: '«Hacemos 10 minutos de receso de café. A las 09:15 a. m. en punto volvemos para la segunda sesión.»',
        note: ''
      },
      {
        id: 'd1-7',
        session: 'Sesión 2',
        time: '09:15 a. m. – 09:32 a. m.',
        duration: '17 min',
        title: 'Técnica ante Junta y Médicos + Verbal, No Verbal e IA',
        script: '«Hablarle a la Junta Directiva y a los médicos exige precisión total: los directivos buscan claridad, impacto y decisiones; los médicos buscan criterio, coherencia y cero relleno. Si saturas la lámina o das rodeos, pierdes la atención en el primer minuto. La forma de resolverlo es ir directo al punto central, mostrar la evidencia clave sin ahogar en tablas y cerrar con la decisión o el siguiente paso, sosteniendo postura firme, mirada abierta, pausas limpias y usando la inteligencia artificial para depurar textos y diseñar gráficos claros que se entiendan de un vistazo. Soy Carlos Molano, de FeliCoach, y vamos a llevar este método directo a tu material.»',
        note: ''
      },
      {
        id: 'd1-8',
        session: 'Sesión 2',
        time: '09:32 a. m. – 09:57 a. m.',
        duration: '25 min',
        title: 'Ejercicio Práctico de Estructura y Diseño',
        script: '«En estos 25 minutos van a tomar su presentación o el tema que están armando, ordenar su estructura de principio a fin y apoyarse en la inteligencia artificial para limpiar redacción y mejorar el diseño visual de sus láminas. Trabajen en su estructura real y yo recorro las mesas para afinar con ustedes.»',
        note: ''
      },
      {
        id: 'd1-9',
        session: 'Sesión 2',
        time: '09:57 a. m. – 10:05 a. m.',
        duration: '8 min',
        title: 'Reflexión en Workbook y Tarea para Mañana',
        script: '«Anoten ahora en su Workbook qué se llevan de esta sesión y qué van a cambiar en su presentación antes de mañana. La tarea para el Día 2 es llegar con su presentación ya ordenada, apoyada con IA y con un diseño visual claro, lista para exponer en 5 minutos ante el equipo.»',
        note: ''
      },
      {
        id: 'd1-10',
        session: 'Sesión 2',
        time: '10:05 a. m. – 10:15 a. m.',
        duration: '10 min',
        title: 'Cierre del Día 1',
        script: '«Presentar bien no es hablar bonito ni llenar pantallas; es hacer que la Junta Directiva y los médicos entiendan con claridad el valor de lo que haces y tomen decisiones con confianza. Hoy pusieron la cara, recibieron su cajita con verdad y empezaron a ordenar el mensaje. Descansen, terminen su ajuste y mañana venimos a probar la evolución.»',
        note: ''
      }
    ]
  },
  2: {
    label: 'Día 2 — 08:15 a. m. a 10:15 a. m. (2 horas · 10 min receso)',
    blocks: [
      {
        id: 'd2-1',
        session: 'Sesión 1',
        time: '08:15 a. m. – 08:21 a. m.',
        duration: '6 min',
        title: 'Introducción y Encuadre de la Tarea',
        script: '«Ayer descubrieron qué pasa cuando un informe tiene datos, pero le falta estructura o presencia; hoy van a comprobar qué pasa cuando el cuerpo, la voz y el mensaje hablan en la misma dirección. Ante la Junta Directiva y los médicos, la confianza no se pide con palabras: se transmite en los primeros treinta segundos por cómo te paras, cómo sostienes la mirada y qué tan claro presentas la decisión. En esta primera jornada vamos a poner a prueba la tarea que trajeron, escuchar retroalimentación hablada de todo el equipo y registrar en el Workbook lo que cada uno descubre de su propia evolución. Soy Carlos Molano, de FeliCoach, y hoy consolidamos esa versión ejecutiva para que lleguen listos a escena.»',
        note: ''
      },
      {
        id: 'd2-2',
        session: 'Sesión 1',
        time: '08:21 a. m. – 08:25 a. m.',
        duration: '4 min',
        title: 'Reglas de la Ronda y Feedback Hablado Motivador',
        script: '«Cada participante tendrá máximo 5 minutos para presentar su informe ya ordenado con lo que trabajamos ayer y apoyado con inteligencia artificial. Hoy no usamos papeles ni cajita: al terminar cada exposición, el feedback será hablado en voz alta por sus compañeros, directo, libre y con el objetivo de impulsar y motivar al orador, destacando qué mejoró en su lenguaje corporal, qué brilló en la estructura de su informe y qué ajuste final lo deja listo para Junta Directiva y médicos.»',
        note: ''
      },
      {
        id: 'd2-3',
        session: 'Sesión 1',
        time: '08:25 a. m. – 08:57 a. m.',
        duration: '32 min',
        title: 'Nuevas Exposiciones (Máx. 5 min) y Feedback Hablado',
        script: '«Arrancamos con la ronda de hoy. Tomen su posición, abran la postura, conecten con toda la sala y presenten su informe en máximo 5 minutos. ¡Adelante con el primer expositor!»',
        note: 'Al terminar cada turno de hasta 5 minutos, moderas 1 a 2 minutos de feedback hablado en sala enfocado en reconocer la evolución y motivar.'
      },
      {
        id: 'd2-4',
        session: 'Sesión 1',
        time: '08:57 a. m. – 09:05 a. m.',
        duration: '8 min',
        title: 'Interpretación y Descubrimiento en el Workbook',
        script: '«Vayan ahora a su Workbook y escriban con total honestidad qué piensan de lo que acaba de suceder en esta ronda, qué interpretan y descubren a partir del feedback hablado de sus compañeros y cuál fue el cambio más evidente que sintieron en su cuerpo, su seguridad y su forma de presentar frente al día de ayer.»',
        note: ''
      },
      {
        id: 'd2-5',
        session: 'Receso',
        time: '09:05 a. m. – 09:15 a. m.',
        duration: '10 min',
        title: 'Receso de Café',
        script: '«Tomamos 10 minutos de receso de café. A las 09:15 a. m. en punto volvemos para el cierre de este proceso.»',
        note: ''
      },
      {
        id: 'd2-6',
        session: 'Sesión 2',
        time: '09:15 a. m. – 09:30 a. m.',
        duration: '15 min',
        title: 'Valor Añadido: Blindaje Final ante Junta y Médicos',
        script: '«Antes de cerrar, quiero entregarles tres ajustes finos que marcan la diferencia real cuando entren a esa sala frente a Junta Directiva y médicos: primero, nunca abran con disculpas ni excusas de tiempo, abran con postura firme y la conclusión principal; segundo, cuando muestren un gráfico o indicador, dejen dos segundos de silencio para que la sala lo lea antes de explicarlo; y tercero, ante una pregunta exigente, mantengan el pecho abierto, escuchen hasta el final sin interrumpir y respondan con el hecho y la acción concreta.»',
        note: ''
      },
      {
        id: 'd2-7',
        session: 'Sesión 2',
        time: '09:30 a. m. – 09:50 a. m.',
        duration: '20 min',
        title: 'Introspección Profunda en el Workbook',
        script: '«Abran su Workbook en la sección final y miren el recorrido completo desde lo que salió ayer en su cajita hasta lo que lograron hoy. Tómense estos minutos en silencio para responder: qué creían antes sobre su manera de comunicar que hoy saben que pueden dominar, qué fortaleza descubrieron en ustedes mismos en estas dos jornadas y cuál es el compromiso concreto que asumen consigo mismos y con su equipo antes de la presentación oficial.»',
        note: ''
      },
      {
        id: 'd2-8',
        session: 'Sesión 2',
        time: '09:50 a. m. – 10:05 a. m.',
        duration: '15 min',
        title: 'Círculo de Compromiso en Voz Alta',
        script: '«Vamos a cerrar escuchándonos sin mesas de por medio. Cada uno va a compartir en una sola frase qué se lleva de este entrenamiento y cuál es su compromiso concreto para la presentación ante la Junta Directiva y los médicos.»',
        note: 'Das paso breve a cada participante para consolidar cohesión y energía alta en el grupo.'
      },
      {
        id: 'd2-9',
        session: 'Sesión 2',
        time: '10:05 a. m. – 10:15 a. m.',
        duration: '10 min',
        title: 'Cierre Proactivo y Continuidad FeliCoach',
        script: '«En una institución de salud, los resultados clínicos y administrativos sostienen la operación, pero la claridad y la firmeza con la que ustedes los comunican son las que alinean al equipo médico, generan confianza en la Junta Directiva y hacen que las decisiones sucedan. Este Workbook queda en sus manos como su herramienta de trabajo, y desde FeliCoach dejo abierta la puerta para acompañar a Starmedica en una clínica individual de ensayo previo a la junta o en siguientes entrenamientos de liderazgo conversacional para el equipo. Gracias por la entrega, el criterio y el nivel con el que trabajaron. ¡Mucho éxito en esa sala!»',
        note: ''
      }
    ]
  }
};

let state = {
  isFacilitator: false,
  section: 'workbook',
  day: 1,
  view: 'standard',
  editMode: false,
  editingId: null,
  presenterIndex: 0,
  edits: loadEdits()
};

function loadEdits() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveEdits() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.edits));
  } catch {
    showToast('No se pudo guardar en el navegador');
  }
}

function getBlock(block) {
  const edited = state.edits[block.id];
  return edited ? { ...block, ...edited, isEdited: true } : { ...block, isEdited: false };
}

function getDayBlocks(day) {
  return DEFAULT_DATA[day].blocks.map(getBlock);
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function updateSyncStatus(text) {
  const el = document.getElementById('cloud-sync-status');
  if (el) el.textContent = text;
}

function sessionBadgeClass(session) {
  const s = session.toLowerCase();
  if (s.includes('receso')) return 'receso';
  if (s.includes('2')) return 's2';
  return '';
}

function renderJumpNav(blocks) {
  const nav = document.getElementById('jump-nav');
  nav.innerHTML = blocks
    .map((b, idx) => {
      const isBreak = b.session.toLowerCase().includes('receso');
      const active = state.view === 'presenter' && state.presenterIndex === idx ? 'active' : '';
      const shortTime = b.time.split('–')[0].trim();
      return `<button class="jump-pill ${isBreak ? 'is-break' : ''} ${active}" data-idx="${idx}" data-id="${b.id}">
        ${escapeHtml(shortTime)} · ${escapeHtml(b.title)}
      </button>`;
    })
    .join('');

  nav.querySelectorAll('.jump-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const id = btn.dataset.id;
      if (state.view === 'presenter') {
        state.presenterIndex = idx;
        state.editingId = null;
        render();
      } else {
        const target = document.getElementById(`card-${id}`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

function renderCardHtml(b) {
  const isBreak = b.session.toLowerCase().includes('receso');
  const isEditing = state.editingId === b.id;
  const showEditBtn = state.editMode || isEditing;

  if (isEditing) {
    return `
      <article class="card ${isBreak ? 'is-break' : ''}" id="card-${b.id}">
        <div class="card-header">
          <div class="card-badges">
            <span class="badge badge-session ${sessionBadgeClass(b.session)}">${escapeHtml(b.session)}</span>
            <span class="badge badge-time">${escapeHtml(b.time)}</span>
            <span class="badge badge-duration">${escapeHtml(b.duration)}</span>
          </div>
        </div>
        <form class="edit-form" data-id="${b.id}">
          <div class="edit-row">
            <div class="field">
              <label>Sesión</label>
              <input type="text" name="session" value="${escapeHtml(b.session)}" required />
            </div>
            <div class="field">
              <label>Horario</label>
              <input type="text" name="time" value="${escapeHtml(b.time)}" required />
            </div>
            <div class="field">
              <label>Duración</label>
              <input type="text" name="duration" value="${escapeHtml(b.duration)}" required />
            </div>
          </div>
          <div class="field">
            <label>Título del Bloque</label>
            <input type="text" name="title" value="${escapeHtml(b.title)}" required />
          </div>
          <div class="field">
            <label>Texto Exacto que Dirás</label>
            <textarea name="script" required>${escapeHtml(b.script)}</textarea>
          </div>
          <div class="field">
            <label>Nota de facilitación (opcional)</label>
            <input type="text" name="note" value="${escapeHtml(b.note || '')}" />
          </div>
          <div class="edit-actions">
            ${b.isEdited ? `<button type="button" class="btn btn-ghost btn-sm reset-one-btn" data-id="${b.id}">Restaurar original</button>` : ''}
            <button type="button" class="btn btn-outline btn-sm cancel-edit-btn">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm">Guardar cambios</button>
          </div>
        </form>
      </article>
    `;
  }

  return `
    <article class="card ${isBreak ? 'is-break' : ''} ${state.view === 'presenter' ? 'presenter-card' : ''}" id="card-${b.id}">
      <div class="card-header">
        <div class="card-badges">
          <span class="badge badge-session ${sessionBadgeClass(b.session)}">${escapeHtml(b.session)}</span>
          <span class="badge badge-time">${escapeHtml(b.time)}</span>
          <span class="badge badge-duration">${escapeHtml(b.duration)}</span>
          ${b.isEdited ? `<span class="badge badge-edited">Editado</span>` : ''}
        </div>
        ${showEditBtn ? `<button class="btn btn-outline btn-sm edit-card-btn" data-id="${b.id}">✎ Editar</button>` : ''}
      </div>
      <h2 class="card-title">${escapeHtml(b.title)}</h2>
      <div class="card-script">${escapeHtml(b.script)}</div>
      ${b.note ? `<div class="stage-note">${escapeHtml(b.note)}</div>` : ''}
    </article>
  `;
}

function attachCardEvents(container) {
  container.querySelectorAll('.edit-card-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.editingId = btn.dataset.id;
      render();
    });
  });

  container.querySelectorAll('.cancel-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.editingId = null;
      render();
    });
  });

  container.querySelectorAll('.reset-one-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      delete state.edits[btn.dataset.id];
      saveEdits();
      state.editingId = null;
      showToast('Bloque restaurado');
      render();
    });
  });

  container.querySelectorAll('.edit-form').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = form.dataset.id;
      const fd = new FormData(form);
      state.edits[id] = {
        session: fd.get('session').trim(),
        time: fd.get('time').trim(),
        duration: fd.get('duration').trim(),
        title: fd.get('title').trim(),
        script: fd.get('script').trim(),
        note: fd.get('note').trim()
      };
      saveEdits();
      state.editingId = null;
      showToast('Cambios guardados');
      render();
    });
  });
}

function render() {
  if (!state.isFacilitator) {
    state.section = 'workbook';
  }
  const isWorkbook = state.section === 'workbook';
  const heading = document.getElementById('workshop-heading');
  if (heading) {
    heading.textContent = isWorkbook
      ? 'Executive Communication Workbook'
      : 'Flow Diario del Taller (Guion Facilitador)';
  }

  document.getElementById('section-switcher').style.display = state.isFacilitator ? 'inline-flex' : 'none';
  document.getElementById('nav-flow').classList.toggle('active', !isWorkbook);
  document.getElementById('nav-workbook').classList.toggle('active', isWorkbook);

  document.getElementById('day-switcher').style.display = !isWorkbook && state.isFacilitator ? 'inline-flex' : 'none';
  document.getElementById('view-switcher').style.display = !isWorkbook && state.isFacilitator ? 'inline-flex' : 'none';
  document.getElementById('rubric-btn').style.display = 'inline-flex';
  document.getElementById('toggle-edit-mode').style.display = !isWorkbook && state.isFacilitator ? 'inline-flex' : 'none';
  document.getElementById('print-workbook-btn').style.display = isWorkbook ? 'inline-flex' : 'none';
  document.getElementById('copy-day-btn').style.display = !isWorkbook && state.isFacilitator ? 'inline-flex' : 'none';

  const main = document.getElementById('main-content');

  if (isWorkbook) {
    document.getElementById('day-meta').textContent =
      'Executive Communication Workbook · Tus respuestas se guardan automáticamente';
    const wbNav = [
      { id: 'wb-prep', label: '1. Prep. Rápida' },
      { id: 'wb-feedback', label: '2. Feedback' },
      { id: 'wb-tecnica', label: '3. Técnica' },
      { id: 'wb-reingenieria', label: '4. Reingeniería' },
      { id: 'wb-herramientas', label: '5. Herramientas IA' },
      { id: 'wb-cierre-d1', label: '6. Cierre & Tarea' },
      { id: 'wb-d2-s1', label: '7. Día 2 · S1' },
      { id: 'wb-d2-s2', label: '8. Día 2 · S2' },
      { id: 'wb-papeletas', label: '9. Papeletas ✂' }
    ];
    const nav = document.getElementById('jump-nav');
    nav.innerHTML = wbNav
      .map((item) => `<button class="jump-pill" data-wb-target="${item.id}">${item.label}</button>`)
      .join('');
    nav.querySelectorAll('[data-wb-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.dataset.wbTarget);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    renderWorkbook(main, showToast, updateSyncStatus);
    return;
  }

  const dayData = DEFAULT_DATA[state.day];
  const blocks = getDayBlocks(state.day);
  document.getElementById('day-meta').textContent = dayData.label;

  document.querySelectorAll('[data-day]').forEach((btn) => {
    const active = Number(btn.dataset.day) === state.day;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  document.getElementById('view-standard').classList.toggle('active', state.view === 'standard');
  document.getElementById('view-presenter').classList.toggle('active', state.view === 'presenter');

  const editToggle = document.getElementById('toggle-edit-mode');
  editToggle.classList.toggle('active', state.editMode);
  editToggle.setAttribute('aria-pressed', String(state.editMode));

  renderJumpNav(blocks);

  if (state.view === 'standard') {
    main.innerHTML = `<div class="cards-list">${blocks.map(renderCardHtml).join('')}</div>`;
    attachCardEvents(main);
  } else {
    if (state.presenterIndex >= blocks.length) state.presenterIndex = 0;
    const current = blocks[state.presenterIndex];
    main.innerHTML = `
      <div class="presenter-wrap">
        <div class="presenter-nav">
          <button class="btn btn-outline" id="prev-block" ${state.presenterIndex === 0 ? 'disabled' : ''}>← Anterior</button>
          <span class="presenter-counter">${state.presenterIndex + 1} / ${blocks.length}</span>
          <button class="btn btn-primary" id="next-block" ${state.presenterIndex === blocks.length - 1 ? 'disabled' : ''}>Siguiente →</button>
        </div>
        ${renderCardHtml(current)}
      </div>
    `;
    attachCardEvents(main);

    document.getElementById('prev-block').addEventListener('click', () => {
      if (state.presenterIndex > 0) {
        state.presenterIndex--;
        state.editingId = null;
        render();
      }
    });
    document.getElementById('next-block').addEventListener('click', () => {
      if (state.presenterIndex < blocks.length - 1) {
        state.presenterIndex++;
        state.editingId = null;
        render();
      }
    });
  }
}

function showAccessGate(reason, isLoggedIn) {
  const gate = document.getElementById('access-gate-wrap');
  const app = document.getElementById('workshop-app');
  const roleIndicator = document.getElementById('role-indicator');
  if (roleIndicator) roleIndicator.textContent = 'Acceso restringido';
  app.hidden = true;
  gate.hidden = false;

  gate.innerHTML = `
    <div class="access-gate">
      <span class="brand-badge">Taller Corporativo · Starmedica (09-DICIEMBRE)</span>
      <h2>${isLoggedIn ? 'Acceso sujeto a aprobación en lista' : 'Inicia sesión para ingresar al taller'}</h2>
      <p>${escapeHtml(reason)}</p>
      <div class="gate-actions">
        <a class="btn btn-primary" href="/portal.html?program=${encodeURIComponent(PROGRAM_SLUG)}" style="text-decoration:none;">
          ${isLoggedIn ? 'Solicitar / Verificar Acceso en Mi Panel →' : 'Iniciar Sesión o Crear Cuenta →'}
        </a>
        <a class="btn btn-outline" href="/" style="text-decoration:none;">Ir al Inicio FeliCoach</a>
      </div>
    </div>
  `;
}

function bindGlobalControls() {
  document.getElementById('nav-flow').addEventListener('click', () => {
    if (!state.isFacilitator) return;
    state.section = 'flow';
    render();
  });

  document.getElementById('nav-workbook').addEventListener('click', () => {
    state.section = 'workbook';
    render();
  });

  document.getElementById('print-workbook-btn').addEventListener('click', () => {
    const file = downloadWorkbookPdf();
    showToast(`PDF generado: ${file} ✓`);
  });

  document.querySelectorAll('[data-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.day = Number(btn.dataset.day);
      state.presenterIndex = 0;
      state.editingId = null;
      render();
    });
  });

  document.getElementById('view-standard').addEventListener('click', () => {
    state.view = 'standard';
    state.editingId = null;
    render();
  });

  document.getElementById('view-presenter').addEventListener('click', () => {
    state.view = 'presenter';
    state.editingId = null;
    render();
  });

  document.getElementById('toggle-edit-mode').addEventListener('click', () => {
    state.editMode = !state.editMode;
    if (!state.editMode) state.editingId = null;
    render();
  });

  document.getElementById('copy-day-btn').addEventListener('click', async () => {
    const blocks = getDayBlocks(state.day);
    const text = blocks
      .map((b) => `[${b.session} | ${b.time} (${b.duration})] ${b.title}\n${b.script}${b.note ? `\n(${b.note})` : ''}`)
      .join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Guion del Día ${state.day} copiado`);
    } catch {
      showToast('No se pudo copiar al portapapeles');
    }
  });

  document.getElementById('reset-all-btn').addEventListener('click', () => {
    if (state.section === 'workbook') {
      clearWorkbookData(updateSyncStatus);
      showToast('Campos del Workbook limpiados');
      render();
      return;
    }
    if (Object.keys(state.edits).length === 0) {
      showToast('No hay cambios por restaurar');
      return;
    }
    state.edits = {};
    saveEdits();
    state.editingId = null;
    showToast('Textos originales restaurados');
    render();
  });

  const rubricDialog = document.getElementById('rubric-modal');
  bindDialogLightDismissFallback(rubricDialog);
  document.getElementById('rubric-btn').addEventListener('click', () => {
    rubricDialog.showModal();
  });
}

async function bootstrap() {
  bindGlobalControls();
  const session = await getCurrentSession().catch(() => null);
  if (!session?.user) {
    showAccessGate(
      'Este taller personalizado para Starmedica requiere ingresar con tu cuenta registrada en FeliCoach Academy.',
      false
    );
    return;
  }

  const profile = await getUserProfile(session.user);
  const admin = isAdminUser(profile, session.user);
  const access = await checkProgramAccess(session.user.id, PROGRAM_SLUG, admin);

  if (!access.allowed) {
    const msg =
      access.status === 'pending'
        ? 'Tu solicitud para unirte a Starmedica · 09-DICIEMBRE ya fue recibida y está pendiente de aprobación por el Administrador Master.'
        : 'Para acceder al Workbook y Presentación Ejecutiva de Starmedica · 09-DICIEMBRE debes solicitar unirte al taller desde tu Panel de Usuario.';
    showAccessGate(msg, true);
    return;
  }

  state.isFacilitator = admin || access.access_mode === 'facilitator';
  if (!state.isFacilitator) {
    showAccessGate('Esta vista del Flow Diario es exclusiva para el Administrador Master / Facilitador.', true);
    return;
  }
  state.section = 'flow';

  const roleIndicator = document.getElementById('role-indicator');
  if (roleIndicator) {
    roleIndicator.textContent = state.isFacilitator
      ? 'Modo Facilitador Master'
      : 'Participante Aprobado';
  }

  const backLink = document.getElementById('back-portal-link');
  if (backLink && admin) {
    backLink.href = '/admin.html';
    backLink.textContent = '← Panel Admin Master';
  }

  await hydrateWorkbookFromCloud(session.user, profile, updateSyncStatus);

  document.getElementById('access-gate-wrap').hidden = true;
  document.getElementById('workshop-app').hidden = false;
  render();
}

bootstrap();
