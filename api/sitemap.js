import { getMongoDb } from './mongo.js';
import { applyRateLimit } from './rateLimiter.js';

const BASE_URL = 'https://edu-discovery.vercel.app';

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/search', priority: '0.9', changefreq: 'daily' },
  { path: '/web-options', priority: '0.9', changefreq: 'daily' },
  { path: '/compare', priority: '0.8', changefreq: 'weekly' },
  { path: '/privacy', priority: '0.4', changefreq: 'monthly' },
  { path: '/terms', priority: '0.4', changefreq: 'monthly' },
];

export default async function sitemapHandler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).end('Method not allowed');
  }

  const allowed = await applyRateLimit(req, res, { prefix: 'sitemap', limit: 30, windowSeconds: 60 });
  if (!allowed) return;

  let colleges = [];
  try {
    const db = await getMongoDb();
    if (db) {
      colleges = await db
        .collection('colleges')
        .find({}, { projection: { _id: 0, id: 1, updatedAt: 1 } })
        .toArray();
    }
  } catch (err) {
    console.warn('[api/sitemap] MongoDB lookup failed:', err.message);
  }

  const today = new Date().toISOString().slice(0, 10);

  const urls = [
    ...STATIC_ROUTES.map(
      (r) => `  <url>
    <loc>${BASE_URL}${r.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    ),
    ...colleges.map(
      (c) => `  <url>
    <loc>${BASE_URL}/university/${encodeURIComponent(c.id)}</loc>
    <lastmod>${(c.updatedAt || today).slice(0, 10)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
