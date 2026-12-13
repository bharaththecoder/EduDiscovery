import { getMongoDb } from './mongo.js';
import { applyRateLimit } from './rateLimiter.js';
import { applyCors, verifyFirebaseUser, pickAllowedFields, isSafeHttpsUrl } from '../lib/apiSecurity.js';

const USER_PROFILE_ALLOWLIST = [
  'name',
  'email',
  'bio',
  'city',
  'tags',
  'wishlist',
  'quizResults',
  'preferences',
  'isNewUser',
  'photoURL',
];

export default async function userHandler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const allowed = await applyRateLimit(req, res, { prefix: 'user', limit: 60, windowSeconds: 60 });
  if (!allowed) return;

  const user = await verifyFirebaseUser(req);
  const uid = user?.uid || null;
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

      // Profile / wishlist / quizResults update (strict field allowlist)
      const safeUpdate = pickAllowedFields(body, USER_PROFILE_ALLOWLIST);
      if (typeof safeUpdate.name === 'string') safeUpdate.name = safeUpdate.name.trim().slice(0, 80);
      if (typeof safeUpdate.bio === 'string') safeUpdate.bio = safeUpdate.bio.trim().slice(0, 300);
      if (typeof safeUpdate.city === 'string') safeUpdate.city = safeUpdate.city.trim().slice(0, 80);
      if (Array.isArray(safeUpdate.tags)) {
        safeUpdate.tags = safeUpdate.tags.filter((t) => typeof t === 'string').slice(0, 20);
      }
      if (Array.isArray(safeUpdate.wishlist)) {
        safeUpdate.wishlist = safeUpdate.wishlist
          .filter((id) => typeof id === 'string' && /^[a-z0-9-]{2,80}$/i.test(id))
          .slice(0, 200);
      }
      if (safeUpdate.photoURL !== undefined && !isSafeHttpsUrl(safeUpdate.photoURL)) {
        delete safeUpdate.photoURL;
      }
      safeUpdate.id = uid;
      safeUpdate.updatedAt = new Date().toISOString();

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
