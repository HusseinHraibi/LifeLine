import express from 'express';
import cors from 'cors';
import db from './db.js';
import authRoutes from './auth/routes.js';
import requestRoutes from './requests.js';
import dashboardRoutes from './dashboard.js';
import contactRoutes from './contact.js';
import offerRoutes from './offers.js';

const app = express();
const host = process.env.API_HOST || '127.0.0.1';
const port = Number(process.env.PORT || 5000);
const frontendOrigins = (process.env.FRONTEND_ORIGINS ?? (process.env.FRONTEND_ORIGIN || 'http://localhost:3000'))
  .split(',')
  .map((origin) => origin.trim());

for (const origin of frontendOrigins) {
  const url = URL.parse(origin);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
    throw new Error('Frontend origins must be exact HTTP or HTTPS origins without a trailing slash.');
  }
}

app.disable('x-powered-by');
app.use(cors({ origin: frontendOrigins }));
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/offers', offerRoutes);

app.get('/api/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Database health check failed:', error.code || 'UNKNOWN_ERROR');
    res.status(503).json({ status: 'unavailable', database: 'disconnected' });
  }
});

app.listen(port, host, () => {
  console.log(`Lifeline CSCI426 API listening at http://${host}:${port}`);
});
