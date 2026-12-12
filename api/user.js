import admin from './firebaseAdmin.js';
import { getMongoDb } from './mongo.js';
import { applyRateLimit } from './rateLimiter.js';

async function getAuthenticatedUid(req) {
  const authHeader = req.headers?.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
    return decoded.uid || null;
  } catch {
    return null;
  }
}

export default async function userHandler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();

  const allowed = await applyRateLimit(req, res, { prefix: 'user', limit: 60, windowSeconds: 60 });
  if (!allowed) return;

  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    return res.status(401).json({ error: 'Unauthorized: valid Firebase ID token required' });
  }

  const db = await getMongoDb();
  if (!db) {
    return res.status(503).json({ error: 'MongoDB not configured' });
  }

  if (req.method === 'GET') {
    try {
      const [profile, activity] = await Promise.all([
        db.collection('users').findOne({ _id: uid }),
        db.collection('user_activity').findOne({ _id: uid }),
      ]);
      return res.status(200).json({
        profile: profile || null,
        activity: activity || { recentViews: [], recentSearches: [] },
      });
    } catch (err) {
      console.error('[api/user] GET error:', err);
      return res.status(500).json({ error: 'Failed to load user data' });
    }
  }

  if (req.method === 'PATCH' || req.method === 'POST') {
    const action = req.query?.action;
    const body = req.body || {};

    try {
      if (action === 'activity') {
        const {
          recentViews,
          recentSearches,
          comparisons,
          webOptionsRuns,
          wishlistEvents,
          pageVisits,
        } = body;
        const update = { lastActiveAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        if (Array.isArray(recentViews)) update.recentViews = recentViews.slice(0, 15);
        if (Array.isArray(recentSearches)) update.recentSearches = recentSearches.slice(0, 15);
        if (Array.isArray(comparisons)) update.comparisons = comparisons.slice(0, 10);
        if (Array.isArray(webOptionsRuns)) update.webOptionsRuns = webOptionsRuns.slice(0, 10);
        if (Array.isArray(wishlistEvents)) update.wishlistEvents = wishlistEvents.slice(0, 20);
        if (Array.isArray(pageVisits)) update.pageVisits = pageVisits.slice(0, 20);
        await db.collection('user_activity').updateOne(
          { _id: uid },
          { $set: update },
          { upsert: true }
        );
        return res.status(200).json({ success: true });
      }

      // Profile / wishlist / quizResults update
      const safeUpdate = { ...body, id: uid, updatedAt: new Date().toISOString() };
      delete safeUpdate._id;
      await db.collection('users').updateOne(
        { _id: uid },
        { $set: safeUpdate },
        { upsert: true }
      );
      return res.status(200).json({ success: true });
    } catch (err) {
      console.error('[api/user] Write error:', err);
      return res.status(500).json({ error: 'Failed to save user data' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
