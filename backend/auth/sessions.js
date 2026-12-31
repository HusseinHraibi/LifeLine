import { createHash, randomBytes } from 'node:crypto';
import db from '../db.js';

const sessionSeconds = Number(process.env.AUTH_SESSION_TTL_SECONDS || 3600);
if (!Number.isInteger(sessionSeconds) || sessionSeconds < 1 || sessionSeconds > 86400) {
  throw new Error('AUTH_SESSION_TTL_SECONDS must be a whole number from 1 to 86400.');
}

function hashToken(token) {
  return createHash('sha256').update(token).digest();
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  await db.execute('DELETE FROM auth_sessions WHERE expires_at <= UTC_TIMESTAMP()');
  const [result] = await db.execute(
    `INSERT INTO auth_sessions (token_hash, user_id, expires_at)
     SELECT ?, id, UTC_TIMESTAMP() + INTERVAL ? SECOND FROM users
     WHERE id = ? AND suspended_at IS NULL`,
    [hashToken(token), sessionSeconds, userId]
  );
  if (!result.affectedRows) return null;
  return { token, expiresIn: sessionSeconds };
}

export async function authenticate(req, res, next) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.get('Authorization') || '');
  if (!match) {
    return res.status(401).json({ error: 'Log in to continue.' });
  }

  const tokenHash = hashToken(match[1]);
  const [[user]] = await db.execute(
    `SELECT users.id, users.name, users.email, users.role
     FROM auth_sessions JOIN users ON users.id = auth_sessions.user_id
     WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > UTC_TIMESTAMP()
       AND users.suspended_at IS NULL`,
    [tokenHash]
  );
  if (!user) {
    return res.status(401).json({ error: 'Your session is invalid or expired. Log in again.' });
  }

  req.auth = { user, tokenHash };
  next();
}

export function requireAdmin(req, res, next) {
  if (req.auth.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access is required.' });
  }
  next();
}

export function requireUser(req, res, next) {
  if (req.auth.user.role !== 'user') {
    return res.status(403).json({ error: 'This action is available to regular users.' });
  }
  next();
}

export async function revokeSession(tokenHash) {
  await db.execute('DELETE FROM auth_sessions WHERE token_hash = ?', [tokenHash]);
}
