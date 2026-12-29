import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../index.js';

let server;
let baseUrl;
let adminCookie = '';
let createdBookingId = '';
let createdBookingRowId = null;

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /api/site-data returns seeded services, packages, destinations, hotels, vehicles', async () => {
  const res = await fetch(`${baseUrl}/api/site-data`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.services.length, 15);
  assert.equal(data.packages.length, 5);
  assert.ok(data.destinations.length >= 6);
  assert.ok(data.hotels.length >= 5);
  assert.equal(data.vehicles.length, 1);
  assert.equal(data.vehicles[0].name, 'Scooty');
  assert.equal(data.vehicles[0].price_per_day, 600);
  assert.equal(data.gallery.length, 10);
  assert.ok(data.settings.social.instagram.includes('riddhisiddhiyatra'));
  assert.equal(data.settings.contact.phone, '+91 9458105749');
  assert.equal(data.settings.contact.whatsapp, '+91 9997393864');
});

test('GET /robots.txt and /sitemap.xml return valid SEO responses', async () => {
  const robots = await fetch(`${baseUrl}/robots.txt`);
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /Sitemap:/);

  const sitemap = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemap.status, 200);
  assert.match(await sitemap.text(), /\/services\/river-rafting/);
});

test('Admin routes are protected when unauthenticated', async () => {
  const res = await fetch(`${baseUrl}/api/admin/dashboard`);
  assert.equal(res.status, 401);
});

test('POST /api/bookings validates inputs and creates Pending booking', async () => {
  const bad = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerName: 'A', mobile: '123', serviceSlug: 'river-rafting', travelDate: '2026-12-30' }),
  });
  assert.equal(bad.status, 400);

  const res = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Rahul Sharma',
      mobile: '9876543210',
      serviceSlug: 'river-rafting',
      subOption: 'Shivpuri Stretch (16 km · 2.5–3 hrs)',
      travelDate: '2026-12-30',
      peopleCount: 3,
      message: 'Morning slot preferred',
    }),
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.match(data.booking.booking_id, /^RSYC-\d{4}-/);
  assert.equal(data.booking.status, 'Pending');
  assert.equal(data.booking.estimated_total, 2550);
  createdBookingId = data.booking.booking_id;
});

test('Customer can track booking and download PDF slip', async () => {
  const track = await fetch(
    `${baseUrl}/api/bookings/track?mobile=9876543210&bookingId=${encodeURIComponent(createdBookingId)}`
  );
  assert.equal(track.status, 200);
  const data = await track.json();
  assert.equal(data.bookings[0].booking_id, createdBookingId);
  assert.equal(data.bookings[0].status, 'Pending');

  const pdfNoMobile = await fetch(`${baseUrl}/api/bookings/${createdBookingId}/pdf`);
  assert.equal(pdfNoMobile.status, 404);

  const pdfWrongMobile = await fetch(`${baseUrl}/api/bookings/${createdBookingId}/pdf?mobile=9999999999`);
  assert.equal(pdfWrongMobile.status, 404);

  const pdf = await fetch(`${baseUrl}/api/bookings/${createdBookingId}/pdf?mobile=9876543210`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
});

test('Security headers are present and X-Powered-By is hidden', async () => {
  const res = await fetch(`${baseUrl}/api/site-data`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('Progressive login lockout enforces escalating 1 min -> 2 min blocks', async () => {
  const { db } = await import('../db.js');
  const fakeIp = '203.0.113.77';
  const fakeDev = 'test-device-lockout-1';

  db.prepare('DELETE FROM login_attempts WHERE attempt_key IN (?, ?)').run(`ip:${fakeIp}`, `dev:${fakeDev}`);

  // 1st wrong attempt -> locked for 1 min (60s)
  const fail1 = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': fakeIp, 'X-Device-Id': fakeDev },
    body: JSON.stringify({ email: 'godrikuop@gmail.com', password: 'wrong-password-1' }),
  });
  assert.equal(fail1.status, 429);
  const f1 = await fail1.json();
  assert.equal(f1.failCount, 1);
  assert.ok(f1.remainingSeconds > 45 && f1.remainingSeconds <= 60);

  // Trying again during lockout is immediately blocked
  const blocked = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': fakeIp, 'X-Device-Id': fakeDev },
    body: JSON.stringify({ email: 'godrikuop@gmail.com', password: 'RIDDHI@9955' }),
  });
  assert.equal(blocked.status, 429);

  // Simulate lockout expiry, then 2nd wrong attempt -> locked for 2 min (120s)
  db.prepare('UPDATE login_attempts SET locked_until = 0 WHERE attempt_key IN (?, ?)').run(`ip:${fakeIp}`, `dev:${fakeDev}`);
  const fail2 = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': fakeIp, 'X-Device-Id': fakeDev },
    body: JSON.stringify({ email: 'godrikuop@gmail.com', password: 'wrong-password-2' }),
  });
  assert.equal(fail2.status, 429);
  const f2 = await fail2.json();
  assert.equal(f2.failCount, 2);
  assert.ok(f2.remainingSeconds > 100 && f2.remainingSeconds <= 120);

  // Cleanup test lockout & logs
  db.prepare('DELETE FROM login_attempts WHERE attempt_key IN (?, ?)').run(`ip:${fakeIp}`, `dev:${fakeDev}`);
  db.prepare('DELETE FROM admin_login_logs WHERE ip = ?').run(fakeIp);
});

test('Admin can login, view dashboard, confirm booking, and export CSV', async () => {
  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL || 'godrikuop@gmail.com',
      password: process.env.ADMIN_PASSWORD || 'RIDDHI@9955',
    }),
  });
  assert.equal(login.status, 200);
  const loginBody = await login.json();
  assert.ok(loginBody.token);
  const cookies = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get('set-cookie')];
  const tokenCookie = cookies.find((c) => c && c.startsWith('rsyc_admin_token='));
  assert.ok(tokenCookie);
  assert.match(tokenCookie, /Max-Age=31536000/i);
  adminCookie = tokenCookie.split(';')[0];

  const dash = await fetch(`${baseUrl}/api/admin/dashboard`, { headers: { Cookie: adminCookie } });
  assert.equal(dash.status, 200);
  const dashData = await dash.json();
  assert.ok(dashData.stats.totalBookings >= 1);

  const list = await fetch(`${baseUrl}/api/admin/bookings?q=${encodeURIComponent(createdBookingId)}`, {
    headers: { Cookie: adminCookie },
  });
  const listData = await list.json();
  assert.equal(listData.bookings.length, 1);
  createdBookingRowId = listData.bookings[0].id;

  const confirm = await fetch(`${baseUrl}/api/admin/bookings/${createdBookingRowId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'Confirmed', admin_notes: 'Confirmed by test' }),
  });
  assert.equal(confirm.status, 200);
  const confirmedData = await confirm.json();
  assert.equal(confirmedData.booking.status, 'Confirmed');

  const csv = await fetch(`${baseUrl}/api/admin/bookings/export/csv`, { headers: { Cookie: adminCookie } });
  assert.equal(csv.status, 200);
  assert.match(await csv.text(), new RegExp(createdBookingId));
});

test('POST /api/contact saves customer enquiry', async () => {
  const res = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Priya Verma',
      mobile: '9876501234',
      topic: 'Char Dham Yatra',
      message: 'Please share May 2027 group dates.',
    }),
  });
  assert.equal(res.status, 201);
});

test('Cleanup test booking', async () => {
  if (createdBookingRowId && adminCookie) {
    const del = await fetch(`${baseUrl}/api/admin/bookings/${createdBookingRowId}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(del.status, 200);
  }
});
