import { readFile } from 'node:fs/promises';
import db from '../db.js';

async function readStatements(file) {
  const text = await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8');
  return text.split(/\r?\n/).filter(line => !line.trimStart().startsWith('--')).join('\n')
    .split(';').map(statement => statement.trim()).filter(Boolean);
}

try {
  if (process.argv[2] === '--seed-demos') {
    const [[admin]] = await db.execute("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    if (!admin) throw new Error('Create an administrator before seeding demo requests.');
    for (const statement of await readStatements('demo-requests.sql')) {
      await db.query(statement);
    }
    console.log('Fictional demo requests are ready.');
  } else {
    if (process.argv.length > 2) throw new Error('Run db:setup or db:seed-demos.');
    for (const statement of await readStatements('schema.sql')) {
      await db.query(statement);
    }

    const migrations = ['001_blood_request_demo_flag.sql', '002_workflows.sql'];
    for (const file of migrations) {
      for (const statement of await readStatements(`migrations/${file}`)) {
        const addition = /^ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)\s/i.exec(statement);
        if (!addition) throw new Error(`Unexpected migration statement in ${file}.`);
        const [, table, column] = addition;
        const [[existing]] = await db.execute(
          `SELECT 1 FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`, [table, column]
        );
        if (!existing) {
          await db.query(statement);
          console.log(`Added ${table}.${column}.`);
        }
      }
    }
    console.log('Lifeline database schema is current.');
  }
} catch (error) {
  console.error(error.code ? `Database setup failed (${error.code}). Check the database and permissions.` : error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
