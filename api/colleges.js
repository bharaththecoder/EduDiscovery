import admin from './firebaseAdmin.js';
import { getMongoDb } from './mongo.js';
import { applyRateLimit } from './rateLimiter.js';

const COLLEGE_ID_REGEX = /^[a-z0-9-]{2,80}$/;

const SLIM_PROJECTION = {
  _id: 0,
  id: 1,
  name: 1,
  shortName: 1,
  code: 1,
  city: 1,
  district: 1,
  state: 1,
  region: 1,
  category: 1,
  convenerFee: 1,
  mgmtFee: 1,
  branchFees: 1,
  tags: 1,
  image: 1,
  nirf: 1,
  naac: 1,
  avgPackage: 1,
  placementRate: 1,
  cutoffs: 1,
  feeIntelligence: 1,
  feeAttribution: 1,
  about: 1,
  website: 1,
  updatedAt: 1,
};

async function verifyAdminRequest(req) {
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.split('Bearer ')[1];
    try {
      const decoded = await admin.auth().verifyIdToken(idToken);
      const adminEmails = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

      if (decoded.admin === true || (decoded.email && adminEmails.includes(decoded.email.toLowerCase()))) {
        return true;
      }
    } catch {
      return false;
    }
  }

  const serverSecret = process.env.SEED_SECRET;
  const providedSecret = req.headers?.['x-seed-secret'];
  if (serverSecret && providedSecret && providedSecret === serverSecret) {
    return true;
  }

  return false;
}

export default async function collegesHandler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const allowed = await applyRateLimit(req, res, {
    prefix: 'colleges',
    limit: 60,
    windowSeconds: 60,
  });
  if (!allowed) return;

  if (req.method === 'GET') {
    if (req.query?.adminCheck === '1') {
      const isAdmin = await verifyAdminRequest(req);
      return res.status(isAdmin ? 200 : 403).json({ isAdmin });
    }

    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

    const { id, category, city, q } = req.query || {};

    if (id !== undefined) {
      const cleanId = String(id).trim().toLowerCase();
      if (!COLLEGE_ID_REGEX.test(cleanId)) {
        return res.status(400).json({ error: 'Invalid college ID format' });
      }
      try {
        const db = await getMongoDb();
        if (!db) return res.status(503).json({ error: 'MongoDB not configured' });
        const college = await db.collection('colleges').findOne({ id: cleanId }, { projection: { _id: 0 } });
        if (!college) {
          return res.status(404).json({ error: 'College not found' });
        }
        return res.status(200).json({ college });
      } catch (err) {
        console.error('[api/colleges] Detail fetch error:', err);
        return res.status(500).json({ error: 'Failed to load college details' });
      }
    }

    try {
      const db = await getMongoDb();
      if (!db) return res.status(503).json({ error: 'MongoDB not configured' });

      const filter = {};
      if (category && typeof category === 'string' && category.length <= 60) {
        filter.category = { $regex: `^${category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' };
      }
      if (city && typeof city === 'string' && city.length <= 60) {
        filter.city = { $regex: `^${city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' };
      }
      if (q && typeof q === 'string' && q.length <= 80) {
        const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { name: { $regex: escaped, $options: 'i' } },
          { shortName: { $regex: escaped, $options: 'i' } },
          { code: { $regex: escaped, $options: 'i' } },
        ];
      }

      const colleges = await db.collection('colleges').find(filter, { projection: SLIM_PROJECTION }).toArray();
      return res.status(200).json({ count: colleges.length, colleges });
    } catch (err) {
      console.error('[api/colleges] List fetch error:', err);
      return res.status(500).json({ error: 'Failed to load colleges' });
    }
  }

  if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'DELETE') {
    const isAdmin = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Forbidden: administrative privileges required.' });
    }

    const db = await getMongoDb();
    if (!db) {
      return res.status(503).json({ error: 'MongoDB not configured' });
    }

    if (req.method === 'DELETE') {
      const targetId = String(req.query?.id || req.body?.id || '').trim().toLowerCase();
      if (!COLLEGE_ID_REGEX.test(targetId)) {
        return res.status(400).json({ error: 'Invalid college ID format' });
      }
      await db.collection('colleges').deleteOne({ id: targetId });
      return res.status(200).json({ success: true, deletedId: targetId });
    }

    const payload = req.body?.college || req.body;
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: 'Invalid college payload' });
    }

    const cleanId = String(payload.id || '').trim().toLowerCase();
    if (!COLLEGE_ID_REGEX.test(cleanId)) {
      return res.status(400).json({ error: 'Invalid or missing college ID (2-80 lowercase alphanumeric/hyphen chars)' });
    }

    if (req.method === 'POST' && (!payload.name || typeof payload.name !== 'string')) {
      return res.status(400).json({ error: 'College name is required' });
    }

    if (payload.convenerFee !== undefined && (typeof payload.convenerFee !== 'number' || payload.convenerFee < 0)) {
      return res.status(400).json({ error: 'convenerFee must be a non-negative number' });
    }

    if (payload.mgmtFee !== undefined && (typeof payload.mgmtFee !== 'number' || payload.mgmtFee < 0)) {
      return res.status(400).json({ error: 'mgmtFee must be a non-negative number' });
    }

    try {
      const docData = {
        ...payload,
        id: cleanId,
        updatedAt: new Date().toISOString(),
      };
      await db.collection('colleges').updateOne(
        { id: cleanId },
        { $set: docData },
        { upsert: true }
      );
      return res.status(200).json({ success: true, college: docData });
    } catch (err) {
      console.error('[api/colleges] Write error:', err);
      return res.status(500).json({ error: 'Failed to save college' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
