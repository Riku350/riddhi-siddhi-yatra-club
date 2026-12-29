import fs from 'node:fs';
import { db, initDatabase } from '../server/db.js';
import { hashPassword } from '../worker/crypto.js';

initDatabase();

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}

function dumpTable(table, cols) {
  const rows = db.prepare(`SELECT ${cols.join(', ')} FROM ${table}`).all();
  return rows.map((r) => `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => sqlVal(r[c])).join(', ')});`);
}

const lines = [
  '-- Auto-generated Cloudflare D1 Seed for Riddhi Siddhi Yatra Club',
  ...dumpTable('settings', ['key', 'value']),
  ...dumpTable('banners', ['id', 'title', 'subtitle', 'badge', 'image_url', 'cta_text', 'cta_link', 'sort_order', 'is_active']),
  ...dumpTable('services', ['id', 'slug', 'name', 'category', 'short_desc', 'description', 'price_label', 'base_price', 'price_unit', 'duration', 'location', 'image_url', 'inclusions', 'important_info', 'availability', 'sub_options', 'is_featured', 'is_active', 'sort_order']),
  ...dumpTable('packages', ['id', 'slug', 'title', 'duration', 'route', 'price_label', 'base_price', 'short_desc', 'image_url', 'inclusions', 'itinerary', 'is_featured', 'is_active', 'sort_order']),
  ...dumpTable('destinations', ['id', 'name', 'subtitle', 'description', 'image_url', 'tag', 'sort_order', 'is_active']),
  ...dumpTable('hotels', ['id', 'name', 'type', 'location', 'capacity', 'amenities', 'price', 'mrp', 'price_unit', 'image_url', 'description', 'is_active', 'sort_order']),
  ...dumpTable('vehicles', ['id', 'name', 'category', 'price_per_day', 'mrp', 'deposit', 'specs', 'image_url', 'is_active', 'sort_order']),
  ...dumpTable('gallery', ['id', 'title', 'caption', 'album', 'media_type', 'media_url', 'sort_order']),
];

const adminHash = await hashPassword(process.env.ADMIN_PASSWORD || 'RIDDHI@9955');
const adminEmail = process.env.ADMIN_EMAIL || 'godrikuop@gmail.com';
lines.push(
  `INSERT OR REPLACE INTO admins (id, email, password_hash, name, role, active_session_id, active_device_id, last_login_date) VALUES (1, ${sqlVal(adminEmail)}, ${sqlVal(adminHash)}, 'Prem Sagar Kushwaha', 'admin', '', '', '');`
);

fs.writeFileSync('./seed.sql', lines.join('\n') + '\n', 'utf8');
console.log(`Generated seed.sql with ${lines.length} lines (admin: ${adminEmail}).`);
