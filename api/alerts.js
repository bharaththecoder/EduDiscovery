import admin from './firebaseAdmin.js';
import { applyRateLimit } from './rateLimiter.js';

function buildBrandedHtml({ title, message, ctaLabel = 'Open EduDiscovery', ctaUrl = 'https://edu-discovery.vercel.app' }) {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f8f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px;background:#ffffff;border-radius:18px;border:1px solid #d1fae5;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#00875a,#059669);padding:24px 28px;color:#ffffff;">
              <div style="font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;opacity:0.9;">EduDiscovery AP</div>
              <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">${title}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;color:#1e293b;font-size:14.5px;line-height:1.6;">
              ${message}
              <div style="margin-top:24px;">
                <a href="${ctaUrl}" style="display:inline-block;background:#00875a;color:#ffffff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:10px;font-size:13.5px;">${ctaLabel}</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;background:#f8fafc;color:#64748b;font-size:11.5px;border-top:1px solid #e2e8f0;">
              EduDiscovery AP · Verified AP EAPCET Counseling &amp; Fees · <a href="https://edu-discovery.vercel.app/privacy" style="color:#00875a;">Privacy Policy</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function isAuthorized(req) {
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
      if (decoded.admin === true || (decoded.email && adminEmails.includes(decoded.email.toLowerCase()))) {
        return true;
      }
    } catch {
      return false;
    }
  }
  const secret = process.env.ALERT_SECRET || process.env.SEED_SECRET;
  return Boolean(secret && req.headers?.['x-alert-secret'] === secret);
}

export default async function alertsHandler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const allowed = await applyRateLimit(req, res, { prefix: 'alerts', limit: 20, windowSeconds: 60 });
  if (!allowed) return;

  if (!(await isAuthorized(req))) {
    return res.status(403).json({ error: 'Forbidden: admin credentials required' });
  }

  const { to, subject, title, message, ctaLabel, ctaUrl } = req.body || {};
  if (!to || !subject || !message) {
    return res.status(400).json({ error: 'Missing required fields: to, subject, message' });
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return res.status(503).json({ error: 'RESEND_API_KEY not configured in environment variables' });
  }

  try {
    const html = buildBrandedHtml({ title: title || subject, message, ctaLabel, ctaUrl });
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.ALERT_FROM_EMAIL || 'EduDiscovery AP <onboarding@resend.dev>',
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return res.status(resp.status).json({ error: data.message || 'Email provider error' });
    }
    return res.status(200).json({ success: true, id: data.id });
  } catch (err) {
    console.error('[api/alerts] Send error:', err);
    return res.status(500).json({ error: 'Failed to send branded email alert' });
  }
}
