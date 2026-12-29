import express from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import PDFDocument from 'pdfkit';
import { db } from '../db.js';
import { COOKIE_NAME, DEVICE_COOKIE_NAME, SESSION_MAX_AGE_MS, requireAdmin, signAdminToken } from '../auth.js';
import { emitBookingUpdate, registerAdminClient } from '../events.js';

const router = express.Router();

const uploadsDir = path.resolve('./server/uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40);
    cb(null, `${Date.now()}-${safeBase}${ext}`);
  },
});

const ALLOWED_EXTENSIONS = /\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/i;
const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const extOk = ALLOWED_EXTENSIONS.test(path.extname(file.originalname));
    const mimeOk = ALLOWED_MIMES.has(file.mimetype);
    if (extOk && mimeOk) {
      cb(null, true);
    } else {
      cb(new Error('Only safe JPG, PNG, WebP, GIF, MP4, WebM, and MOV files are allowed.'));
    }
  },
});

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function getOrCreateDeviceId(req, res) {
  const existing = req.cookies?.[DEVICE_COOKIE_NAME] || (typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'].slice(0, 80) : '');
  if (existing) return existing;
  const created = crypto.randomUUID();
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(DEVICE_COOKIE_NAME, created, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: SESSION_MAX_AGE_MS,
  });
  return created;
}

function checkLockout(keys) {
  const now = Date.now();
  let maxLockedUntil = 0;
  let maxFailCount = 0;
  for (const key of keys) {
    const row = db.prepare('SELECT fail_count, locked_until FROM login_attempts WHERE attempt_key = ?').get(key);
    if (row && row.locked_until > now) {
      if (row.locked_until > maxLockedUntil) {
        maxLockedUntil = row.locked_until;
        maxFailCount = row.fail_count;
      }
    }
  }
  if (maxLockedUntil > now) {
    return {
      locked: true,
      lockedUntil: maxLockedUntil,
      remainingSeconds: Math.ceil((maxLockedUntil - now) / 1000),
      failCount: maxFailCount,
    };
  }
  return { locked: false };
}

function recordFailedLogin(keys) {
  const now = Date.now();
  let maxFail = 0;
  let maxLockedUntil = 0;
  for (const key of keys) {
    const row = db.prepare('SELECT fail_count FROM login_attempts WHERE attempt_key = ?').get(key);
    const nextCount = (row?.fail_count || 0) + 1;
    // Escalating lockout: 1st fail = 1 min, 2nd fail = 2 min, 3rd fail = 3 min, etc. (capped at 24 hrs)
    const lockMinutes = Math.min(nextCount, 24 * 60);
    const lockedUntil = now + lockMinutes * 60 * 1000;
    db.prepare(
      `INSERT INTO login_attempts (attempt_key, fail_count, locked_until, last_attempt)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(attempt_key) DO UPDATE SET
         fail_count = excluded.fail_count,
         locked_until = excluded.locked_until,
         last_attempt = excluded.last_attempt`
    ).run(key, nextCount, lockedUntil, now);
    if (nextCount > maxFail) {
      maxFail = nextCount;
      maxLockedUntil = lockedUntil;
    }
  }
  return {
    failCount: maxFail,
    lockedUntil: maxLockedUntil,
    remainingSeconds: Math.ceil((maxLockedUntil - now) / 1000),
  };
}

function clearLockout(keys) {
  for (const key of keys) {
    db.prepare('DELETE FROM login_attempts WHERE attempt_key = ?').run(key);
  }
}

