import express from 'express';
import crypto from 'node:crypto';
import PDFDocument from 'pdfkit';
import { db } from '../db.js';
import { emitAdminEvent, registerBookingClient } from '../events.js';

const router = express.Router();

function parseJsonSafe(str, fallback = []) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  for (const row of rows) {
    result[row.key] = parseJsonSafe(row.value, {});
  }
  return result;
}

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function generateBookingId() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const num = Math.floor(10 + Math.random() * 89);
  return `RSYC-${year}-${suffix}${num}`;
}

// GET /api/site-data — All public CMS data in one fast payload
router.get('/site-data', (_req, res) => {
  const settings = getAllSettings();
  const banners = db.prepare('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all();
  const services = db
    .prepare('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((s) => ({
      ...s,
      inclusions: parseJsonSafe(s.inclusions, []),
      important_info: parseJsonSafe(s.important_info, []),
      sub_options: parseJsonSafe(s.sub_options, []),
    }));
  const packages = db
    .prepare('SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((p) => ({
      ...p,
      inclusions: parseJsonSafe(p.inclusions, []),
      itinerary: parseJsonSafe(p.itinerary, []),
    }));
  const destinations = db.prepare('SELECT * FROM destinations WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all();
  const hotels = db
    .prepare('SELECT * FROM hotels WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((h) => ({ ...h, amenities: parseJsonSafe(h.amenities, []) }));
  const vehicles = db.prepare('SELECT * FROM vehicles WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all();
  const gallery = db.prepare('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC').all();
  const reviews = db.prepare('SELECT * FROM reviews WHERE is_active = 1 ORDER BY id DESC').all();

  res.json({
    settings,
    banners,
    services,
    packages,
    destinations,
    hotels,
    vehicles,
    gallery,
    reviews,
  });
});

const rateBuckets = new Map();
function makeRateLimiter({ windowMs, max }) {
  return (req, res, next) => {
    const ip = (req.headers['x-forwarded-for']?.toString().split(',')[0].trim()) || req.ip || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const list = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    list.push(now);
    rateBuckets.set(key, list);
    next();
  };
}

const bookingLimiter = makeRateLimiter({ windowMs: 10 * 60 * 1000, max: 15 });
const contactLimiter = makeRateLimiter({ windowMs: 10 * 60 * 1000, max: 10 });
const trackLimiter = makeRateLimiter({ windowMs: 5 * 60 * 1000, max: 30 });

// POST /api/bookings — Simple customer booking (no login/ID upload required)
router.post('/bookings', bookingLimiter, (req, res) => {
  try {
    const { customerName, mobile, serviceSlug, subOption, travelDate, peopleCount, message } = req.body || {};

    const cleanName = String(customerName || '').trim();
    const cleanMobile = normalizeMobile(mobile);
    const cleanDate = String(travelDate || '').trim();
    const count = Math.max(1, Math.min(100, Number.parseInt(peopleCount, 10) || 1));

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile / WhatsApp number.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return res.status(400).json({ error: 'Please select a valid travel date.' });
    }

    const service = db.prepare('SELECT * FROM services WHERE slug = ? AND is_active = 1').get(String(serviceSlug || ''));
    if (!service) {
      return res.status(400).json({ error: 'Please select a valid travel service.' });
    }

    const subOptions = parseJsonSafe(service.sub_options, []);
    let unitPrice = service.base_price || 0;
    let chosenSub = String(subOption || '').trim();

    if (chosenSub && subOptions.length > 0) {
      const matched = subOptions.find((o) => o.name === chosenSub);
      if (matched) unitPrice = matched.price || 0;
    } else if (subOptions.length > 0 && !chosenSub) {
      chosenSub = subOptions[0].name;
      unitPrice = subOptions[0].price || unitPrice;
    }

    const estimatedTotal = unitPrice > 0 ? unitPrice * count : 0;

    let bookingId = generateBookingId();
    while (db.prepare('SELECT id FROM bookings WHERE booking_id = ?').get(bookingId)) {
      bookingId = generateBookingId();
    }

    const info = db
      .prepare(
        `INSERT INTO bookings (
          booking_id, customer_name, mobile, service_slug, service_name,
          sub_option, travel_date, people_count, estimated_total, message, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
      )
      .run(
        bookingId,
        cleanName,
        cleanMobile,
        service.slug,
        service.name,
        chosenSub,
        cleanDate,
        count,
        estimatedTotal,
        String(message || '').trim().slice(0, 1000)
      );

    const created = db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid);
    emitAdminEvent('booking_created', created);

    return res.status(201).json({
      booking: {
        booking_id: created.booking_id,
        customer_name: created.customer_name,
        mobile: created.mobile,
        service_slug: created.service_slug,
        service_name: created.service_name,
        sub_option: created.sub_option,
        travel_date: created.travel_date,
        people_count: created.people_count,
        estimated_total: created.estimated_total,
        message: created.message,
        status: created.status,
        created_at: created.created_at,
      },
    });
  } catch (err) {
    console.error('Create booking error:', err);
    return res.status(500).json({ error: 'Unable to save booking right now. Please try again.' });
  }
});

// GET /api/bookings/track?mobile=...&bookingId=...&travelDate=...
router.get('/bookings/track', trackLimiter, (req, res) => {
  const mobile = normalizeMobile(req.query.mobile);
  const bookingId = String(req.query.bookingId || '').trim().toUpperCase();
  const travelDate = String(req.query.travelDate || '').trim();

  if (!/^\d{10}$/.test(mobile)) {
    return res.status(400).json({ error: 'Please enter your 10-digit registered mobile number.' });
  }
  if (!bookingId && !travelDate) {
    return res.status(400).json({ error: 'Please enter your Booking ID or Travel Date.' });
  }

  let rows = [];
  if (bookingId) {
    const row = db
      .prepare(
        `SELECT booking_id, customer_name, mobile, service_slug, service_name, sub_option,
                travel_date, people_count, estimated_total, message, status, created_at, updated_at
         FROM bookings WHERE booking_id = ? AND mobile = ?`
      )
      .get(bookingId, mobile);
    if (row) rows = [row];
  } else {
    rows = db
      .prepare(
        `SELECT booking_id, customer_name, mobile, service_slug, service_name, sub_option,
                travel_date, people_count, estimated_total, message, status, created_at, updated_at
         FROM bookings WHERE mobile = ? AND travel_date = ? ORDER BY id DESC`
      )
      .all(mobile, travelDate);
  }

  if (rows.length === 0) {
    return res.status(404).json({ error: 'No booking found matching those details.' });
  }

  return res.json({ bookings: rows });
});

// GET /api/events/booking/:bookingId — Real-time status SSE for customer
router.get('/events/booking/:bookingId', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  registerBookingClient(req.params.bookingId, res);
});

// GET /api/bookings/:bookingId/pdf?mobile=...
router.get('/bookings/:bookingId/pdf', (req, res) => {
  const bookingId = String(req.params.bookingId || '').trim().toUpperCase();
  const mobile = normalizeMobile(req.query.mobile);

  const booking = db.prepare('SELECT * FROM bookings WHERE booking_id = ?').get(bookingId);
  if (!booking || !/^\d{10}$/.test(mobile) || booking.mobile !== mobile) {
    return res.status(404).json({ error: 'Booking not found' });
  }

  const settings = getAllSettings();
  const contact = settings.contact || {};

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${booking.booking_id}.pdf"`);

  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  doc.pipe(res);

  doc.rect(0, 0, doc.page.width, 100).fill('#0F4C3A');
  doc.fillColor('#FFFFFF').fontSize(20).text('RIDDHI SIDDHI YATRA CLUB', 48, 30);
  doc.fontSize(10).fillColor('#D1FAE5').text('Laxman Jhula, Rishikesh, Uttarakhand · Travel • Explore • Enjoy', 48, 58);

  doc.moveDown(3);
  doc.fillColor('#0F172A').fontSize(16).text('Booking Summary & Slip', 48, 125);
  doc.fontSize(10).fillColor('#475569').text(`Generated: ${new Date().toLocaleString('en-IN')}`, 48, 147);

  doc.moveTo(48, 168).lineTo(547, 168).strokeColor('#E2E8F0').stroke();

  const rows = [
    ['Booking ID', booking.booking_id],
    ['Booking Status', booking.status.toUpperCase()],
    ['Customer Name', booking.customer_name],
    ['Mobile / WhatsApp', `+91 ${booking.mobile}`],
    ['Service', booking.service_name],
    ['Package / Option', booking.sub_option || 'Standard'],
    ['Travel Date', booking.travel_date],
    ['Guests / Units', String(booking.people_count)],
    ['Estimated Total', booking.estimated_total > 0 ? `INR ${booking.estimated_total.toLocaleString('en-IN')}` : 'Quote on Confirmation'],
    ['Customer Note', booking.message || '—'],
  ];

  let y = 186;
  for (const [label, val] of rows) {
    doc.fontSize(10).fillColor('#64748B').text(label, 48, y, { width: 150 });
    doc.fontSize(11).fillColor('#0F172A').text(val, 210, y, { width: 335 });
    y += 26;
  }

  y += 14;
  doc.rect(48, y, 499, 70).fill('#F0FDF4');
  doc.fillColor('#166534').fontSize(10).text(
    booking.status === 'Confirmed'
      ? 'CONFIRMED: Your booking has been confirmed by our Rishikesh desk. Please carry an original government photo ID at check-in/pickup.'
      : `CURRENT STATUS (${booking.status.toUpperCase()}): Bookings are confirmed only after our Rishikesh office verifies availability via call or WhatsApp.`,
    62,
    y + 14,
    { width: 470 }
  );

  y += 95;
  doc.fillColor('#475569').fontSize(9).text(
    `Office: ${contact.address || 'Anand Dham Ashram, Laxman Jhula, Rishikesh'} | Phone: ${contact.phone || '+91 9458105749'} | WhatsApp: ${contact.whatsapp || '+91 9997393864'}`,
    48,
    y,
    { width: 499 }
  );

  doc.end();
});

// POST /api/contact — Customer enquiry
router.post('/contact', contactLimiter, (req, res) => {
  const { name, mobile, topic, message } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanMobile = normalizeMobile(mobile);
  const cleanMessage = String(message || '').trim();

  if (cleanName.length < 2 || !/^\d{10}$/.test(cleanMobile) || cleanMessage.length < 4) {
    return res.status(400).json({ error: 'Please provide your name, 10-digit mobile number, and message.' });
  }

  db.prepare('INSERT INTO enquiries (name, mobile, topic, message) VALUES (?, ?, ?, ?)').run(
    cleanName,
    cleanMobile,
    String(topic || 'General Enquiry').trim(),
    cleanMessage.slice(0, 1500)
  );

  return res.status(201).json({ ok: true, message: 'Thank you! Our Rishikesh desk will contact you shortly.' });
});

export default router;
