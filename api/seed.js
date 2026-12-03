import admin from "./firebaseAdmin.js";
import { getMongoDb } from "./mongo.js";
import dotenv from "dotenv";

dotenv.config();

export default async function seedHandler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // ── Strict Server-Side Security Guard: Admin Authorization Required ─────────
  // Rejects unauthorized requests BEFORE any database write, embedding, or paid API call.
  let isAuthorizedAdmin = false;

  // 1. Verify Firebase ID Token if provided in Authorization header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.split('Bearer ')[1];
    try {
      const decoded = await admin.auth().verifyIdToken(idToken);
      const adminEmails = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);

      // Explicit role check: trusted custom claim OR server-controlled admin email list
      if (decoded.admin === true || (decoded.email && adminEmails.includes(decoded.email.toLowerCase()))) {
        isAuthorizedAdmin = true;
      } else {
        console.warn(`[Seeder] User ${decoded.email || decoded.uid} attempted seed without admin privileges.`);
      }
    } catch (tokenErr) {
      console.warn('[Seeder] Token verification failed:', tokenErr.message);
    }
  }

  // 2. Safe local CLI fallback: allow server-side pre-shared secret ONLY IF explicitly configured
  const serverSecret = process.env.SEED_SECRET;
  const providedSecret = req.headers['x-seed-secret'];
  if (!isAuthorizedAdmin && serverSecret && providedSecret && providedSecret === serverSecret) {
    isAuthorizedAdmin = true;
  }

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

