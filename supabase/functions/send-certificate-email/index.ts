// ============================================================================
// Supabase Edge Function: send-certificate-email
// Despacha notificaciones de aprobación y certificados firmados usando la
// conexión SMTP / Proveedor Email configurada en el Módulo Conexiones Admin.
// ============================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: authHeader } }
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'No autenticado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Permisos insuficientes (requiere Admin Master)' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const body = await req.json();
    const { connectionId, to, subject, html } = body;

    const { data: conn, error: connErr } = await adminClient
      .from('admin_connections')
      .select('*')
      .eq('id', connectionId)
      .maybeSingle();

    if (connErr || !conn) {
      return new Response(JSON.stringify({ error: 'Conexión de correo no encontrada' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const pub = conn.public_config || {};
    const sec = conn.secret_config || {};
    const fromHeader = `${pub.senderName || 'FeliCoach Academy'} <${pub.senderEmail || 'noreply@felicoach.com'}>`;

    // Soporte nativo para API Resend / SendGrid / Webhook SMTP Relay
    if (conn.provider === 'resend' && sec.apiKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sec.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ from: fromHeader, to: [to], subject, html })
      });
      const payload = await res.json();
      return new Response(JSON.stringify({ ok: res.ok, provider: 'resend', payload }), {
        status: res.ok ? 200 : 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (pub.relayWebhookUrl) {
      const res = await fetch(pub.relayWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: fromHeader, to, subject, html, smtpHost: pub.smtpHost })
      });
      return new Response(JSON.stringify({ ok: res.ok, provider: 'webhook_relay' }), {
        status: res.ok ? 200 : 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        simulated: true,
        message: 'Conexión validada. Configura API Key (Resend) o Webhook Relay SMTP para despacho externo.'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
