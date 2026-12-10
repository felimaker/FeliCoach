# Plan a Mediano Plazo — FeliCoach AI Academy & AI NextGen

## 1. Arquitectura Modular Implementada
- **Núcleo Curricular ([aiAcademyData.js](file:///Users/carlos/Documents/GitHub/FeliCoach/js/shared/aiAcademyData.js)):** Define el ecosistema completo (`AI Content Hub`, `AI Start`, `AI Boost`, `AI Master`, 12 especializaciones), los 12 pilares y las 24 semanas / 120 microlecciones de **AI NextGen**.
- **Catálogo LMS ([lmsSeedData.js](file:///Users/carlos/Documents/GitHub/FeliCoach/js/shared/lmsSeedData.js)):** Registra el programa `ai-nextgen-2026` (`prog-ai-nextgen-2026`) en estado **Borrador Privado en Admin (`status: 'draft'`, `is_public: false`)**, oculto al público hasta que completes la carga de videos y actives el switch en `admin.html`.
- **Content Hub Público ([cursos/ai-academy/ai-nextgen/index.html](file:///Users/carlos/Documents/GitHub/FeliCoach/cursos/ai-academy/ai-nextgen/index.html)):** Página dedicada del programa con el ecosistema, 12 pilares, filtro por meses (Mes 1 a Mes 6) y contador en vivo de videos cargados (`X/120`).
- **Aula de Estudiantes ([classroom.html](file:///Users/carlos/Documents/GitHub/FeliCoach/classroom.html) + [classroomPlayer.js](file:///Users/carlos/Documents/GitHub/FeliCoach/js/shared/classroomPlayer.js)):** Reproductor automático (YouTube, Vimeo, MP4), proyecto práctico semanal, evaluaciones de cierre mensual y liberación progresiva por fecha/hora (`release_at`).
- **Gestor Master Admin (`admin.html` → `Generados`):** Barra de progreso de producción (`X / 120 videos cargados`) y desplegable por semana para pegar las URLs de cada una de las 5 microlecciones sin editar código.

## 2. Flujo Operativo de Publicación Progresiva (Mediano Plazo)
1. **Producción por lotes mensuales (20 videos = 1 mes):**
   - Graba las 5 microlecciones (8–12 min) de una semana y súbelas a tu proveedor de video (YouTube oculto, Vimeo, Bunny Stream o Cloudflare Stream).
2. **Carga rápida en el Panel Master:**
   - Ingresa a `admin.html` → módulo **Generados (JSON + Horarios)** → selecciona `Curso: FeliCoach AI Academy · ai-nextgen`.
   - Expande la semana correspondiente (`🎬 Microlecciones & Videos`), pega las 5 URLs y ajusta la fecha/hora de despliegue (`release_at`).
   - Haz clic en **Guardar Despliegue de Sesiones y Horarios**.
3. **Publicación inmediata para alumnos inscritos:**
   - En cuanto guardas, las microlecciones pasan de `Próximamente` a reproductor activo en `classroom.html?slug=ai-nextgen-2026` y el contador de `/cursos/ai-academy/ai-nextgen/index.html` se actualiza automáticamente.

## 3. Hoja de Ruta de Escalamiento (12 Especializaciones)
1. **Fase 1 (Meses 1–2):** Grabar y publicar **Mes 1 (AI Discovery)** y **Mes 2 (AI Learning)** de *AI NextGen* (primeros 40 videos) para abrir cohorte beta.
2. **Fase 2 (Meses 3–4):** Completar **Mes 3 (AI Logic)** y **Mes 4 (AI Creator)** (videos 41–80) + habilitar pagos recurrentes en `Pagos y Suscripciones`.
3. **Fase 3 (Meses 5–6):** Completar **Mes 5 (AI Innovator)**, **Mes 6 (AI Builder)** y **Demo Day** (videos 81–120), emitiendo el certificado final de 120 horas en el Estudio de Certificados.
4. **Fase 4 (Expansión):** Reutilizar la misma plantilla JSON en `Generados` para lanzar *AI Business*, *AI Clinics*, *AI MedTech* y *AI for Parents* bajo `cursos/ai-academy/<especializacion>/`.
