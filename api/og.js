import { getMongoDb } from './mongo.js';
import { applyRateLimit } from './rateLimiter.js';

const BASE_URL = 'https://edu-discovery.vercel.app';
const DEFAULT_IMAGE = `${BASE_URL}/logo.jpg`;
const DEFAULT_TITLE = 'EduDiscovery — AP Engineering Colleges & EAPCET Cutoffs';
const DEFAULT_DESC =
  'Explore verified AP EAPCET closing ranks, tuition fees, college reviews, and intelligent Web Options ranking tool for Andhra Pradesh.';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOgHtml({ title, description, image, url }) {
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

export default async function ogHandler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).end('Method not allowed');
  }

  const allowed = await applyRateLimit(req, res, { prefix: 'og', limit: 60, windowSeconds: 60 });
  if (!allowed) return;

  const rawId = typeof req.query?.id === 'string' ? req.query.id : '';
  const normalizedId = decodeURIComponent(rawId).trim().toLowerCase();
  const pageUrl = normalizedId
    ? `${BASE_URL}/university/${encodeURIComponent(normalizedId)}`
    : BASE_URL;

  let meta = {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    image: DEFAULT_IMAGE,
    url: pageUrl,
  };

  if (normalizedId) {
    try {
      const db = await getMongoDb();
      if (db) {
        const projection = { _id: 0, id: 1, name: 1, shortName: 1, city: 1, naac: 1, placements: 1, image: 1 };
        let data = await db.collection('colleges').findOne({ id: normalizedId }, { projection });
        if (!data) {
          data = await db.collection('colleges').findOne({ shortName: rawId.trim().toUpperCase() }, { projection });
        }
        if (data) {
          const topPlacements = (data.placements || [])
            .slice(0, 2)
            .map((p) => `${p.company} ${p.package}`)
            .join(', ');
          meta = {
            title: `${data.name} (${data.shortName || data.city}) - Fees, Placements & Admission 2026 | EduDiscovery`,
            description: `${data.name} in ${data.city}, AP. NAAC ${data.naac || 'A'}, verified placements (${topPlacements || 'N/A'}), and admission guidance.`,
            image: data.image || DEFAULT_IMAGE,
            url: pageUrl,
          };
        }
      }
    } catch (err) {
      console.warn('[api/og] Metadata lookup failed:', err.message);
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(buildOgHtml(meta));
}
