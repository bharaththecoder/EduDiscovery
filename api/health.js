import { getMongoDb } from './mongo.js';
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

  let dbReady = false;
  let collegeCount = 0;
  try {
    const db = await getMongoDb();
    if (db) {
      await db.command({ ping: 1 });
      collegeCount = await db.collection('colleges').countDocuments();
      dbReady = true;
    }
  } catch {
    dbReady = false;
  }

  return res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    database: 'mongodb',
    dbReady,
    collegeCount,
    timestamp: new Date().toISOString(),
  });
}
