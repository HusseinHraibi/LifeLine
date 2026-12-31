import { readFileSync } from 'node:fs';
import db from '../db.js';
import { openMaskedPrompt } from './masked-prompt.js';

const account = "'lifeline_app'@'%'";
const tables = ['users', 'auth_sessions', 'blood_requests', 'donation_offers', 'contact_messages'];

async function readPassword() {
  if (!process.stdin.isTTY) return readFileSync(0, 'utf8').trim();
  const prompt = openMaskedPrompt();
  try {
    const password = await prompt.secret('Runtime database password: ');
    if (password !== await prompt.secret('Confirm runtime database password: ')) {
      throw new Error('The passwords do not match.');
    }
    return password;
  } finally {
    prompt.close();
  }
}

let created = false;
try {
  if (!process.env.DB_TLS_CA_BASE64) throw new Error('Set DB_TLS_CA_BASE64 before creating the hosted runtime user.');
  const password = await readPassword();
  if (!/^[A-Za-z0-9_-]{24,128}$/.test(password)) {
    throw new Error('Use a random password of 24–128 letters, digits, underscores, or hyphens.');
  }
  const [existing] = await db.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()'
  );
  if (!tables.every(table => existing.some(entry => entry.TABLE_NAME === table))) {
    throw new Error('Run db:setup before creating the runtime database user.');
  }

  const database = '`' + process.env.DB_NAME.replaceAll('`', '``') + '`';
  await db.query(`CREATE USER ${account} IDENTIFIED BY ? REQUIRE SSL`, [password]);
  created = true;
  for (const table of tables) {
    await db.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${database}.\`${table}\` TO ${account}`);
  }
  console.log('Created lifeline_app with data access to the Lifeline tables.');
} catch (error) {
  if (created) {
    try {
      await db.query(`DROP USER ${account}`);
    } catch {
      console.error('Automatic cleanup failed. Check the newly created lifeline_app database account.');
    }
  }
  console.error(error.code ? `Runtime user setup failed (${error.code}). Existing accounts were not replaced.` : error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
