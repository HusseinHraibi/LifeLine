import bcrypt from 'bcrypt';
import db from '../db.js';

export const bcryptRounds = 12;

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isBcryptPassword(password) {
  return typeof password === 'string' && password.length > 0 && Buffer.byteLength(password, 'utf8') <= 72;
}

export function validateNewAccount(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const email = normalizeEmail(input?.email);
  const password = input?.password;

  if (!name || name.length > 100) {
    return { error: 'Enter a name between 1 and 100 characters.' };
  }
  if (!isValidEmail(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (!isBcryptPassword(password) || [...password].length < 15) {
    return { error: 'Use at least 15 characters and at most 72 bytes for your password.' };
  }
  return { name, email, password };
}

export async function createAccount({ name, email, password }, role) {
  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  const [result] = await db.execute(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [name, email, passwordHash, role]
  );
  return { id: result.insertId, name, email, role };
}
