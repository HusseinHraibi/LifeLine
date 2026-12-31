import express from 'express';
import db from './db.js';
import { authenticate, requireAdmin, requireUser } from './auth/sessions.js';
import { apiError, inTransaction, noStore, readId, rejectRequest } from './http.js';

const router = express.Router();
const active = ['pending', 'accepted'];
const bloodTypePattern = /^(A|B|AB|O)[+-]$/;
const selectOffers = `SELECT offers.id, requests.id AS requestId, requests.hospital, requests.area,
  requests.status AS requestStatus, offers.status, offers.created_at AS createdAt,
  donor.name AS donorName, owner.name AS requesterName`;
const fromOffers = `FROM donation_offers AS offers
  JOIN blood_requests AS requests ON requests.id = offers.request_id
  JOIN users AS donor ON donor.id = offers.donor_id
  JOIN users AS owner ON owner.id = requests.user_id`;

function potentiallyCompatible(donor, recipient) {
  const donorABO = donor.slice(0, -1);
  const recipientABO = recipient.slice(0, -1);
  return (donorABO === 'O' || recipientABO === 'AB' || donorABO === recipientABO)
    && (donor.endsWith('-') || recipient.endsWith('+'));
}

function readNote(value) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > 1000) {
    rejectRequest(400, 'Use at most 1,000 characters for a coordination message.');
  }
  return value.trim();
}

router.use(noStore, authenticate);
router.use(express.json({ limit: '16kb' }));

router.get('/mine', requireUser, async (req, res) => {
  const id = req.auth.user.id;
  const [rows] = await db.execute(
    `${selectOffers}, offers.donor_blood_type AS donorBloodType, offers.donor_note AS donorNote,
       offers.requester_reply AS requesterReply, requests.user_id = ? AS isIncoming
     ${fromOffers}
     WHERE requests.user_id = ? OR offers.donor_id = ? ORDER BY offers.id DESC`,
    [id, id, id]
  );
  const incoming = [];
  const submitted = [];
  for (const { isIncoming, ...row } of rows) {
    (isIncoming ? incoming : submitted).push(row);
  }
  res.json({ incoming, submitted });
});

router.get('/admin', requireAdmin, async (req, res) => {
  const [offers] = await db.execute(`${selectOffers} ${fromOffers} ORDER BY offers.id DESC`);
  res.json({ offers });
});

router.post('/', requireUser, async (req, res) => {
  const requestId = readId(req.body?.requestId);
  const donorId = req.auth.user.id;
  const bloodType = req.body?.bloodType;
  const note = readNote(req.body?.note);
  if (typeof bloodType !== 'string' || !bloodTypePattern.test(bloodType)) rejectRequest(400, 'Select a valid donor blood type.');

  try {
    const id = await inTransaction(async connection => {
      const [[request]] = await connection.execute(
        `SELECT requests.*, users.suspended_at FROM blood_requests AS requests
         JOIN users ON users.id = requests.user_id WHERE requests.id = ? FOR UPDATE`, [requestId]
      );
      if (!request) rejectRequest(404, 'Blood request not found.');
      if (request.user_id === donorId) rejectRequest(403, 'You cannot offer to your own request.');
      if (request.status !== 'open' || request.is_demo || request.suspended_at) {
        rejectRequest(409, 'This request is not accepting offers.');
      }
      if (!potentiallyCompatible(bloodType, request.blood_type)) {
        rejectRequest(400, 'Choose a potentially compatible red-cell blood type for this offer.');
      }
      const [created] = await connection.execute(
        'INSERT INTO donation_offers (request_id, donor_id, donor_blood_type, donor_note) VALUES (?, ?, ?, ?)',
        [requestId, donorId, bloodType, note]
      );
      return created.insertId;
    });
    res.status(201).json({ id });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') rejectRequest(409, 'You already have an active offer for this request.');
    throw error;
  }
});

router.patch('/:id', async (req, res) => {
  const id = readId(req.params.id);
  const action = req.body?.action;
  if (!['accept', 'decline', 'withdraw', 'message', 'moderate'].includes(action)) rejectRequest(400, 'Choose a valid offer action.');
  const viewer = req.auth.user;
  if ((action === 'moderate') !== (viewer.role === 'admin')) rejectRequest(403, 'You cannot perform this offer action.');

  await inTransaction(async connection => {
    const [[ref]] = await connection.execute('SELECT request_id FROM donation_offers WHERE id = ?', [id]);
    if (!ref) rejectRequest(404, 'Offer not found.');
    const [[request]] = await connection.execute('SELECT user_id, status FROM blood_requests WHERE id = ? FOR UPDATE', [ref.request_id]);
    const [[offer]] = await connection.execute('SELECT donor_id, status FROM donation_offers WHERE id = ? FOR UPDATE', [id]);
    if (!request || !offer) rejectRequest(404, 'Offer not found.');
    const isRequester = request.user_id === viewer.id;
    const isDonor = offer.donor_id === viewer.id;

    if (action !== 'moderate') {
      if ((!isRequester && !isDonor) || (action === 'withdraw' && !isDonor)
        || (['accept', 'decline'].includes(action) && !isRequester)) {
        rejectRequest(403, 'You cannot manage this offer.');
      }
      if (request.status !== 'open') rejectRequest(409, 'The blood request is closed.');
    }

    if (action === 'message') {
      if (offer.status !== 'accepted') rejectRequest(409, 'Only accepted offers allow coordination messages.');
      const note = readNote(req.body?.note);
      if (!note) rejectRequest(400, 'Enter a coordination message.');
      const field = isRequester ? 'requester_reply' : 'donor_note';
      await connection.execute(`UPDATE donation_offers SET ${field} = ? WHERE id = ?`, [note, id]);
      return;
    }

    if (['accept', 'decline'].includes(action) && offer.status !== 'pending') rejectRequest(409, 'This offer is no longer pending.');
    if (!active.includes(offer.status)) rejectRequest(409, 'This offer is no longer active.');
    if (action === 'accept') {
      const [[donor]] = await connection.execute('SELECT suspended_at FROM users WHERE id = ?', [offer.donor_id]);
      if (donor.suspended_at) rejectRequest(409, 'The donor account is unavailable.');
      await connection.execute("UPDATE donation_offers SET status = 'accepted', requester_reply = ? WHERE id = ?", [readNote(req.body?.note), id]);
      return;
    }
    const status = { decline: 'declined', withdraw: 'withdrawn', moderate: 'moderated' }[action];
    await connection.execute('UPDATE donation_offers SET status = ? WHERE id = ?', [status, id]);
  });
  res.json({ id });
});

router.use(apiError);
export default router;
