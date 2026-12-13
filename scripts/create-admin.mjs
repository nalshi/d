#!/usr/bin/env node
/**
 * CLI tool to securely create or update an admin account in Cloudflare D1.
 * Usage:
 *   node scripts/create-admin.mjs --username admin --email admin@example.com --name "مدير المنصة" --password "StrongPassword123!" --local
 *   node scripts/create-admin.mjs --username admin --email admin@example.com --name "مدير المنصة" --password "StrongPassword123!" --remote
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const PBKDF2_ITERATIONS = 100_000;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--local') {
      args.target = 'local';
    } else if (token === '--remote') {
      args.target = 'remote';
    } else if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function hashPasswordPbkdf2(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256');
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

function sqlEscape(value) {
  return String(value).replace(/'/g, "''");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rl = readline.createInterface({ input, output });
  let tempSqlPath = '';

  try {
    const username = (args.username || (await rl.question('Admin username (e.g. admin): '))).trim();
    const email = (args.email || (await rl.question('Admin email: '))).trim();
    const fullName = (args.name || (await rl.question('Admin full name: '))).trim();
    const password = args.password || (await rl.question('Admin password (min 8 chars): '));
    const target = args.target === 'remote' ? 'remote' : 'local';

    if (!username || username.length < 3) {
      throw new Error('Username must be at least 3 characters.');
    }
    if (!email || !email.includes('@')) {
      throw new Error('Valid email is required.');
    }
    if (!fullName || fullName.length < 2) {
      throw new Error('Full name is required.');
    }
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }

    const passwordHash = hashPasswordPbkdf2(password);

    const sql = `
      INSERT INTO admins (username, email, full_name, password_hash, role, is_active)
      VALUES ('${sqlEscape(username)}', '${sqlEscape(email)}', '${sqlEscape(fullName)}', '${sqlEscape(passwordHash)}', 'super_admin', 1)
      ON CONFLICT(username) DO UPDATE SET
        email = excluded.email,
        full_name = excluded.full_name,
        password_hash = excluded.password_hash,
        is_active = 1,
        updated_at = datetime('now');
    `.trim();

    tempSqlPath = path.join(os.tmpdir(), `gp-create-admin-${Date.now()}.sql`);
    fs.writeFileSync(tempSqlPath, sql, 'utf-8');

    const wranglerBin = path.resolve(process.cwd(), 'node_modules/wrangler/bin/wrangler.js');
    const wranglerArgs = [
      wranglerBin,
      'd1',
      'execute',
      'global-platform-db',
      target === 'remote' ? '--remote' : '--local',
      '--yes',
      '--file',
      tempSqlPath,
    ];

    console.log(`Creating/updating admin "${username}" in ${target} D1 database...`);
    execFileSync(process.execPath, wranglerArgs, { stdio: 'inherit' });
    console.log(`Admin "${username}" saved successfully.`);
  } finally {
    rl.close();
    if (tempSqlPath && fs.existsSync(tempSqlPath)) {
      fs.unlinkSync(tempSqlPath);
    }
  }
}

main().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exit(1);
});