function logLoginEvent({ email, ip, deviceId, userAgent, status, details }) {
  db.prepare(
    'INSERT INTO admin_login_logs (email, ip, device_id, user_agent, status, details) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(String(email || '').slice(0, 120), String(ip || '').slice(0, 80), String(deviceId || '').slice(0, 80), String(userAgent || '').slice(0, 200), status, String(details || '').slice(0, 300));
}

// Check lockout status for current device/IP
router.get('/login-status', (req, res) => {
  const ip = getClientIp(req);
  const deviceId = req.cookies?.[DEVICE_COOKIE_NAME] || (typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'].slice(0, 80) : '');
  const keys = [`ip:${ip}`, ...(deviceId ? [`dev:${deviceId}`] : [])];
  const lock = checkLockout(keys);
  res.json(lock);
});

// Auth endpoints with progressive lockout (1 min -> 2 min -> 3 min -> ...) & single-device session
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const ip = getClientIp(req);
  const deviceId = getOrCreateDeviceId(req, res);
  const userAgent = req.headers['user-agent'] || '';
  const keys = [`ip:${ip}`, `dev:${deviceId}`];

  const existingLock = checkLockout(keys);
  if (existingLock.locked) {
    logLoginEvent({
      email: cleanEmail,
      ip,
      deviceId,
      userAgent,
      status: 'LOCKED',
      details: `Blocked during lockout (${existingLock.remainingSeconds}s remaining)`,
    });
    return res.status(429).json({
      error: `Too many wrong attempts. Please wait ${Math.ceil(existingLock.remainingSeconds / 60)} min before trying again.`,
      ...existingLock,
    });
  }

  const admin = db.prepare('SELECT * FROM admins WHERE LOWER(email) = ?').get(cleanEmail);
  const passwordValid = admin && bcrypt.compareSync(String(password || ''), admin.password_hash);

  if (!passwordValid) {
    const lockInfo = recordFailedLogin(keys);
    logLoginEvent({
      email: cleanEmail,
      ip,
      deviceId,
      userAgent,
      status: 'FAILED',
      details: `Attempt #${lockInfo.failCount} failed — locked for ${lockInfo.failCount} min`,
    });
    return res.status(429).json({
      error: `Invalid email or password. Locked for ${lockInfo.failCount} minute${lockInfo.failCount > 1 ? 's' : ''}.`,
      locked: true,
      ...lockInfo,
    });
  }

  clearLockout(keys);

  const sessionId = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  db.prepare('UPDATE admins SET active_session_id = ?, active_device_id = ?, last_login_date = ? WHERE id = ?').run(
    sessionId,
    deviceId,
    today,
    admin.id
  );

  const token = signAdminToken(admin, sessionId);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: SESSION_MAX_AGE_MS,
  });

  logLoginEvent({ email: admin.email, ip, deviceId, userAgent, status: 'SUCCESS', details: 'Logged in (single-device session active)' });

  return res.json({
    token,
    admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
  });
});

router.post('/logout', (req, res) => {
  try {
    const token =
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null) ||
      req.cookies?.[COOKIE_NAME];
    if (token) {
      db.prepare("UPDATE admins SET active_session_id = '', active_device_id = '' WHERE active_session_id != ''").run();
    }
  } catch {
    // ignore
  }
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

// All routes below require admin authentication
router.use(requireAdmin);

// Real-time SSE stream for Admin
router.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  registerAdminClient(res);
});

// Dashboard stats & charts
router.get('/dashboard', (_req, res) => {
  const totalBookings = db.prepare('SELECT COUNT(*) as c FROM bookings').get().c;
  const newBookings = db
    .prepare("SELECT COUNT(*) as c FROM bookings WHERE date(created_at) = date('now', 'localtime')")
    .get().c;
  const pendingBookings = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'Pending'").get().c;
  const confirmedBookings = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'Confirmed'").get().c;
  const completedBookings = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'Completed'").get().c;
  const cancelledBookings = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'Cancelled'").get().c;
  const rejectedBookings = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'Rejected'").get().c;
  const totalCustomers = db.prepare('SELECT COUNT(DISTINCT mobile) as c FROM bookings').get().c;
  const recentBookings = db.prepare('SELECT * FROM bookings ORDER BY id DESC LIMIT 8').all();
  const byService = db
    .prepare('SELECT service_name as name, COUNT(*) as count FROM bookings GROUP BY service_name ORDER BY count DESC LIMIT 8')
    .all();
  const newEnquiries = db.prepare("SELECT COUNT(*) as c FROM enquiries WHERE status = 'New'").get().c;

  res.json({
    stats: {
      totalBookings,
      newBookings,
      pendingBookings,
      confirmedBookings,
      completedBookings,
      cancelledBookings,
      rejectedBookings,
      totalCustomers,
      newEnquiries,
    },
    recentBookings,
    charts: {
      byStatus: [
        { status: 'Pending', count: pendingBookings },
        { status: 'Confirmed', count: confirmedBookings },
        { status: 'Completed', count: completedBookings },
        { status: 'Cancelled', count: cancelledBookings },
        { status: 'Rejected', count: rejectedBookings },
      ],
      byService,
    },
  });
});

