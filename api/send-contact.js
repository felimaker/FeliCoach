import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';

function escHtml(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSupabaseAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

async function resolveSmtpConfig(sbAdmin) {
  let dbCfg = null;
  if (sbAdmin) {
    const { data } = await sbAdmin
      .from('admin_connections')
      .select('provider, public_config, secret_config, is_active')
      .eq('category', 'smtp')
      .order('updated_at', { ascending: false });

    if (Array.isArray(data) && data.length > 0) {
      dbCfg =
        data.find((c) => c.provider === 'gmail' && c.is_active !== false) ||
        data.find((c) => c.is_active !== false) ||
        data[0];
    }
  }

  const pub = dbCfg?.public_config || {};
  const sec = dbCfg?.secret_config || {};

  return {
    smtpHost: pub.smtpHost || process.env.GMAIL_SMTP_HOST || 'smtp.gmail.com',
    smtpPort: Number(pub.smtpPort || process.env.GMAIL_SMTP_PORT || 465),
    gmailUser: pub.gmailUser || pub.senderEmail || process.env.GMAIL_SMTP_USER || '',
    appPassword: sec.appPassword || sec.apiKey || process.env.GMAIL_SMTP_PASS || '',
    senderName: pub.senderName || 'FeliCoach · Contacto Web',
    recipientEmail:
      pub.recipientEmail ||
      pub.replyTo ||
      process.env.GMAIL_SMTP_TO ||
      pub.gmailUser ||
      process.env.GMAIL_SMTP_USER ||
      '',
    relayWebhookUrl: pub.relayWebhookUrl || '',
    isActive: dbCfg ? dbCfg.is_active !== false : true
  };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'JSON inválido' });
    }
  }

  const fullName = String(body.full_name || '').trim();
  const email = String(body.email || '').trim();
  const phone = String(body.phone || '').trim();
  const cityCompany = String(body.city_company || '').trim();
  const interest = String(body.interest || 'Contacto FeliCoach').trim();
  const sourcePage = String(body.source_page || 'landing').trim();
  const message = String(body.message || '').trim();
  const leadId = body.leadId ? String(body.leadId).trim() : null;
  const isTest = Boolean(body.isTest);

  if (!fullName || !email || !email.includes('@')) {
    return res.status(400).json({
      ok: false,
      error: 'Nombre completo y correo electrónico válidos son obligatorios.'
    });
  }

  const sbAdmin = getSupabaseAdminClient();
  const smtp = await resolveSmtpConfig(sbAdmin);

  if (!smtp.isActive) {
    return res.status(400).json({
      ok: false,
      provider: 'smtp_disabled',
      error: 'La conexión SMTP Gmail está desactivada en Admin → Social.'
    });
  }

  if (!smtp.gmailUser || !smtp.appPassword) {
    const missingMsg = !process.env.SUPABASE_SERVICE_ROLE_KEY
      ? 'Falta SUPABASE_SERVICE_ROLE_KEY o credenciales GMAIL_SMTP_USER/GMAIL_SMTP_PASS en Vercel.'
      : 'Falta configurar Gmail y App Password en Admin → Social → SMTP Gmail.';

    if (sbAdmin && leadId && !isTest) {
      await sbAdmin
        .from('social_leads')
        .update({ email_sent: false, email_provider: 'stored_only', email_error: missingMsg })
        .eq('id', leadId);
    }

    if (isTest) {
      return res.status(400).json({ ok: false, error: missingMsg });
    }

    return res.status(200).json({
      ok: false,
      provider: 'stored_only',
      message: `Lead guardado. Correo pendiente: ${missingMsg}`
    });
  }

  const targetTo = isTest && body.email ? body.email : smtp.recipientEmail || smtp.gmailUser;
  const subjectPrefix = isTest ? '[PRUEBA SMTP] ' : '[FeliCoach Lead] ';
  const subject = `${subjectPrefix}${interest} · ${fullName}`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
      <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; overflow:hidden;">
        <div style="background:#0f172a; color:#ffffff; padding:20px 24px;">
          <p style="margin:0; font-size:11px; letter-spacing:0.18em; text-transform:uppercase; color:#f97316; font-weight:700;">FeliCoach · ${isTest ? 'Prueba de Conexión SMTP' : 'Nuevo Lead Web'}</p>
          <h1 style="margin:6px 0 0; font-size:20px; font-weight:700;">${escHtml(interest)}</h1>
        </div>
        <div style="padding:24px;">
          <table style="width:100%; border-collapse:collapse; font-size:14px;">
            <tr><td style="padding:8px 0; color:#64748b; width:150px;">Nombre:</td><td style="padding:8px 0; font-weight:600;">${escHtml(fullName)}</td></tr>
            <tr><td style="padding:8px 0; color:#64748b;">Correo:</td><td style="padding:8px 0;"><a href="mailto:${escHtml(email)}" style="color:#0284c7;">${escHtml(email)}</a></td></tr>
            <tr><td style="padding:8px 0; color:#64748b;">Teléfono / WA:</td><td style="padding:8px 0;">${escHtml(phone || 'No especificado')}</td></tr>
            <tr><td style="padding:8px 0; color:#64748b;">Ciudad / Empresa:</td><td style="padding:8px 0;">${escHtml(cityCompany || 'No especificada')}</td></tr>
            <tr><td style="padding:8px 0; color:#64748b;">Origen:</td><td style="padding:8px 0;">${escHtml(sourcePage)}</td></tr>
          </table>
          <div style="margin-top:16px; padding:14px 16px; background:#f1f5f9; border-radius:10px; border-left:4px solid #ea580c;">
            <p style="margin:0 0 6px; font-size:11px; text-transform:uppercase; letter-spacing:0.12em; color:#64748b; font-weight:700;">Mensaje</p>
            <p style="margin:0; font-size:14px; line-height:1.55; white-space:pre-wrap;">${escHtml(message || 'Sin mensaje adicional.')}</p>
          </div>
          <p style="margin:20px 0 0; font-size:11px; color:#94a3b8;">Enviado automáticamente desde FeliCoach vía ${escHtml(smtp.smtpHost)}:${smtp.smtpPort}.</p>
        </div>
      </div>
    </div>
  `;

  const text = [
    `${subject}`,
    `Nombre: ${fullName}`,
    `Correo: ${email}`,
    `Teléfono: ${phone || '-'}`,
    `Ciudad / Empresa: ${cityCompany || '-'}`,
    `Origen: ${sourcePage}`,
    `Mensaje:\n${message || '-'}`
  ].join('\n');

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.smtpHost,
      port: smtp.smtpPort,
      secure: smtp.smtpPort === 465,
      auth: {
        user: smtp.gmailUser,
        pass: smtp.appPassword
      }
    });

    const info = await transporter.sendMail({
      from: `"${smtp.senderName}" <${smtp.gmailUser}>`,
      to: targetTo,
      replyTo: email,
      subject,
      text,
      html
    });

    if (smtp.relayWebhookUrl) {
      fetch(smtp.relayWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, email, phone, city_company: cityCompany, interest, source_page: sourcePage, message, isTest })
      }).catch(() => {});
    }

    if (sbAdmin && leadId && !isTest) {
      await sbAdmin
        .from('social_leads')
        .update({ email_sent: true, email_provider: 'gmail_smtp', email_error: '' })
        .eq('id', leadId);
    }

    return res.status(200).json({
      ok: true,
      provider: 'gmail_smtp',
      messageId: info.messageId || null,
      message: `Correo enviado correctamente a ${targetTo} vía Gmail SMTP.`
    });
  } catch (err) {
    const errMsg = err?.message || 'Error al conectar con smtp.gmail.com';
    if (sbAdmin && leadId && !isTest) {
      await sbAdmin
        .from('social_leads')
        .update({ email_sent: false, email_provider: 'gmail_smtp_error', email_error: errMsg })
        .eq('id', leadId);
    }
    return res.status(500).json({
      ok: false,
      provider: 'gmail_smtp_error',
      error: errMsg
    });
  }
}
