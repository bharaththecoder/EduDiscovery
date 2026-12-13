import { getMongoDb } from "./mongo.js";
import { applyRateLimit } from "./rateLimiter.js";
import { applyCors, verifyAdminRequest } from "../lib/apiSecurity.js";
import dotenv from "dotenv";

dotenv.config();

export default async function seedHandler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const allowed = await applyRateLimit(req, res, { prefix: 'seed', limit: 10, windowSeconds: 60 });
  if (!allowed) return;

  const isAuthorizedAdmin = await verifyAdminRequest(req, {
    secretEnvKeys: ['SEED_SECRET'],
    secretHeader: 'x-seed-secret',
  });

  // 3. Fail-Closed: reject all unauthorized requests immediately
  if (!isAuthorizedAdmin) {
    return res.status(403).json({
      error: 'Forbidden: administrative privileges required. Sign in with an authorized admin account or provide valid server credentials.'
    });
  }

  try {
    const { colleges } = req.body || {};
    if (!colleges || !Array.isArray(colleges)) {
      return res.status(400).json({ error: "Please provide 'colleges' array in request body." });
    }

    // Cap payload size to prevent abuse (supports 200+ college catalogs)
    if (colleges.length > 500) {
      return res.status(400).json({ error: "Cannot seed more than 500 colleges at once." });
    }

    console.log(`Starting to seed ${colleges.length} colleges to MongoDB...`);
    const db = await getMongoDb();
    if (!db) {
      return res.status(503).json({ error: 'MongoDB not configured' });
    }

    const ops = colleges.map((c) => ({
      updateOne: {
        filter: { id: c.id },
        update: { $set: { ...c, updatedAt: new Date().toISOString() } },
        upsert: true,
      },
    }));

    if (ops.length > 0) {
      await db.collection('colleges').bulkWrite(ops);
    }

    res.status(200).json({ success: true, seeded: colleges.length, total: colleges.length });

  } catch (error) {
    console.error("Seeding Error:", error);
    // Never expose raw error messages — use a generic message
    res.status(500).json({ error: "Internal seeding error. Check server logs." });
  }
}

