import { Hono } from 'hono';
import { getCookie, hashPassword, signJwt, verifyJwt, verifyPassword } from './crypto.js';
import { buildBookingPdfBytes } from './pdf.js';

const app = new Hono();
const COOKIE_NAME = 'rsyc_admin_token';
const DEVICE_COOKIE_NAME = 'rsyc_device_id';
const VALID_STATUSES = ['Pending', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'];

function parseJsonSafe(str, fallback = []) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function generateBookingId() {
  const year = new Date().getFullYear();
  const rand = crypto.getRandomValues(new Uint8Array(2));
  const hex = Array.from(rand).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const num = Math.floor(10 + Math.random() * 89);
  return `RSYC-${year}-${hex}${num}`;
}

function getClientIp(c) {
  return c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

function getJwtSecret(env) {
  return env.JWT_SECRET || 'rsyc-cloudflare-default-secret-set-in-wrangler';
}

async function getAllSettings(DB) {
  const { results } = await DB.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of results || []) out[r.key] = parseJsonSafe(r.value, {});
  return out;
}

function setCookieHeader(name, value, maxAgeSec, isHttps) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSec}`];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

// Global security headers
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; media-src 'self' https://res.cloudinary.com blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline'; frame-src https://maps.google.com https://www.google.com; connect-src 'self';"
  );
  if (c.req.url.startsWith('https://')) {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
});

// SEO
app.get('/robots.txt', (c) => {
  const siteUrl = c.env.SITE_URL || 'https://riddhisiddhiyatraclub.in';
  return c.text(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${siteUrl}/sitemap.xml\n`);
});

