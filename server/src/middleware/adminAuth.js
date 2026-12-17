import crypto from 'node:crypto';
import { config } from '../config.js';

/** Very small admin guard: a shared key in the `x-admin-key` header. */
export function requireAdmin(req, res, next) {
  const provided = Buffer.from(String(req.get('x-admin-key') || ''));
  const expected = Buffer.from(config.adminKey);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return res.status(401).json({ error: 'Invalid admin key' });
  }
  next();
}
