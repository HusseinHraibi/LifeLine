import { readFileSync } from 'node:fs';
import { openMaskedPrompt } from './masked-prompt.js';
import { createAccount, validateNewAccount } from '../auth/accounts.js';
import db from '../db.js';

async function readAccount() {
  if (!process.stdin.isTTY) {
    return JSON.parse(readFileSync(0, 'utf8'));
  }

  const prompt = openMaskedPrompt();

  try {
    const name = await prompt.question('Name: ');
    const email = await prompt.question('Email: ');
    const password = await prompt.secret('Password: ');
    const confirmation = await prompt.secret('Confirm password: ');
    if (password !== confirmation) {
      throw new Error('The passwords do not match.');
    }
    return { name, email, password };
  } finally {
    prompt.close();
  }
}

try {
  let input;
  try {
    input = await readAccount();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Provide a name, email and password as JSON on standard input.');
    }
    throw error;
  }
  const account = validateNewAccount(input);
  if (account.error) {
    console.error(account.error);
    process.exitCode = 1;
  } else {
    await createAccount(account, 'admin');
    console.log('Administrator account created.');
  }
} catch (error) {
  const message = error.code === 'ER_DUP_ENTRY'
    ? 'That email already has an account. Use a new email for administrator setup.'
    : error.code
      ? 'Administrator setup failed. Check the database connection and permissions.'
      : error.message;
  console.error(message);
  process.exitCode = 1;
} finally {
  await db.end();
}
