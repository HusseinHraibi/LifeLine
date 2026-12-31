import bcrypt from 'bcrypt';
import express from 'express';
import { isIP } from 'node:net';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import db from '../db.js';
import { bcryptRounds, createAccount, isBcryptPassword, isValidEmail, normalizeEmail, validateNewAccount } from './accounts.js';
import { authenticate, createSession, requireAdmin, revokeSession } from './sessions.js';

const router = express.Router();
const dummyHash = await bcrypt.hash('unused login comparison password', bcryptRounds);
const trustRailwayEdgeIp = process.env.TRUST_RAILWAY_EDGE_IP === 'true';
const limitAuthAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ...(trustRailwayEdgeIp && {
    keyGenerator: req => {
      const edgeIp = req.get('X-Real-IP');
      return ipKeyGenerator(isIP(edgeIp || '') ? edgeIp : req.ip);
    }
  }),
  message: { error: 'Too many authentication attempts. Please try again later.' }
});

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.use(express.json({ limit: '16kb' }));

router.post('/register', limitAuthAttempts, async (req, res) => {
  const account = validateNewAccount(req.body);
  if (account.error) {
    return res.status(400).json({ error: account.error });
  }

  try {
    const user = await createAccount(account, 'user');
    res.status(201).json({ user });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account already uses that email address.' });
    }
    throw error;
  }
});

router.post('/login', limitAuthAttempts, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!isValidEmail(email) || !isBcryptPassword(password)) {
    return res.status(400).json({ error: 'Enter a valid email address and password.' });
  }

  const [[account]] = await db.execute(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = ?',
    [email]
  );
  const passwordMatches = await bcrypt.compare(password, account?.password_hash || dummyHash);
  if (!account || !passwordMatches) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }

  const { id, name, role } = account;
  const session = await createSession(id);
  if (!session) return res.status(403).json({ error: 'This account is suspended or unavailable.' });
  res.json({ user: { id, name, email: account.email, role }, ...session });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.auth.user });
});

router.get('/admin', authenticate, requireAdmin, (req, res) => {
  res.json({ message: 'Administrator access granted.' });
});

router.post('/logout', authenticate, async (req, res) => {
  await revokeSession(req.auth.tokenHash);
  res.sendStatus(204);
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Send a valid JSON request.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  console.error('Authentication request failed:', error.code || error.type || 'UNKNOWN_ERROR');
  res.status(500).json({ error: 'Unable to complete the request. Please try again.' });
});

export default router;