// Bookings list with search & filters
router.get('/bookings', (req, res) => {
  const { q, status, service, date } = req.query;
  const where = [];
  const params = [];

  if (q) {
    const like = `%${String(q).trim()}%`;
    where.push('(customer_name LIKE ? OR mobile LIKE ? OR booking_id LIKE ?)');
    params.push(like, like, like);
  }
  if (status && status !== 'All') {
    where.push('status = ?');
    params.push(String(status));
  }
  if (service && service !== 'All') {
    where.push('service_slug = ?');
    params.push(String(service));
  }
  if (date) {
    where.push('travel_date = ?');
    params.push(String(date));
  }

  const sql = `SELECT * FROM bookings ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC`;
  const rows = db.prepare(sql).all(...params);
  res.json({ bookings: rows });
});

// Update booking status / admin notes
const VALID_STATUSES = ['Pending', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'];
router.patch('/bookings/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const existing = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Booking not found' });

  const { status, admin_notes } = req.body || {};
  const nextStatus = status !== undefined ? String(status) : existing.status;
  if (!VALID_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid booking status' });
  }
  const nextNotes = admin_notes !== undefined ? String(admin_notes) : existing.admin_notes;

  db.prepare("UPDATE bookings SET status = ?, admin_notes = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
    nextStatus,
    nextNotes,
    id
  );

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  emitBookingUpdate(updated.booking_id, updated);
  res.json({ booking: updated });
});

router.delete('/bookings/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Export CSV / Excel-compatible CSV
router.get('/bookings/export/csv', (_req, res) => {
  const rows = db.prepare('SELECT * FROM bookings ORDER BY id DESC').all();
  const headers = [
    'Booking ID',
    'Customer Name',
    'Mobile',
    'Service',
    'Option',
    'Travel Date',
    'People/Units',
    'Estimated Total (INR)',
    'Status',
    'Customer Message',
    'Admin Notes',
    'Created At',
  ];
  const escape = (v) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [
    headers.map(escape).join(','),
    ...rows.map((r) =>
      [
        r.booking_id,
        r.customer_name,
        r.mobile,
        r.service_name,
        r.sub_option,
        r.travel_date,
        r.people_count,
        r.estimated_total,
        r.status,
        r.message,
        r.admin_notes,
        r.created_at,
      ]
        .map(escape)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="riddhi-siddhi-bookings.csv"');
  res.send('\uFEFF' + lines.join('\r\n'));
});

// Admin PDF download for a booking
router.get('/bookings/:id/pdf', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${booking.booking_id}-admin.pdf"`);

  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  doc.pipe(res);
  doc.rect(0, 0, doc.page.width, 90).fill('#0F4C3A');
  doc.fillColor('#FFFFFF').fontSize(18).text('RIDDHI SIDDHI YATRA CLUB — ADMIN RECORD', 48, 32);
  doc.fillColor('#0F172A').fontSize(14).text(`Booking ${booking.booking_id}`, 48, 115);

  const fields = [
    ['Status', booking.status],
    ['Customer Name', booking.customer_name],
    ['Mobile', `+91 ${booking.mobile}`],
    ['Service', booking.service_name],
    ['Option', booking.sub_option || 'Standard'],
    ['Travel Date', booking.travel_date],
    ['Guests / Units', String(booking.people_count)],
    ['Estimated Total', booking.estimated_total > 0 ? `INR ${booking.estimated_total}` : 'Quote on Confirmation'],
    ['Customer Message', booking.message || '—'],
    ['Admin Notes', booking.admin_notes || '—'],
    ['Created At', booking.created_at],
  ];
  let y = 148;
  for (const [k, v] of fields) {
    doc.fontSize(10).fillColor('#64748B').text(k, 48, y, { width: 140 });
    doc.fontSize(10).fillColor('#0F172A').text(v, 195, y, { width: 350 });
    y += 24;
  }
  doc.end();
});

// Enquiries
router.get('/enquiries', (_req, res) => {
  res.json({ enquiries: db.prepare('SELECT * FROM enquiries ORDER BY id DESC').all() });
});

router.patch('/enquiries/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const { status, admin_notes } = req.body || {};
  db.prepare('UPDATE enquiries SET status = COALESCE(?, status), admin_notes = COALESCE(?, admin_notes) WHERE id = ?').run(
    status ?? null,
    admin_notes ?? null,
    id
  );
  res.json({ ok: true });
});

// File upload (photos & videos)
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const isVideo = /\.(mp4|webm|mov)$/i.test(req.file.filename);
  res.json({
    url: `/uploads/${req.file.filename}`,
    mediaType: isVideo ? 'video' : 'image',
    filename: req.file.filename,
  });
});

