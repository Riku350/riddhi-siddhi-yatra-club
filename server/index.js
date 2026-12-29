import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { initDatabase, db } from './db.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const SITE_URL = process.env.SITE_URL || 'https://riddhisiddhiyatraclub.in';

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers (anti-clickjacking, anti-MIME sniffing, XSS protection, HSTS on HTTPS)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; media-src 'self' https://res.cloudinary.com blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline'; frame-src https://maps.google.com https://www.google.com; connect-src 'self';"
  );
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

// Static uploads (photos & videos uploaded via Admin)
const uploadsDir = path.resolve('./server/uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// API routes
app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);

// SEO: robots.txt & sitemap.xml
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${SITE_URL}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (_req, res) => {
  const staticPaths = ['/', '/services', '/packages', '/gallery', '/book', '/track', '/about', '/contact', '/terms', '/privacy'];
  const services = db.prepare('SELECT slug FROM services WHERE is_active = 1').all();
  const packages = db.prepare('SELECT slug FROM packages WHERE is_active = 1').all();

  const urls = [
    ...staticPaths,
    ...services.map((s) => `/services/${s.slug}`),
    ...packages.map((p) => `/packages/${p.slug}`),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE_URL}${u}</loc></url>`).join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

// Serve built React app in production (or when client/dist exists)
const distDir = path.resolve('./client/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

export { app };

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve('./server/index.js')) {
  app.listen(PORT, () => {
    console.log(`Riddhi Siddhi Yatra Club server running on http://localhost:${PORT}`);
  });
}
