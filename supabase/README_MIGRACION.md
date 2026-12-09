# Guía de Activación de Migración SQL — FeliCoach LMS & Admin Master

## 1. Ejecutar Migración Maestra en Supabase
1. Abre tu panel de Supabase: `https://supabase.com/dashboard/project/mflwozlljcgphtuvkmxj/sql/new`
2. Copia todo el contenido de `supabase/migrations/002_felicoach_lms_admin_master.sql` (esta migración ya incluye todo lo de `001` más los módulos de Talleres, Lista de Solicitudes, Ventana de 7 Días, Estudio de Certificados, Aliados, Firmas y Conexiones Admin).
3. Pégalo en el **SQL Editor** y pulsa **Run**.

## 2. Configurar Google Auth y Redirecciones en Supabase
1. Ve a **Authentication → URL Configuration**:
   - **Site URL:** `https://felicoach.com` (o `http://localhost:8000` mientras pruebas en local)
   - **Redirect URLs:** agrega:
     - `http://localhost:8000/portal.html`
     - `http://localhost:8000/admin.html`
     - `https://felicoach.com/portal.html`
     - `https://felicoach.com/admin.html`
2. En **Authentication → Providers → Google**: activa Google OAuth con tu Client ID y Client Secret de Google Cloud.

## 3. Rol Administrador Master Automático
La tabla `public.admin_emails` ya incluye por defecto:
- `felicoach@gmail.com`
- `carlos@felicoach.com`
- `info@felicoach.com`

Además, el **primer usuario** que cree cuenta en la plataforma recibe automáticamente el rol `admin`. Puedes agregar más administradores desde el **Módulo Usuarios** del Panel Admin Master (`admin.html`).
