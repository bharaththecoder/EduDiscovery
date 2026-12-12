import admin, { db } from './firebaseAdmin.js';
import { applyRateLimit } from './rateLimiter.js';

const COLLEGE_ID_REGEX = /^[a-z0-9-]{2,80}$/;

function projectSlimCollege(id, data) {
  return {
    id,
    name: data.name,
    shortName: data.shortName,
    code: data.code,
    city: data.city,
    district: data.district,
    state: data.state,
    region: data.region,
    category: data.category,
    convenerFee: data.convenerFee,
    mgmtFee: data.mgmtFee,
    branchFees: data.branchFees,
    tags: data.tags,
    image: data.image,
    nirf: data.nirf,
    naac: data.naac,
    avgPackage: data.avgPackage,
    placementRate: data.placementRate,
    cutoffs: data.cutoffs,
    feeIntelligence: data.feeIntelligence,
    feeAttribution: data.feeAttribution,
    about: data.about,
    website: data.website,
    updatedAt: data.updatedAt,
  };
}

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

  // Rate limit all requests (60 req/min per IP)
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

    if (!db) {
      return res.status(503).json({ error: 'Database service unavailable' });
    }

    const { id, category, city, q } = req.query || {};

    // Detail Mode: GET /api/colleges?id=<collegeId>
    if (id !== undefined) {
      const cleanId = String(id).trim().toLowerCase();
      if (!COLLEGE_ID_REGEX.test(cleanId)) {
        return res.status(400).json({ error: 'Invalid college ID format' });
      }
      try {
        const snap = await db.collection('colleges').doc(cleanId).get();
        if (!snap.exists) {
          return res.status(404).json({ error: 'College not found' });
        }
        return res.status(200).json({ college: { id: snap.id, ...snap.data() } });
      } catch (err) {
        console.error('[api/colleges] Detail fetch error:', err);
        return res.status(500).json({ error: 'Failed to load college details' });
      }
    }

    // Slim Index Mode: GET /api/colleges
    try {
      const snap = await db.collection('colleges').get();
      let colleges = snap.docs.map((doc) => projectSlimCollege(doc.id, doc.data()));

      if (category && typeof category === 'string' && category.length <= 60) {
        const catLower = category.trim().toLowerCase();
        colleges = colleges.filter((c) => (c.category || '').toLowerCase() === catLower);
      }

      if (city && typeof city === 'string' && city.length <= 60) {
        const cityLower = city.trim().toLowerCase();
        colleges = colleges.filter((c) => (c.city || '').toLowerCase() === cityLower);
      }

      if (q && typeof q === 'string' && q.length <= 80) {
        const qLower = q.trim().toLowerCase();
        colleges = colleges.filter(
          (c) =>
            (c.name || '').toLowerCase().includes(qLower) ||
            (c.shortName || '').toLowerCase().includes(qLower) ||
            (c.code || '').toLowerCase().includes(qLower)
        );
      }

      return res.status(200).json({
        count: colleges.length,
        colleges,
      });
    } catch (err) {
      console.error('[api/colleges] List fetch error:', err);
      return res.status(500).json({ error: 'Failed to load colleges' });
    }
  }

  // Admin-only mutations (POST, PATCH, DELETE)
  if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'DELETE') {
    const isAdmin = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Forbidden: administrative privileges required.' });
    }

    if (!db) {
      return res.status(503).json({ error: 'Database service unavailable' });
    }

    if (req.method === 'DELETE') {
      const targetId = String(req.query?.id || req.body?.id || '').trim().toLowerCase();
      if (!COLLEGE_ID_REGEX.test(targetId)) {
        return res.status(400).json({ error: 'Invalid college ID format' });
      }
      await db.collection('colleges').doc(targetId).delete();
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
      await db.collection('colleges').doc(cleanId).set(docData, { merge: req.method === 'PATCH' });
      return res.status(200).json({ success: true, college: docData });
    } catch (err) {
      console.error('[api/colleges] Write error:', err);
      return res.status(500).json({ error: 'Failed to save college' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
