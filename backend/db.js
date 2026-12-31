import { fileURLToPath } from 'node:url';
import { X509Certificate } from 'node:crypto';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true });

if (!process.env.DB_USER || !process.env.DB_NAME) {
  throw new Error('Set DB_USER and DB_NAME in backend/.env before starting the API.');
}

let ssl;
if (process.env.DB_TLS_CA_BASE64) {
  const ca = Buffer.from(process.env.DB_TLS_CA_BASE64.trim(), 'base64').toString('utf8');
  try {
    new X509Certificate(ca);
  } catch {
    throw new Error('DB_TLS_CA_BASE64 must contain the MySQL service CA certificate.');
  }
  ssl = { ca, rejectUnauthorized: true };
}

const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl,
  connectTimeout: 3000
});

export default db;
