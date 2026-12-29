import jwt from 'jsonwebtoken';
import { db } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'rsyc-dev-secret-change-me';
export const COOKIE_NAME = 'rsyc_admin_token';
export const DEVICE_COOKIE_NAME = 'rsyc_device_id';
export const SESSION_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // 1 year persistent session on active device

export function signAdminToken(admin, sessionId) {
  return jwt.sign(
    { id: admin.id, email: admin.email, name: admin.name, role: admin.role, sid: sessionId },
    JWT_SECRET,
    { expiresIn: '365d' }
  );
}

export function requireAdmin(req, res, next) {
  try {
    const token =
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null) ||
      req.cookies?.[COOKIE_NAME] ||
      (typeof req.query?.token === 'string' ? req.query.token : null);

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const decoded = jwt.verify(token, JWT_SECRET);

    // Enforce single active session (invalidates stolen/old tokens or tokens after password change / logout)
    const admin = db.prepare('SELECT id, email, name, role, active_session_id FROM admins WHERE id = ?').get(decoded.id);
    if (!admin || !admin.active_session_id || admin.active_session_id !== decoded.sid) {
      return res.status(401).json({ error: 'Session expired or signed in on another device. Please login again.' });
    }

    req.admin = { id: admin.id, email: admin.email, name: admin.name, role: admin.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}
