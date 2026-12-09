# Guía Rápida de Migración en Supabase — FeliCoach Academy

Sigue estos pasos para activar la base de datos y Google Auth en tu proyecto `https://mflwozlljcgphtuvkmxj.supabase.co`:

1. **Ejecutar la Migración SQL:**
   - Entra a tu panel de Supabase → **SQL Editor** → **New query**.
   - Copia y pega todo el contenido de [001_felicoach_academy_schema.sql](file:///Users/carlos/Documents/GitHub/FeliCoach/supabase/migrations/001_felicoach_academy_schema.sql) y presiona **Run**.
   - Esto crea las tablas `profiles`, `courses` (con 5 cursos precargados), `enrollments`, `certificates` y `content_subscriptions`, junto con sus políticas **RLS** y el trigger automático `on_auth_user_created`.

2. **Configurar URLs de Redirección (Auth → URL Configuration):**
   - **Site URL:** `https://felicoach.com`
   - **Redirect URLs:** agrega:
     - `https://felicoach.com/portal.html`
     - `https://felicoach.com/`
     - `http://localhost:8000/portal.html` (para pruebas locales)
     - `http://127.0.0.1:8000/portal.html`

3. **Activar Google Auth (Auth → Providers → Google):**
   - Activa **Enable Sign in with Google** e ingresa tu `Client ID` y `Client Secret` de Google Cloud Console.
   - En Google Cloud Console, asegúrate de tener como *Authorized redirect URI*:
     `https://mflwozlljcgphtuvkmxj.supabase.co/auth/v1/callback`
