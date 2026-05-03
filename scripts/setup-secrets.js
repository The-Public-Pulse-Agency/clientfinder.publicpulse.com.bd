#!/usr/bin/env node
/**
 * Helper to set all SST secrets at once from .env file.
 * Usage: node scripts/setup-secrets.js [--stage=prod]
 */
import 'dotenv/config';
import { execSync } from 'node:child_process';

const stage = (process.argv.find(a => a.startsWith('--stage=')) || '--stage=dev').split('=')[1];

const secrets = {
  DatabaseUrl:    process.env.DATABASE_URL,
  JwtSecret:      process.env.JWT_SECRET,
  EpsMerchantId:  process.env.EPS_MERCHANT_ID,
  EpsStoreId:     process.env.EPS_STORE_ID,
  EpsUsername:    process.env.EPS_USERNAME,
  EpsPassword:    process.env.EPS_PASSWORD,
  EpsHashKey:     process.env.EPS_HASH_KEY,
};

console.log(`\n=== Setting SST secrets for stage: ${stage} ===\n`);

for (const [name, value] of Object.entries(secrets)) {
  if (!value) {
    console.warn(`⚠️  ${name} is empty in .env — skipping`);
    continue;
  }
  process.stdout.write(`Setting ${name}... `);
  try {
    execSync(`npx sst secret set ${name} "${value}" --stage ${stage}`, { stdio: 'pipe' });
    console.log('✓');
  } catch (err) {
    console.log('✗ failed');
    console.error(err.message);
  }
}

console.log(`\n✓ Done. Now run: npx sst deploy --stage ${stage}\n`);
