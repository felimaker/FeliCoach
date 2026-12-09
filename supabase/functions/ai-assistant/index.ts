// ============================================================================
// Supabase Edge Function: ai-assistant
// Proxy seguro para el Sub-módulo de IA configurado en Conexiones Admin
// Soporta Google Gemini y OpenAI sin exponer API Keys en el navegador.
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
      return new Response(JSON.stringify({ error: 'Sesión requerida' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { prompt, task } = await req.json();

    const { data: aiConn } = await adminClient
      .from('admin_connections')
      .select('*')
      .eq('category', 'ai')
      .eq('is_active', true)
      .order('is_default', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!aiConn || !aiConn.secret_config?.apiKey) {
      return new Response(
        JSON.stringify({ error: 'No hay conexión de IA activa con API Key en Conexiones Admin.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const provider = aiConn.provider || 'gemini';
    const model = aiConn.public_config?.model || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
    const systemPrompt =
      aiConn.public_config?.systemPrompt ||
      'Eres el asistente ejecutivo de FeliCoach Academy liderado por Carlos Molano. Responde en español claro, estratégico y conciso.';

    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${aiConn.secret_config.apiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: `[Tarea: ${task || 'general'}]\n${prompt}` }] }]
        })
      });
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return new Response(JSON.stringify({ ok: res.ok, text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${aiConn.secret_config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ]
      })
    });
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content || '';
    return new Response(JSON.stringify({ ok: res.ok, text }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
