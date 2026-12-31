import db from './db.js';

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function rejectRequest(status, message) {
  throw new RequestError(status, message);
}

export function readId(value) {
  if (!['number', 'string'].includes(typeof value) || !/^[1-9]\d*$/.test(String(value)) || Number(value) > 4294967295) {
    rejectRequest(400, 'Invalid ID.');
  }
  return Number(value);
}

export function noStore(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

export function apiError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Send a valid JSON request.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
  if (error.code === 'ER_LOCK_DEADLOCK' || error.code === 'ER_LOCK_WAIT_TIMEOUT') {
    return res.status(409).json({ error: 'This record changed. Please try again.' });
  }
  console.error('Lifeline request failed:', error.code || 'UNKNOWN_ERROR');
  res.status(500).json({ error: 'Unable to complete the request. Please try again.' });
}

export async function inTransaction(work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
