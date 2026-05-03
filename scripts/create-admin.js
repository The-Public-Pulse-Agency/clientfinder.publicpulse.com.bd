#!/usr/bin/env node
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import readline from 'node:readline/promises';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

(async () => {
  console.log('\n=== ClientFinderBD: Create Admin User ===\n');
  const name = await rl.question('Admin name: ');
  const email = await rl.question('Admin email: ');
  const phone = await rl.question('Admin phone (10 digits, no +880): ');
  const password = await rl.question('Admin password (min 6 chars): ');
  rl.close();

  if (password.length < 6) {
    console.error('❌ Password too short');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  await sql(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, $2, $3, $4, 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = $4`,
    [name, email, '+880' + phone, hash]
  );
  console.log(`\n✓ Admin user ${email} created/updated`);
  console.log(`Login at your frontend URL with this email + password.\n`);
})().catch(err => { console.error(err); process.exit(1); });
