#!/usr/bin/env node
/**
 * Run migrations against Neon Postgres.
 * Usage: node scripts/migrate.js
 * Requires DATABASE_URL in .env (Neon connection string)
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  console.error('❌ Missing DATABASE_URL in .env');
  console.error('   Get one from https://console.neon.tech');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, '..', 'functions', 'migrations');
const sql = neon(process.env.DATABASE_URL);

async function run() {
  // Ensure migrations table
  await sql(`
    CREATE TABLE IF NOT EXISTS _migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();
  for (const file of files) {
    const exists = await sql(`SELECT 1 FROM _migrations WHERE filename = $1`, [file]);
    if (exists.length) {
      console.log(`[skip] ${file}`);
      continue;
    }
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log(`[apply] ${file}`);
    try {
      // Neon HTTP doesn't support multiple statements in one call.
      // Strip line comments first, then split on `;` at end of line.
      const stripped = content
        .split('\n')
        .filter(line => !line.trim().startsWith('--'))
        .join('\n');
      const statements = stripped
        .split(/;\s*$/m)
        .map(s => s.trim())
        .filter(s => s.length > 0);
      for (const stmt of statements) {
        await sql(stmt);
      }
      await sql(`INSERT INTO _migrations (filename) VALUES ($1)`, [file]);
      console.log(`[ok]   ${file}`);
    } catch (err) {
      console.error(`[fail] ${file}:`, err.message);
      process.exit(1);
    }
  }
  console.log('✓ All migrations applied');
}

run().catch(err => { console.error(err); process.exit(1); });
