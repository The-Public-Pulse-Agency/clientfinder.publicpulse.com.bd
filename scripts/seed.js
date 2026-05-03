#!/usr/bin/env node
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sql = neon(process.env.DATABASE_URL);
const content = fs.readFileSync(
  path.join(__dirname, '..', 'functions', 'seeds', 'initial_data.sql'),
  'utf8'
);

const stripped = content
  .split('\n')
  .filter(line => !line.trim().startsWith('--'))
  .join('\n');
const statements = stripped
  .split(/;\s*\n/)
  .map(s => s.trim())
  .filter(s => s.length > 0);

(async () => {
  for (const stmt of statements) {
    await sql(stmt);
  }
  console.log('✓ Seeds applied');
})().catch(err => { console.error(err); process.exit(1); });
