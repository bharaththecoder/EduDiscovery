import crypto from 'crypto';
import admin from '../api/firebaseAdmin.js';

const ALLOWED_ORIGINS = new Set([
  'https://edu-discovery.vercel.app',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
]);

export function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  // Allow Vercel preview deployments for this project
  if (/^https:\/\/edu-discovery-[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
}

export function applyCors(req, res) {
  if (typeof res?.setHeader !== 'function') return;
  const origin = req?.headers?.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Seed-Secret, X-Alert-Secret');
}

/**
 * Constant-time secret comparison using SHA-256 digests so length differences
 * never leak timing information.
 */
export function timingSafeSecretMatch(provided, expected) {
  if (!provided || !expected || typeof provided !== 'string' || typeof expected !== 'string') {
    return false;
  }
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function verifyFirebaseUser(req) {
  const authHeader = req?.headers?.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;
  try {
    return await admin.auth().verifyIdToken(idToken);
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(req, { secretEnvKeys = ['SEED_SECRET'], secretHeader = 'x-seed-secret' } = {}) {
  const decoded = await verifyFirebaseUser(req);
  if (decoded) {
    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (decoded.admin === true || (decoded.email && adminEmails.includes(decoded.email.toLowerCase()))) {
      return true;
    }
  }

  const providedSecret = req?.headers?.[secretHeader];
  if (providedSecret) {
    for (const envKey of secretEnvKeys) {
      const serverSecret = process.env[envKey];
      if (timingSafeSecretMatch(providedSecret, serverSecret)) {
        return true;
      }
    }
  }

  return false;
}

export function pickAllowedFields(source, allowedKeys) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return {};
  }
  const out = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  return out;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSafeHttpsUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
