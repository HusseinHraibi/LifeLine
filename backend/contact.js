import express from 'express';
import { rateLimit } from 'express-rate-limit';
import db from './db.js';
import { authenticate, requireUser } from './auth/sessions.js';
import { apiError, noStore, rejectRequest } from './http.js';

const router = express.Router();
const limitContactAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: req => String(req.auth.user.id),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages. Please try again later.' }
});

router.use(noStore, authenticate, requireUser);

router.get('/mine', async (req, res) => {
  const [messages] = await db.execute(`SELECT id, category, message, status, reply, created_at AS createdAt,
    responded_at AS respondedAt FROM contact_messages WHERE user_id = ? ORDER BY id DESC`, [req.auth.user.id]);
  res.json({ messages });
});

router.post('/', limitContactAttempts, express.json({ limit: '16kb' }), async (req, res) => {
  const { id, name, email } = req.auth.user;
  const category = req.body?.category;
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (!['general', 'technical', 'report'].includes(category)) rejectRequest(400, 'Choose an inquiry category.');
  if (!message || message.length > 2000) {
    return res.status(400).json({ error: 'Enter a message between 1 and 2,000 characters.' });
  }

  await db.execute(
    'INSERT INTO contact_messages (user_id, name, email, category, message) VALUES (?, ?, ?, ?, ?)',
    [id, name, email, category, message]
  );
  res.status(201).json({ message: 'Your message was submitted through Lifeline.' });
});

router.use(apiError);

export default router;