app.get('/sitemap.xml', async (c) => {
  const siteUrl = c.env.SITE_URL || 'https://riddhisiddhiyatraclub.in';
  const staticPaths = ['/', '/services', '/packages', '/gallery', '/book', '/track', '/about', '/contact', '/terms', '/privacy'];
  const svc = await c.env.DB.prepare('SELECT slug FROM services WHERE is_active = 1').all();
  const pkg = await c.env.DB.prepare('SELECT slug FROM packages WHERE is_active = 1').all();
  const urls = [
    ...staticPaths,
    ...(svc.results || []).map((s) => `/services/${s.slug}`),
    ...(pkg.results || []).map((p) => `/packages/${p.slug}`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${siteUrl}${u}</loc></url>`)
    .join('\n')}\n</urlset>`;
  return c.body(xml, 200, { 'Content-Type': 'application/xml' });
});

// Public site data
app.get('/api/site-data', async (c) => {
  const DB = c.env.DB;
  const [settings, banners, services, packages, destinations, hotels, vehicles, gallery, reviews] = await Promise.all([
    getAllSettings(DB),
    DB.prepare('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all(),
    DB.prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all(),
    DB.prepare('SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all(),
    DB.prepare('SELECT * FROM destinations WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all(),
    DB.prepare('SELECT * FROM hotels WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all(),
    DB.prepare('SELECT * FROM vehicles WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all(),
    DB.prepare('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC').all(),
    DB.prepare('SELECT * FROM reviews WHERE is_active = 1 ORDER BY id DESC').all(),
  ]);

  return c.json({
    settings,
    banners: banners.results || [],
    services: (services.results || []).map((s) => ({
      ...s,
      inclusions: parseJsonSafe(s.inclusions, []),
      important_info: parseJsonSafe(s.important_info, []),
      sub_options: parseJsonSafe(s.sub_options, []),
    })),
    packages: (packages.results || []).map((p) => ({
      ...p,
      inclusions: parseJsonSafe(p.inclusions, []),
      itinerary: parseJsonSafe(p.itinerary, []),
    })),
    destinations: destinations.results || [],
    hotels: (hotels.results || []).map((h) => ({ ...h, amenities: parseJsonSafe(h.amenities, []) })),
    vehicles: vehicles.results || [],
    gallery: gallery.results || [],
    reviews: reviews.results || [],
  });
});

// Create booking
app.post('/api/bookings', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const cleanName = String(body.customerName || '').trim();
  const cleanMobile = normalizeMobile(body.mobile);
  const cleanDate = String(body.travelDate || '').trim();
  const count = Math.max(1, Math.min(100, parseInt(body.peopleCount, 10) || 1));

  if (cleanName.length < 2) return c.json({ error: 'Please enter your full name.' }, 400);
  if (!/^[6-9]\d{9}$/.test(cleanMobile)) return c.json({ error: 'Please enter a valid 10-digit mobile number.' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return c.json({ error: 'Please select a valid travel date.' }, 400);

  const service = await c.env.DB.prepare('SELECT * FROM services WHERE slug = ? AND is_active = 1')
    .bind(String(body.serviceSlug || ''))
    .first();
  if (!service) return c.json({ error: 'Please select a valid travel service.' }, 400);

  const subOptions = parseJsonSafe(service.sub_options, []);
  let unitPrice = service.base_price || 0;
  let chosenSub = String(body.subOption || '').trim();
  if (chosenSub && subOptions.length > 0) {
    const matched = subOptions.find((o) => o.name === chosenSub);
    if (matched) unitPrice = matched.price || 0;
  } else if (subOptions.length > 0) {
    chosenSub = subOptions[0].name;
    unitPrice = subOptions[0].price || unitPrice;
  }
  const estimatedTotal = unitPrice > 0 ? unitPrice * count : 0;

  let bookingId = generateBookingId();
  while (await c.env.DB.prepare('SELECT id FROM bookings WHERE booking_id = ?').bind(bookingId).first()) {
    bookingId = generateBookingId();
  }

  await c.env.DB.prepare(
    `INSERT INTO bookings (booking_id, customer_name, mobile, service_slug, service_name, sub_option, travel_date, people_count, estimated_total, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
  )
    .bind(bookingId, cleanName, cleanMobile, service.slug, service.name, chosenSub, cleanDate, count, estimatedTotal, String(body.message || '').trim().slice(0, 1000))
    .run();

  const created = await c.env.DB.prepare('SELECT * FROM bookings WHERE booking_id = ?').bind(bookingId).first();
  return c.json({ booking: created }, 201);
});

// Track booking
app.get('/api/bookings/track', async (c) => {
  const mobile = normalizeMobile(c.req.query('mobile'));
  const bookingId = String(c.req.query('bookingId') || '').trim().toUpperCase();
  const travelDate = String(c.req.query('travelDate') || '').trim();

  if (!/^\d{10}$/.test(mobile)) return c.json({ error: 'Enter your 10-digit registered mobile number.' }, 400);
  if (!bookingId && !travelDate) return c.json({ error: 'Enter your Booking ID or Travel Date.' }, 400);

  let rows = [];
  if (bookingId) {
    const row = await c.env.DB.prepare(
      'SELECT booking_id, customer_name, mobile, service_slug, service_name, sub_option, travel_date, people_count, estimated_total, message, status, created_at, updated_at FROM bookings WHERE booking_id = ? AND mobile = ?'
    )
      .bind(bookingId, mobile)
      .first();
    if (row) rows = [row];
  } else {
    const res = await c.env.DB.prepare(
      'SELECT booking_id, customer_name, mobile, service_slug, service_name, sub_option, travel_date, people_count, estimated_total, message, status, created_at, updated_at FROM bookings WHERE mobile = ? AND travel_date = ? ORDER BY id DESC'
    )
      .bind(mobile, travelDate)
      .all();
    rows = res.results || [];
  }

  if (rows.length === 0) return c.json({ error: 'No booking found matching those details.' }, 404);
  return c.json({ bookings: rows });
});

// Public PDF slip (requires matching mobile!)
app.get('/api/bookings/:bookingId/pdf', async (c) => {
  const bookingId = String(c.req.param('bookingId') || '').trim().toUpperCase();
  const mobile = normalizeMobile(c.req.query('mobile'));
  const booking = await c.env.DB.prepare('SELECT * FROM bookings WHERE booking_id = ?').bind(bookingId).first();
  if (!booking || !/^\d{10}$/.test(mobile) || booking.mobile !== mobile) {
    return c.json({ error: 'Booking not found' }, 404);
  }
  const settings = await getAllSettings(c.env.DB);
  const bytes = buildBookingPdfBytes(booking, settings.contact || {});
  return c.body(bytes, 200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${booking.booking_id}.pdf"`,
  });
});

// Contact enquiry
app.post('/api/contact', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const cleanName = String(body.name || '').trim();
  const cleanMobile = normalizeMobile(body.mobile);
  const cleanMessage = String(body.message || '').trim();
  if (cleanName.length < 2 || !/^\d{10}$/.test(cleanMobile) || cleanMessage.length < 4) {
    return c.json({ error: 'Please provide name, 10-digit mobile number, and message.' }, 400);
  }
  await c.env.DB.prepare('INSERT INTO enquiries (name, mobile, topic, message) VALUES (?, ?, ?, ?)')
    .bind(cleanName, cleanMobile, String(body.topic || 'General Enquiry').trim(), cleanMessage.slice(0, 1500))
    .run();
  return c.json({ ok: true, message: 'Thank you! Our Rishikesh desk will contact you shortly.' }, 201);
});

// Lightweight SSE endpoints (no 404s in browser console)
app.get('/api/events/booking/:bookingId', () =>
  new Response('retry: 15000\n\n', {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  })
);

// Lockout helpers (D1 persistent: 1 min -> 2 min -> 3 min ...)
async function checkLockout(DB, keys) {
  const now = Date.now();
  let maxUntil = 0;
  let maxFail = 0;
  for (const key of keys) {
    const row = await DB.prepare('SELECT fail_count, locked_until FROM login_attempts WHERE attempt_key = ?').bind(key).first();
    if (row && row.locked_until > now && row.locked_until > maxUntil) {
      maxUntil = row.locked_until;
      maxFail = row.fail_count;
    }
  }
  if (maxUntil > now) {
    return { locked: true, lockedUntil: maxUntil, remainingSeconds: Math.ceil((maxUntil - now) / 1000), failCount: maxFail };
  }
  return { locked: false };
}

async function recordFail(DB, keys) {
  const now = Date.now();
  let maxFail = 0;
  let maxUntil = 0;
  for (const key of keys) {
    const row = await DB.prepare('SELECT fail_count FROM login_attempts WHERE attempt_key = ?').bind(key).first();
    const nextCount = (row?.fail_count || 0) + 1;
    const lockedUntil = now + Math.min(nextCount, 24 * 60) * 60 * 1000;
    await DB.prepare(
      `INSERT INTO login_attempts (attempt_key, fail_count, locked_until, last_attempt)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(attempt_key) DO UPDATE SET fail_count = excluded.fail_count, locked_until = excluded.locked_until, last_attempt = excluded.last_attempt`
    )
      .bind(key, nextCount, lockedUntil, now)
      .run();
    if (nextCount > maxFail) {
      maxFail = nextCount;
      maxUntil = lockedUntil;
    }
  }
  return { failCount: maxFail, lockedUntil: maxUntil, remainingSeconds: Math.ceil((maxUntil - now) / 1000) };
}

async function logAdminLogin(DB, email, ip, deviceId, ua, status, details) {
  await DB.prepare('INSERT INTO admin_login_logs (email, ip, device_id, user_agent, status, details) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(String(email || '').slice(0, 120), String(ip || '').slice(0, 80), String(deviceId || '').slice(0, 80), String(ua || '').slice(0, 200), status, String(details || '').slice(0, 300))
    .run();
}

app.get('/api/admin/login-status', async (c) => {
  const ip = getClientIp(c);
  const dev = getCookie(c.req.header('cookie'), DEVICE_COOKIE_NAME) || c.req.header('x-device-id') || '';
  const keys = [`ip:${ip}`, ...(dev ? [`dev:${dev}`] : [])];
  return c.json(await checkLockout(c.env.DB, keys));
});

app.post('/api/admin/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const cleanEmail = String(body.email || '').trim().toLowerCase();
  const ip = getClientIp(c);
  const isHttps = c.req.url.startsWith('https://');
  let dev = getCookie(c.req.header('cookie'), DEVICE_COOKIE_NAME) || c.req.header('x-device-id') || '';
  if (!dev) {
    dev = crypto.randomUUID();
    c.header('Set-Cookie', setCookieHeader(DEVICE_COOKIE_NAME, dev, 365 * 24 * 60 * 60, isHttps), { append: true });
  }
  const ua = c.req.header('user-agent') || '';
  const keys = [`ip:${ip}`, `dev:${dev}`];

  const locked = await checkLockout(c.env.DB, keys);
  if (locked.locked) {
    await logAdminLogin(c.env.DB, cleanEmail, ip, dev, ua, 'LOCKED', `Blocked (${locked.remainingSeconds}s remaining)`);
    return c.json({ error: `Too many wrong attempts. Wait ${Math.ceil(locked.remainingSeconds / 60)} min.`, ...locked }, 429);
  }

  const admin = await c.env.DB.prepare('SELECT * FROM admins WHERE LOWER(email) = ?').bind(cleanEmail).first();
  const ok = admin && (await verifyPassword(String(body.password || ''), admin.password_hash));
  if (!ok) {
    const info = await recordFail(c.env.DB, keys);
    await logAdminLogin(c.env.DB, cleanEmail, ip, dev, ua, 'FAILED', `Attempt #${info.failCount} — locked ${info.failCount} min`);
    return c.json({ error: `Invalid email or password. Locked for ${info.failCount} min.`, locked: true, ...info }, 429);
  }

  for (const k of keys) await c.env.DB.prepare('DELETE FROM login_attempts WHERE attempt_key = ?').bind(k).run();

  const sessionId = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  await c.env.DB.prepare('UPDATE admins SET active_session_id = ?, active_device_id = ?, last_login_date = ? WHERE id = ?')
    .bind(sessionId, dev, today, admin.id)
    .run();

  const token = await signJwt({ id: admin.id, email: admin.email, name: admin.name, role: admin.role, sid: sessionId }, getJwtSecret(c.env));
  c.header('Set-Cookie', setCookieHeader(COOKIE_NAME, token, 365 * 24 * 60 * 60, isHttps), { append: true });
  await logAdminLogin(c.env.DB, admin.email, ip, dev, ua, 'SUCCESS', 'Logged in (single-device session active)');
  return c.json({ token, admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role } });
});

app.post('/api/admin/logout', async (c) => {
  await c.env.DB.prepare("UPDATE admins SET active_session_id = '', active_device_id = '' WHERE active_session_id != ''").run();
  c.header('Set-Cookie', setCookieHeader(COOKIE_NAME, '', 0, c.req.url.startsWith('https://')));
  return c.json({ ok: true });
});

// Admin Auth Middleware
async function requireAdmin(c, next) {
  const authHdr = c.req.header('authorization') || '';
  const token =
    (authHdr.startsWith('Bearer ') ? authHdr.slice(7) : '') ||
    getCookie(c.req.header('cookie'), COOKIE_NAME) ||
    c.req.query('token') ||
    '';
  if (!token) return c.json({ error: 'Authentication required' }, 401);
  const decoded = await verifyJwt(token, getJwtSecret(c.env));
  if (!decoded) return c.json({ error: 'Invalid or expired session' }, 401);
  const admin = await c.env.DB.prepare('SELECT id, email, name, role, active_session_id FROM admins WHERE id = ?').bind(decoded.id).first();
  if (!admin || !admin.active_session_id || admin.active_session_id !== decoded.sid) {
    return c.json({ error: 'Session expired or signed in on another device.' }, 401);
  }
  c.set('admin', { id: admin.id, email: admin.email, name: admin.name, role: admin.role });
  await next();
}

app.use('/api/admin/*', async (c, next) => {
  if (c.req.path === '/api/admin/login' || c.req.path === '/api/admin/logout' || c.req.path === '/api/admin/login-status') {
    return next();
  }
  return requireAdmin(c, next);
});

app.get('/api/admin/me', (c) => c.json({ admin: c.get('admin') }));
app.get('/api/admin/events', () =>
  new Response('retry: 15000\n\n', {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  })
);

app.get('/api/admin/dashboard', async (c) => {
  const DB = c.env.DB;
  const count = async (sql) => (await DB.prepare(sql).first())?.c || 0;
  const [totalBookings, newBookings, pendingBookings, confirmedBookings, completedBookings, cancelledBookings, rejectedBookings, totalCustomers, newEnquiries, recentRes, svcRes] =
    await Promise.all([
      count('SELECT COUNT(*) as c FROM bookings'),
      count("SELECT COUNT(*) as c FROM bookings WHERE date(created_at) = date('now')"),
      count("SELECT COUNT(*) as c FROM bookings WHERE status = 'Pending'"),
      count("SELECT COUNT(*) as c FROM bookings WHERE status = 'Confirmed'"),
      count("SELECT COUNT(*) as c FROM bookings WHERE status = 'Completed'"),
      count("SELECT COUNT(*) as c FROM bookings WHERE status = 'Cancelled'"),
      count("SELECT COUNT(*) as c FROM bookings WHERE status = 'Rejected'"),
      count('SELECT COUNT(DISTINCT mobile) as c FROM bookings'),
      count("SELECT COUNT(*) as c FROM enquiries WHERE status = 'New'"),
      DB.prepare('SELECT * FROM bookings ORDER BY id DESC LIMIT 8').all(),
      DB.prepare('SELECT service_name as name, COUNT(*) as count FROM bookings GROUP BY service_name ORDER BY count DESC LIMIT 8').all(),
    ]);

  return c.json({
    stats: { totalBookings, newBookings, pendingBookings, confirmedBookings, completedBookings, cancelledBookings, rejectedBookings, totalCustomers, newEnquiries },
    recentBookings: recentRes.results || [],
    charts: {
      byStatus: [
        { status: 'Pending', count: pendingBookings },
        { status: 'Confirmed', count: confirmedBookings },
        { status: 'Completed', count: completedBookings },
        { status: 'Cancelled', count: cancelledBookings },
        { status: 'Rejected', count: rejectedBookings },
      ],
      byService: svcRes.results || [],
    },
  });
});

app.get('/api/admin/bookings', async (c) => {
  const q = c.req.query('q');
  const status = c.req.query('status');
  const service = c.req.query('service');
  const date = c.req.query('date');
  const where = [];
  const params = [];
  if (q) {
    const like = `%${String(q).trim()}%`;
    where.push('(customer_name LIKE ? OR mobile LIKE ? OR booking_id LIKE ?)');
    params.push(like, like, like);
  }
  if (status && status !== 'All') {
    where.push('status = ?');
    params.push(status);
  }
  if (service && service !== 'All') {
    where.push('service_slug = ?');
    params.push(service);
  }
  if (date) {
    where.push('travel_date = ?');
    params.push(date);
  }
  const sql = `SELECT * FROM bookings ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC`;
  const stmt = c.env.DB.prepare(sql);
  const res = params.length ? await stmt.bind(...params).all() : await stmt.all();
  return c.json({ bookings: res.results || [] });
});

app.patch('/api/admin/bookings/:id', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const existing = await c.env.DB.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first();
  if (!existing) return c.json({ error: 'Booking not found' }, 404);
  const body = await c.req.json().catch(() => ({}));
  const nextStatus = body.status !== undefined ? String(body.status) : existing.status;
  if (!VALID_STATUSES.includes(nextStatus)) return c.json({ error: 'Invalid status' }, 400);
  const nextNotes = body.admin_notes !== undefined ? String(body.admin_notes) : existing.admin_notes;
  await c.env.DB.prepare("UPDATE bookings SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(nextStatus, nextNotes, id)
    .run();
  const updated = await c.env.DB.prepare('SELECT * FROM bookings WHERE id = ?').bind(id).first();
  return c.json({ booking: updated });
});

app.delete('/api/admin/bookings/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});

app.get('/api/admin/bookings/export/csv', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
  const headers = ['Booking ID', 'Customer Name', 'Mobile', 'Service', 'Option', 'Travel Date', 'Qty', 'Est Total', 'Status', 'Message', 'Admin Notes', 'Created At'];
  const esc = (v) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [
    headers.map(esc).join(','),
    ...(results || []).map((r) =>
      [r.booking_id, r.customer_name, r.mobile, r.service_name, r.sub_option, r.travel_date, r.people_count, r.estimated_total, r.status, r.message, r.admin_notes, r.created_at].map(esc).join(',')
    ),
  ];
  return c.body('\uFEFF' + lines.join('\r\n'), 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="riddhi-siddhi-bookings.csv"',
  });
});

app.get('/api/admin/bookings/:id/pdf', async (c) => {
  const booking = await c.env.DB.prepare('SELECT * FROM bookings WHERE id = ?').bind(parseInt(c.req.param('id'), 10)).first();
  if (!booking) return c.json({ error: 'Not found' }, 404);
  const settings = await getAllSettings(c.env.DB);
  return c.body(buildBookingPdfBytes(booking, settings.contact || {}), 200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${booking.booking_id}-admin.pdf"`,
  });
});

app.get('/api/admin/enquiries', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM enquiries ORDER BY id DESC').all();
  return c.json({ enquiries: results || [] });
});

app.patch('/api/admin/enquiries/:id', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare('UPDATE enquiries SET status = COALESCE(?, status), admin_notes = COALESCE(?, admin_notes) WHERE id = ?')
    .bind(body.status ?? null, body.admin_notes ?? null, parseInt(c.req.param('id'), 10))
    .run();
  return c.json({ ok: true });
});

app.put('/api/admin/settings/:key', async (c) => {
  const key = c.req.param('key');
  if (!['branding', 'about', 'contact', 'social', 'footer'].includes(key)) return c.json({ error: 'Invalid key' }, 400);
  const body = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, JSON.stringify(body))
    .run();
  return c.json({ ok: true });
});

