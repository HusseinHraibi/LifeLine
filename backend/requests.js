import express from 'express';
import db from './db.js';
import { authenticate, requireAdmin, requireUser } from './auth/sessions.js';
import { apiError, inTransaction, noStore, readId, rejectRequest } from './http.js';

const router = express.Router();
const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const maxUnsignedInt = 4294967295;
const authorizedRequest = "id = ? AND (user_id = ? OR ? = 'admin')";

function validateRequest(body) {
  const { bloodType, units } = body || {};
  const hospital = typeof body?.hospital === 'string' ? body.hospital.trim() : '';
  const area = typeof body?.area === 'string' ? body.area.trim() : '';

  if (!bloodTypes.includes(bloodType)) return { error: 'Select a valid blood type.' };
  if (!hospital || hospital.length > 150) return { error: 'Enter a hospital name up to 150 characters.' };
  if (!area || area.length > 100) return { error: 'Enter a city or area up to 100 characters.' };
  if (!Number.isInteger(units) || units < 1 || units > maxUnsignedInt) {
    return { error: `Units must be a whole number between 1 and ${maxUnsignedInt}.` };
  }

  return { values: [bloodType, hospital, area, units] };
}

async function sendMutationFailure(res, id) {
  const [[request]] = await db.execute('SELECT id FROM blood_requests WHERE id = ?', [id]);
  if (!request) return res.status(404).json({ error: 'Blood request not found.' });
  return res.status(403).json({ error: 'You can only manage requests you created.' });
}

router.use(noStore);

async function sendRequests(req, res, ownerFilter) {
  const viewer = req.auth?.user;
  const where = ownerFilter === undefined ? '' : 'WHERE requests.user_id = ?';
  const [rows] = await db.execute(
    `SELECT requests.id, requests.user_id AS ownerId, blood_type AS bloodType, hospital, area, units,
            is_demo AS isDemo, status, users.suspended_at IS NULL AS ownerActive
     FROM blood_requests AS requests JOIN users ON users.id = requests.user_id
     ${where}
     ORDER BY is_demo ASC, status = 'open' DESC, requests.created_at DESC, requests.id DESC`,
    ownerFilter === undefined ? [] : [ownerFilter]
  );
  const requests = rows.map(({ ownerId, isDemo, ownerActive, ...request }) => {
    const isOwnRequest = viewer?.id === ownerId;
    return {
      ...request, isDemo: Boolean(isDemo), isOwnRequest,
      acceptsOffers: Boolean(ownerActive && !isDemo && request.status === 'open'),
      canManage: isOwnRequest || viewer?.role === 'admin'
    };
  });
  res.json({ requests });
}

router.get('/', (req, res, next) => {
  if (req.get('Authorization')) return authenticate(req, res, next);
  next();
}, (req, res) => sendRequests(req, res));

router.use(authenticate);
router.get('/mine', requireUser, (req, res) => sendRequests(req, res, req.auth.user.id));
router.get('/admin', requireAdmin, (req, res) => sendRequests(req, res));
router.use(express.json({ limit: '16kb' }));

router.param('id', (req, res, next, value) => {
  req.requestId = readId(value);
  next();
});

router.post('/', requireUser, async (req, res) => {
  const { values, error } = validateRequest(req.body);
  if (error) return res.status(400).json({ error });

  const [result] = await db.execute(
    'INSERT INTO blood_requests (user_id, blood_type, hospital, area, units) VALUES (?, ?, ?, ?, ?)',
    [req.auth.user.id, ...values]
  );
  res.status(201).json({ id: result.insertId });
});

async function lockManagedRequest(connection, req) {
  const [[request]] = await connection.execute('SELECT * FROM blood_requests WHERE id = ? FOR UPDATE', [req.requestId]);
  if (!request) rejectRequest(404, 'Blood request not found.');
  const { id, role } = req.auth.user;
  if (role !== 'admin' && request.user_id !== id) rejectRequest(403, 'You can only manage requests you created.');
  return request;
}

router.put('/:id', async (req, res) => {
  const { values, error } = validateRequest(req.body);
  if (error) return res.status(400).json({ error });

  await inTransaction(async connection => {
    const request = await lockManagedRequest(connection, req);
    if (request.status === 'open' && request.blood_type !== values[0]) {
      const [[active]] = await connection.execute(
        'SELECT id FROM donation_offers WHERE request_id = ? AND active_offer = 1 LIMIT 1', [request.id]
      );
      if (active) rejectRequest(409, 'The blood type cannot change while there are active offers.');
    }
    await connection.execute(
      'UPDATE blood_requests SET blood_type = ?, hospital = ?, area = ?, units = ? WHERE id = ?',
      [...values, request.id]
    );
  });
  res.json({ id: req.requestId });
});

router.patch('/:id/status', async (req, res) => {
  const { status } = req.body || {};
  if (!['fulfilled', 'cancelled'].includes(status)) rejectRequest(400, 'Choose fulfilled or cancelled.');

  await inTransaction(async connection => {
    const request = await lockManagedRequest(connection, req);
    if (request.status === status) return;
    if (request.status !== 'open') rejectRequest(409, 'This request is already closed.');
    await connection.execute('UPDATE blood_requests SET status = ? WHERE id = ?', [status, request.id]);
    await connection.execute(
      `UPDATE donation_offers SET status = 'closed'
       WHERE request_id = ? AND (status = 'pending' OR (? = 'cancelled' AND status = 'accepted'))`,
      [request.id, status]
    );
  });
  res.json({ id: req.requestId, status });
});

router.delete('/:id', async (req, res) => {
  const { id, role } = req.auth.user;
  const [result] = await db.execute(
    `DELETE FROM blood_requests WHERE ${authorizedRequest}`,
    [req.requestId, id, role]
  );
  if (!result.affectedRows) return sendMutationFailure(res, req.requestId);
  res.sendStatus(204);
});

router.use(apiError);

export default router;
