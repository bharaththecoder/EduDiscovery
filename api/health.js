import { db } from './firebaseAdmin.js';
import { applyRateLimit } from './rateLimiter.js';

export default async function healthHandler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const allowed = await applyRateLimit(req, res, {
    prefix: 'health',
    limit: 60,
    windowSeconds: 60,
  });
  if (!allowed) return;

  res.setHeader('Cache-Control', 'no-store');

  let firestoreReady = false;
  let collegeCount = 0;
  if (db) {
    try {
      const snap = await db.collection('colleges').count().get();
      collegeCount = snap.data().count || 0;
      firestoreReady = true;
    } catch {
      firestoreReady = false;
    }
  }

  return res.status(firestoreReady ? 200 : 503).json({
    status: firestoreReady ? 'ok' : 'degraded',
    firestoreReady,
    collegeCount,
    timestamp: new Date().toISOString(),
  });
}