// Settings CMS (branding, about, contact, social, footer)
router.put('/settings/:key', (req, res) => {
  const allowedKeys = ['branding', 'about', 'contact', 'social', 'footer'];
  if (!allowedKeys.includes(req.params.key)) {
    return res.status(400).json({ error: 'Invalid settings key' });
  }
  const value = JSON.stringify(req.body || {});
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    req.params.key,
    value
  );
  res.json({ ok: true, value: req.body });
});

// Banners CRUD
router.get('/banners', (_req, res) => res.json({ items: db.prepare('SELECT * FROM banners ORDER BY sort_order ASC, id ASC').all() }));
router.post('/banners', (req, res) => {
  const b = req.body || {};
  const info = db
    .prepare('INSERT INTO banners (title, subtitle, badge, image_url, cta_text, cta_link, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(b.title || '', b.subtitle || '', b.badge || '', b.image_url || '', b.cta_text || 'Book Now', b.cta_link || '/book', b.sort_order || 0, b.is_active ?? 1);
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/banners/:id', (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE banners SET title=?, subtitle=?, badge=?, image_url=?, cta_text=?, cta_link=?, sort_order=?, is_active=? WHERE id=?').run(
    b.title || '', b.subtitle || '', b.badge || '', b.image_url || '', b.cta_text || 'Book Now', b.cta_link || '/book', b.sort_order || 0, b.is_active ?? 1, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/banners/:id', (req, res) => {
  db.prepare('DELETE FROM banners WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Services CRUD
router.get('/services', (_req, res) => res.json({ items: db.prepare('SELECT * FROM services ORDER BY sort_order ASC, id ASC').all() }));
router.post('/services', (req, res) => {
  const s = req.body || {};
  const slug = s.slug || String(s.name || 'service').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const info = db
    .prepare(
      `INSERT INTO services (slug, name, category, short_desc, description, price_label, base_price, price_unit, duration, location, image_url, inclusions, important_info, availability, sub_options, is_featured, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug, s.name || '', s.category || 'Yatra & Tours', s.short_desc || '', s.description || '',
      s.price_label || 'Quote on Request', Number(s.base_price) || 0, s.price_unit || 'per person',
      s.duration || '', s.location || '', s.image_url || '',
      JSON.stringify(s.inclusions || []), JSON.stringify(s.important_info || []),
      s.availability || 'Open all 7 days', JSON.stringify(s.sub_options || []),
      s.is_featured ? 1 : 0, s.is_active ?? 1, Number(s.sort_order) || 0
    );
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/services/:id', (req, res) => {
  const s = req.body || {};
  db.prepare(
    `UPDATE services SET name=?, category=?, short_desc=?, description=?, price_label=?, base_price=?, price_unit=?, duration=?, location=?, image_url=?, inclusions=?, important_info=?, availability=?, sub_options=?, is_featured=?, is_active=?, sort_order=? WHERE id=?`
  ).run(
    s.name || '', s.category || '', s.short_desc || '', s.description || '',
    s.price_label || '', Number(s.base_price) || 0, s.price_unit || 'per person',
    s.duration || '', s.location || '', s.image_url || '',
    typeof s.inclusions === 'string' ? s.inclusions : JSON.stringify(s.inclusions || []),
    typeof s.important_info === 'string' ? s.important_info : JSON.stringify(s.important_info || []),
    s.availability || 'Open all 7 days',
    typeof s.sub_options === 'string' ? s.sub_options : JSON.stringify(s.sub_options || []),
    s.is_featured ? 1 : 0, s.is_active ?? 1, Number(s.sort_order) || 0, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/services/:id', (req, res) => {
  db.prepare('DELETE FROM services WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Packages CRUD
router.get('/packages', (_req, res) => res.json({ items: db.prepare('SELECT * FROM packages ORDER BY sort_order ASC, id ASC').all() }));
router.post('/packages', (req, res) => {
  const p = req.body || {};
  const slug = p.slug || String(p.title || 'package').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const info = db
    .prepare(
      `INSERT INTO packages (slug, title, duration, route, price_label, base_price, short_desc, image_url, inclusions, itinerary, is_featured, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug, p.title || '', p.duration || '', p.route || '', p.price_label || 'Quote on Confirmation',
      Number(p.base_price) || 0, p.short_desc || '', p.image_url || '',
      JSON.stringify(p.inclusions || []), JSON.stringify(p.itinerary || []),
      p.is_featured ?? 1, p.is_active ?? 1, Number(p.sort_order) || 0
    );
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/packages/:id', (req, res) => {
  const p = req.body || {};
  db.prepare(
    `UPDATE packages SET title=?, duration=?, route=?, price_label=?, base_price=?, short_desc=?, image_url=?, inclusions=?, itinerary=?, is_featured=?, is_active=?, sort_order=? WHERE id=?`
  ).run(
    p.title || '', p.duration || '', p.route || '', p.price_label || '',
    Number(p.base_price) || 0, p.short_desc || '', p.image_url || '',
    typeof p.inclusions === 'string' ? p.inclusions : JSON.stringify(p.inclusions || []),
    typeof p.itinerary === 'string' ? p.itinerary : JSON.stringify(p.itinerary || []),
    p.is_featured ?? 1, p.is_active ?? 1, Number(p.sort_order) || 0, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/packages/:id', (req, res) => {
  db.prepare('DELETE FROM packages WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Destinations CRUD
router.get('/destinations', (_req, res) => res.json({ items: db.prepare('SELECT * FROM destinations ORDER BY sort_order ASC, id ASC').all() }));
router.post('/destinations', (req, res) => {
  const d = req.body || {};
  const info = db
    .prepare('INSERT INTO destinations (name, subtitle, description, image_url, tag, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(d.name || '', d.subtitle || '', d.description || '', d.image_url || '', d.tag || '', Number(d.sort_order) || 0, d.is_active ?? 1);
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/destinations/:id', (req, res) => {
  const d = req.body || {};
  db.prepare('UPDATE destinations SET name=?, subtitle=?, description=?, image_url=?, tag=?, sort_order=?, is_active=? WHERE id=?').run(
    d.name || '', d.subtitle || '', d.description || '', d.image_url || '', d.tag || '', Number(d.sort_order) || 0, d.is_active ?? 1, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/destinations/:id', (req, res) => {
  db.prepare('DELETE FROM destinations WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Hotels CRUD
router.get('/hotels', (_req, res) => res.json({ items: db.prepare('SELECT * FROM hotels ORDER BY sort_order ASC, id ASC').all() }));
router.post('/hotels', (req, res) => {
  const h = req.body || {};
  const info = db
    .prepare('INSERT INTO hotels (name, type, location, capacity, amenities, price, mrp, price_unit, image_url, description, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(
      h.name || '', h.type || 'Hotel Room', h.location || '', h.capacity || '',
      JSON.stringify(h.amenities || []), Number(h.price) || 0, Number(h.mrp) || null,
      h.price_unit || 'per night', h.image_url || '', h.description || '', h.is_active ?? 1, Number(h.sort_order) || 0
    );
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/hotels/:id', (req, res) => {
  const h = req.body || {};
  db.prepare('UPDATE hotels SET name=?, type=?, location=?, capacity=?, amenities=?, price=?, mrp=?, price_unit=?, image_url=?, description=?, is_active=?, sort_order=? WHERE id=?').run(
    h.name || '', h.type || 'Hotel Room', h.location || '', h.capacity || '',
    typeof h.amenities === 'string' ? h.amenities : JSON.stringify(h.amenities || []),
    Number(h.price) || 0, Number(h.mrp) || null, h.price_unit || 'per night',
    h.image_url || '', h.description || '', h.is_active ?? 1, Number(h.sort_order) || 0, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/hotels/:id', (req, res) => {
  db.prepare('DELETE FROM hotels WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Vehicles CRUD
router.get('/vehicles', (_req, res) => res.json({ items: db.prepare('SELECT * FROM vehicles ORDER BY sort_order ASC, id ASC').all() }));
router.post('/vehicles', (req, res) => {
  const v = req.body || {};
  const info = db
    .prepare('INSERT INTO vehicles (name, category, price_per_day, mrp, deposit, specs, image_url, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(v.name || '', v.category || 'Bike', Number(v.price_per_day) || 0, Number(v.mrp) || null, Number(v.deposit) || 1000, v.specs || '', v.image_url || '', v.is_active ?? 1, Number(v.sort_order) || 0);
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/vehicles/:id', (req, res) => {
  const v = req.body || {};
  db.prepare('UPDATE vehicles SET name=?, category=?, price_per_day=?, mrp=?, deposit=?, specs=?, image_url=?, is_active=?, sort_order=? WHERE id=?').run(
    v.name || '', v.category || 'Bike', Number(v.price_per_day) || 0, Number(v.mrp) || null, Number(v.deposit) || 1000, v.specs || '', v.image_url || '', v.is_active ?? 1, Number(v.sort_order) || 0, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/vehicles/:id', (req, res) => {
  db.prepare('DELETE FROM vehicles WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Gallery CRUD
router.get('/gallery', (_req, res) => res.json({ items: db.prepare('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC').all() }));
router.post('/gallery', (req, res) => {
  const g = req.body || {};
  const info = db
    .prepare('INSERT INTO gallery (title, caption, album, media_type, media_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .run(g.title || '', g.caption || '', g.album || 'Rishikesh Travel', g.media_type || 'image', g.media_url || '', Number(g.sort_order) || 0);
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/gallery/:id', (req, res) => {
  const g = req.body || {};
  db.prepare('UPDATE gallery SET title=?, caption=?, album=?, media_type=?, media_url=?, sort_order=? WHERE id=?').run(
    g.title || '', g.caption || '', g.album || 'Rishikesh Travel', g.media_type || 'image', g.media_url || '', Number(g.sort_order) || 0, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/gallery/:id', (req, res) => {
  db.prepare('DELETE FROM gallery WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Reviews CRUD
router.get('/reviews', (_req, res) => res.json({ items: db.prepare('SELECT * FROM reviews ORDER BY id DESC').all() }));
router.post('/reviews', (req, res) => {
  const r = req.body || {};
  const info = db
    .prepare('INSERT INTO reviews (customer_name, location, service_name, rating, comment, travel_date, is_verified, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(r.customer_name || '', r.location || '', r.service_name || '', Number(r.rating) || 5, r.comment || '', r.travel_date || '', r.is_verified ?? 1, r.is_active ?? 1);
  res.status(201).json({ id: info.lastInsertRowid });
});
router.put('/reviews/:id', (req, res) => {
  const r = req.body || {};
  db.prepare('UPDATE reviews SET customer_name=?, location=?, service_name=?, rating=?, comment=?, travel_date=?, is_verified=?, is_active=? WHERE id=?').run(
    r.customer_name || '', r.location || '', r.service_name || '', Number(r.rating) || 5, r.comment || '', r.travel_date || '', r.is_verified ?? 1, r.is_active ?? 1, req.params.id
  );
  res.json({ ok: true });
});
router.delete('/reviews/:id', (req, res) => {
  db.prepare('DELETE FROM reviews WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Security logs & password change
router.get('/security', (_req, res) => {
  const logs = db.prepare('SELECT * FROM admin_login_logs ORDER BY id DESC LIMIT 40').all();
  const lockouts = db.prepare('SELECT * FROM login_attempts WHERE locked_until > ? ORDER BY locked_until DESC').all(Date.now());
  res.json({ logs, lockouts });
});

router.post('/security/unlock', (_req, res) => {
  db.prepare('DELETE FROM login_attempts').run();
  res.json({ ok: true });
});

router.post('/change-password', (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
  if (!admin || !bcrypt.compareSync(String(currentPassword || ''), admin.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  const newHash = bcrypt.hashSync(String(newPassword), 10);
  const newSessionId = crypto.randomUUID();
  db.prepare('UPDATE admins SET password_hash = ?, active_session_id = ? WHERE id = ?').run(newHash, newSessionId, admin.id);
  const token = signAdminToken(admin, newSessionId);
  res.json({ ok: true, token });
});

// Database backup download
router.get('/backup', (_req, res) => {
  const dbPath = path.resolve(process.env.DB_PATH || './data/riddhisiddhi.db');
  if (!fs.existsSync(dbPath)) return res.status(404).json({ error: 'Database file not found' });
  res.download(dbPath, `riddhisiddhi-backup-${new Date().toISOString().slice(0, 10)}.db`);
});

export default router;
