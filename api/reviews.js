import crypto from 'crypto';
import admin from './firebaseAdmin.js';
import { getMongoDb } from './mongo.js';
import { applyRateLimit } from './rateLimiter.js';

async function getAuthenticatedUser(req) {
  const authHeader = req.headers?.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    return await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
  } catch {
    return null;
  }
}

export default async function reviewsHandler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();

  const allowed = await applyRateLimit(req, res, { prefix: 'reviews', limit: 60, windowSeconds: 60 });
  if (!allowed) return;

  const db = await getMongoDb();
  if (!db) {
    return res.status(503).json({ error: 'MongoDB not configured' });
  }

  if (req.method === 'GET') {
    const collegeId = String(req.query?.collegeId || '').trim().toLowerCase();
    if (!collegeId) {
      return res.status(400).json({ error: 'collegeId is required' });
    }
    try {
      const reviews = await db
        .collection('reviews')
        .find({ collegeId })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();
      return res.status(200).json({ reviews });
    } catch (err) {
      console.error('[api/reviews] GET error:', err);
      return res.status(500).json({ error: 'Failed to load reviews' });
    }
  }

  const user = await getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized: sign in to post or delete reviews' });
  }

  if (req.method === 'POST') {
    const {
      collegeId: rawCollegeId,
      universityId,
      rating,
      text,
      authorName,
      userName,
      userPhoto,
    } = req.body || {};
    const collegeId = rawCollegeId || universityId;
    const resolvedAuthor = authorName || userName || user.name || 'Student';
    const numRating = Number(rating);
    if (!collegeId || !text || typeof text !== 'string' || !text.trim() || !Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Valid collegeId, rating (1-5), and text are required' });
    }
    const id = crypto.randomUUID();
    const doc = {
      _id: id,
      id,
      collegeId: String(collegeId).trim().toLowerCase(),
      userId: user.uid,
      authorName: String(resolvedAuthor).trim().slice(0, 80) || 'Student',
      userName: String(resolvedAuthor).trim().slice(0, 80) || 'Student',
      userPhoto: typeof userPhoto === 'string' ? userPhoto : null,
      rating: numRating,
      text: text.trim().slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    await db.collection('reviews').insertOne(doc);
    return res.status(201).json({ success: true, review: doc });
  }

  if (req.method === 'DELETE') {
    const id = String(req.query?.id || '').trim();
    if (!id) return res.status(400).json({ error: 'Review id is required' });
    const existing = await db.collection('reviews').findOne({ _id: id });
    if (!existing) return res.status(404).json({ error: 'Review not found' });
    if (existing.userId !== user.uid) {
      return res.status(403).json({ error: 'Forbidden: you can only delete your own review' });
    }
    await db.collection('reviews').deleteOne({ _id: id });
    return res.status(200).json({ success: true, deletedId: id });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
