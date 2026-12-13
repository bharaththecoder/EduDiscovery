import { getMongoDb } from "./mongo.js";
import { applyRateLimit } from "./rateLimiter.js";
import { applyCors, escapeHtml } from "../lib/apiSecurity.js";

const BASE_URL = 'https://edu-discovery.vercel.app';
const DEFAULT_IMAGE = `${BASE_URL}/logo.jpg`;
const DEFAULT_TITLE = 'EduDiscovery — AP Engineering Colleges & EAPCET Cutoffs';
const DEFAULT_DESC =
  'Explore verified AP EAPCET closing ranks, tuition fees, college reviews, and intelligent Web Options ranking tool for Andhra Pradesh.';

// Bounded in-memory cache (max 300 entries, 1h TTL) for fast metadata resolution
const metaCache = new Map();
const META_CACHE_MAX = 300;
const META_CACHE_TTL_MS = 60 * 60 * 1000;

function buildOgHtml({ title, description, image, url }) {
  const safeTitle = escapeHtml(title || DEFAULT_TITLE);
  const safeDesc = escapeHtml(description || DEFAULT_DESC);
  const safeImage = escapeHtml(image || DEFAULT_IMAGE);
  const safeUrl = escapeHtml(url || BASE_URL);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDesc}" />
  <link rel="canonical" href="${safeUrl}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="EduDiscovery AP" />
  <meta property="og:url" content="${safeUrl}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDesc}" />
  <meta property="og:image" content="${safeImage}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="${safeUrl}" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDesc}" />
  <meta name="twitter:image" content="${safeImage}" />
</head>
<body>
  <p>${safeTitle}</p>
</body>
</html>`;
}

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const allowed = await applyRateLimit(req, res, { prefix: 'meta', limit: 60, windowSeconds: 60 });
  if (!allowed) return;

  const { id, format } = req.query || {};
  const isHtml = format === 'html';

  if (!id || typeof id !== 'string') {
    if (isHtml) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(buildOgHtml({ title: DEFAULT_TITLE, description: DEFAULT_DESC, image: DEFAULT_IMAGE, url: BASE_URL }));
    }
    return res.status(400).json({ error: 'Missing university id parameter' });
  }

  const normalizedId = decodeURIComponent(id).trim().toLowerCase();
  const pageUrl = `${BASE_URL}/university/${encodeURIComponent(normalizedId)}`;

  // Check cache first
  if (metaCache.has(normalizedId)) {
    const entry = metaCache.get(normalizedId);
    if (Date.now() - entry.ts < META_CACHE_TTL_MS) {
      if (isHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
        return res.status(200).send(buildOgHtml(entry.data));
      }
      return res.status(200).json(entry.data);
    }
    metaCache.delete(normalizedId);
  }

  try {
    const db = await getMongoDb();
    if (!db) {
      if (isHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(buildOgHtml({ title: DEFAULT_TITLE, description: DEFAULT_DESC, image: DEFAULT_IMAGE, url: pageUrl }));
      }
      return res.status(503).json({ error: 'Database not configured' });
    }

    const projection = { _id: 0, id: 1, name: 1, shortName: 1, city: 1, naac: 1, placements: 1, image: 1 };
    let data = await db.collection('colleges').findOne({ id: normalizedId }, { projection });

    if (!data) {
      data = await db.collection('colleges').findOne({ shortName: id.trim().toUpperCase() }, { projection });
    }

    if (!data) {
      if (isHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(buildOgHtml({ title: DEFAULT_TITLE, description: DEFAULT_DESC, image: DEFAULT_IMAGE, url: pageUrl }));
      }
      return res.status(404).json({ error: 'University not found' });
    }

    const metadata = {
      title: `${data.name} (${data.shortName || data.city}) - Fees, Placements & Admission 2026 | EduDiscovery`,
      description: `${data.name} in ${data.city}, AP. NAAC ${data.naac || 'A'}, verified placements (${(data.placements || []).slice(0, 2).map(p => `${p.company} ${p.package}`).join(', ') || 'N/A'}), and admission guidance.`,
      image: data.image || DEFAULT_IMAGE,
      url: pageUrl,
      siteName: 'EduDiscovery AP',
      city: data.city,
      naac: data.naac
    };

    if (metaCache.size >= META_CACHE_MAX) {
      const oldestKey = metaCache.keys().next().value;
      if (oldestKey !== undefined) metaCache.delete(oldestKey);
    }
    metaCache.set(normalizedId, { ts: Date.now(), data: metadata });

    if (isHtml) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).send(buildOgHtml(metadata));
    }
    return res.status(200).json(metadata);
  } catch (error) {
    console.error('[MetaAPI] Failed to fetch university metadata:', error);
    if (isHtml) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(buildOgHtml({ title: DEFAULT_TITLE, description: DEFAULT_DESC, image: DEFAULT_IMAGE, url: pageUrl }));
    }
    return res.status(500).json({ error: 'Internal server error resolving metadata' });
  }
}
