import express from 'express';
import cors from 'cors';
import seedHandler from './api/seed.js';
import newsHandler from './api/news.js';
import collegesHandler from './api/colleges.js';
import healthHandler from './api/health.js';
import sitemapHandler from './api/sitemap.js';
import alertsHandler from './api/alerts.js';
import userHandler from './api/user.js';
import reviewsHandler from './api/reviews.js';

const app = express();
const PORT = 3001;

// Increase generic payload limit for seeding large arrays
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Educational news and updates
app.get('/api/news', async (req, res) => {
  console.log(`[GET /api/news]`);
  await newsHandler(req, res);
});

// Rate-limited colleges catalog & CRUD API
app.all('/api/colleges', async (req, res) => {
  console.log(`[${req.method} /api/colleges]`);
  await collegesHandler(req, res);
});

// Production health check
app.get('/api/health', async (req, res) => {
  await healthHandler(req, res);
});

// Dynamic SEO sitemap & branded email alerts
app.get('/api/sitemap', async (req, res) => {
  await sitemapHandler(req, res);
});

app.post('/api/alerts', async (req, res) => {
  await alertsHandler(req, res);
});

app.all('/api/user', async (req, res) => {
  await userHandler(req, res);
});

app.all('/api/reviews', async (req, res) => {
  await reviewsHandler(req, res);
});

// Authorized college database seeder
app.post('/api/seed', async (req, res) => {
  console.log(`[POST /api/seed]`);
  await seedHandler(req, res);
});

// Deprecated AI endpoints return 410 Gone
const deprecatedAiHandler = (req, res) => {
  res.status(410).json({
    error: 'AI endpoints have been permanently decommissioned in favor of verified APSCHE historical cutoffs and statutory data.'
  });
};

app.get('/api/ai/health', deprecatedAiHandler);
app.post('/api/chat', deprecatedAiHandler);
app.post('/api/search', deprecatedAiHandler);
app.post('/api/quiz-reasoning', deprecatedAiHandler);
app.post('/api/recommend', deprecatedAiHandler);

app.listen(PORT, () => {
  console.log(`✅ API Development Server running on http://localhost:${PORT}`);
  console.log(`👉 Serving: /api/colleges, /api/health, /api/news, /api/seed, /api/sitemap, /api/alerts, /api/user, /api/reviews`);
});
