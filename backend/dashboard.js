import express from 'express';
import db from './db.js';
import { authenticate, requireAdmin } from './auth/sessions.js';
import { isValidEmail, normalizeEmail } from './auth/accounts.js';
import { apiError, inTransaction, noStore, readId, rejectRequest } from './http.js';

const router = express.Router();

router.use(noStore);
router.use('/admin', authenticate, requireAdmin);
router.use(express.json({ limit: '16kb' }));

router.get('/admin/stats', async (req, res) => {
  const [[stats]] = await db.query(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM blood_requests) AS requests,
    (SELECT COUNT(*) FROM blood_requests WHERE status = 'open') AS openRequests,
    (SELECT COUNT(*) FROM donation_offers WHERE status = 'pending') AS pendingOffers,
    (SELECT COUNT(*) FROM contact_messages WHERE status = 'open') AS openMessages`);
  res.json({ stats });
});

router.get('/admin/users', async (req, res) => {
  const [users] = await db.execute(`SELECT id, name, email, suspended_at IS NOT NULL AS suspended
    FROM users WHERE role = 'user' ORDER BY id`);
  res.json({ users });
});

async function lockRegularUser(connection, id) {
  const [[user]] = await connection.execute('SELECT role FROM users WHERE id = ? FOR UPDATE', [id]);
  if (!user) rejectRequest(404, 'Account not found.');
  if (user.role !== 'user') rejectRequest(403, 'Administrator accounts are protected.');
}

router.put('/admin/users/:id', async (req, res) => {
  const id = readId(req.params.id);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = normalizeEmail(req.body?.email);
  if (!name || name.length > 100 || !isValidEmail(email)) rejectRequest(400, 'Enter a valid name and email address.');
  try {
    await inTransaction(async connection => {
      await lockRegularUser(connection, id);
      await connection.execute('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, id]);
      await connection.execute('DELETE FROM auth_sessions WHERE user_id = ?', [id]);
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') rejectRequest(409, 'That email is already registered.');
    throw error;
  }
  res.json({ id });
});

router.patch('/admin/users/:id/status', async (req, res) => {
  const id = readId(req.params.id);
  const { suspended } = req.body || {};
  if (typeof suspended !== 'boolean') rejectRequest(400, 'Choose suspend or reactivate.');
  await inTransaction(async connection => {
    await lockRegularUser(connection, id);
    await connection.execute('UPDATE users SET suspended_at = IF(?, UTC_TIMESTAMP(), NULL) WHERE id = ?', [suspended, id]);
    if (suspended) await connection.execute('DELETE FROM auth_sessions WHERE user_id = ?', [id]);
  });
  res.json({ id, suspended });
});

router.delete('/admin/users/:id', async (req, res) => {
  const id = readId(req.params.id);
  await inTransaction(async connection => {
    await lockRegularUser(connection, id);
    await connection.execute('DELETE FROM blood_requests WHERE user_id = ?', [id]);
    await connection.execute('DELETE FROM users WHERE id = ?', [id]);
  });
  res.sendStatus(204);
});

router.get('/admin/messages', async (req, res) => {
  const [messages] = await db.execute(`SELECT id, name, email, category, message, status, reply,
    created_at AS createdAt, responded_at AS respondedAt FROM contact_messages ORDER BY id DESC`);
  res.json({ messages });
});

router.patch('/admin/messages/:id', async (req, res) => {
  const id = readId(req.params.id);
  const { resolve = false, reply } = req.body || {};
  const text = typeof reply === 'string' ? reply.trim() : '';
  if (typeof resolve !== 'boolean' || (reply !== undefined && typeof reply !== 'string')
    || text.length > 2000 || (!resolve && !text)) {
    rejectRequest(400, 'Enter a reply up to 2,000 characters or resolve the message.');
  }
  const [updated] = await db.execute(`UPDATE contact_messages SET
    reply = COALESCE(?, reply), responded_at = IF(? IS NULL, responded_at, UTC_TIMESTAMP()),
    status = IF(?, 'resolved', status) WHERE id = ? AND status = 'open'`,
  [text || null, text || null, resolve, id]);

  if (!updated.affectedRows) {
    const [[message]] = await db.execute('SELECT id FROM contact_messages WHERE id = ?', [id]);
    rejectRequest(message ? 409 : 404, message ? 'This inquiry is already resolved.' : 'Inquiry not found.');
  }
  res.json({ id });
});

router.use(apiError);
export default router;