// Simple CRUD for CMS tables
app.post('/api/admin/banners', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const r = await c.env.DB.prepare('INSERT INTO banners (title, subtitle, badge, image_url, cta_text, cta_link, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(b.title || '', b.subtitle || '', b.badge || '', b.image_url || '', b.cta_text || 'Book Now', b.cta_link || '/book', b.sort_order || 0, b.is_active ?? 1).run();
  return c.json({ id: r.meta.last_row_id }, 201);
});
app.put('/api/admin/banners/:id', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare('UPDATE banners SET title=?, subtitle=?, badge=?, image_url=?, cta_text=?, cta_link=?, sort_order=?, is_active=? WHERE id=?')
    .bind(b.title || '', b.subtitle || '', b.badge || '', b.image_url || '', b.cta_text || 'Book Now', b.cta_link || '/book', b.sort_order || 0, b.is_active ?? 1, parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});
app.delete('/api/admin/banners/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM banners WHERE id=?').bind(parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});

app.post('/api/admin/services', async (c) => {
  const s = await c.req.json().catch(() => ({}));
  const slug = s.slug || String(s.name || 'service').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const r = await c.env.DB.prepare('INSERT INTO services (slug, name, category, short_desc, description, price_label, base_price, price_unit, duration, location, image_url, inclusions, important_info, sub_options, is_featured, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(slug, s.name || '', s.category || 'Adventure', s.short_desc || '', s.description || '', s.price_label || 'On Call', Number(s.base_price) || 0, s.price_unit || 'per person', s.duration || '', s.location || '', s.image_url || '', JSON.stringify(s.inclusions || []), JSON.stringify(s.important_info || []), JSON.stringify(s.sub_options || []), s.is_featured ? 1 : 0, s.is_active ?? 1, Number(s.sort_order) || 0).run();
  return c.json({ id: r.meta.last_row_id }, 201);
});
app.put('/api/admin/services/:id', async (c) => {
  const s = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare('UPDATE services SET name=?, category=?, short_desc=?, description=?, price_label=?, base_price=?, image_url=?, is_active=? WHERE id=?')
    .bind(s.name || '', s.category || '', s.short_desc || '', s.description || '', s.price_label || '', Number(s.base_price) || 0, s.image_url || '', s.is_active ?? 1, parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});
app.delete('/api/admin/services/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM services WHERE id=?').bind(parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});

app.post('/api/admin/hotels', async (c) => {
  const h = await c.req.json().catch(() => ({}));
  const r = await c.env.DB.prepare('INSERT INTO hotels (name, type, location, capacity, price, price_unit, image_url, description, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)')
    .bind(h.name || '', h.type || 'Hotel Room', h.location || '', h.capacity || '', Number(h.price) || 0, h.price_unit || 'per night', h.image_url || '', h.description || '').run();
  return c.json({ id: r.meta.last_row_id }, 201);
});
app.put('/api/admin/hotels/:id', async (c) => {
  const h = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare('UPDATE hotels SET name=?, type=?, price=?, image_url=? WHERE id=?')
    .bind(h.name || '', h.type || 'Hotel Room', Number(h.price) || 0, h.image_url || '', parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});
app.delete('/api/admin/hotels/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM hotels WHERE id=?').bind(parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});

app.put('/api/admin/vehicles/:id', async (c) => {
  const v = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare('UPDATE vehicles SET name=?, price_per_day=?, image_url=? WHERE id=?')
    .bind(v.name || 'Scooty', Number(v.price_per_day) || 600, v.image_url || '', parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});

app.post('/api/admin/gallery', async (c) => {
  const g = await c.req.json().catch(() => ({}));
  const r = await c.env.DB.prepare('INSERT INTO gallery (title, caption, album, media_type, media_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(g.title || 'Video', g.caption || '', g.album || 'Rishikesh Travel', g.media_type || 'video', g.media_url || '', Number(g.sort_order) || 0).run();
  return c.json({ id: r.meta.last_row_id }, 201);
});
app.delete('/api/admin/gallery/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM gallery WHERE id=?').bind(parseInt(c.req.param('id'), 10)).run();
  return c.json({ ok: true });
});

// Upload note for Cloudflare Workers (use Cloudinary URL directly without R2)
app.post('/api/admin/upload', (c) =>
  c.json({ error: 'On Cloudflare Free plan, please paste your Cloudinary image/video URL directly in the URL field.' }, 400)
);

app.get('/api/admin/security', async (c) => {
  const logs = await c.env.DB.prepare('SELECT * FROM admin_login_logs ORDER BY id DESC LIMIT 40').all();
  const lockouts = await c.env.DB.prepare('SELECT * FROM login_attempts WHERE locked_until > ? ORDER BY locked_until DESC').bind(Date.now()).all();
  return c.json({ logs: logs.results || [], lockouts: lockouts.results || [] });
});

app.post('/api/admin/security/unlock', async (c) => {
  await c.env.DB.prepare('DELETE FROM login_attempts').run();
  return c.json({ ok: true });
});

app.post('/api/admin/change-password', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  if (!body.newPassword || String(body.newPassword).length < 8) return c.json({ error: 'Password min 8 chars.' }, 400);
  const currentAdmin = c.get('admin');
  const row = await c.env.DB.prepare('SELECT * FROM admins WHERE id = ?').bind(currentAdmin.id).first();
  if (!row || !(await verifyPassword(String(body.currentPassword || ''), row.password_hash))) {
    return c.json({ error: 'Current password is incorrect.' }, 401);
  }
  const newHash = await hashPassword(String(body.newPassword));
  const sid = crypto.randomUUID();
  await c.env.DB.prepare('UPDATE admins SET password_hash = ?, active_session_id = ? WHERE id = ?').bind(newHash, sid, row.id).run();
  const token = await signJwt({ id: row.id, email: row.email, name: row.name, role: row.role, sid }, getJwtSecret(c.env));
  return c.json({ ok: true, token });
});

app.get('/api/admin/backup', async (c) => {
  const DB = c.env.DB;
  const tables = ['settings', 'banners', 'services', 'packages', 'destinations', 'hotels', 'vehicles', 'gallery', 'reviews', 'bookings', 'enquiries'];
  const dump = {};
  for (const t of tables) dump[t] = (await DB.prepare(`SELECT * FROM ${t}`).all()).results || [];
  return c.body(JSON.stringify(dump, null, 2), 200, {
    'Content-Type': 'application/json',
    'Content-Disposition': `attachment; filename="riddhi-siddhi-backup-${new Date().toISOString().slice(0, 10)}.json"`,
  });
});

// Serve React SPA assets for all other routes
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
