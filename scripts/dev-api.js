#!/usr/bin/env node
// Local dev API server. Runs the same Hono app that ships to Lambda,
// but as a plain Node process. Reads .env, then shims SST's Resource
// linking (SST_RESOURCE_* env vars) so `Resource.X.value` works.
import 'dotenv/config';
import { serve } from '@hono/node-server';

const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const k of required) {
  if (!process.env[k]) {
    console.error(`Missing ${k} in .env`);
    process.exit(1);
  }
}

const link = (name, value) => {
  process.env[`SST_RESOURCE_${name}`] = JSON.stringify({ value });
};
link('App', 'clientfinderbd');
link('DatabaseUrl', process.env.DATABASE_URL);
link('JwtSecret', process.env.JWT_SECRET);
link('EpsMerchantId', process.env.EPS_MERCHANT_ID || 'stub');
link('EpsStoreId', process.env.EPS_STORE_ID || 'stub');
link('EpsUsername', process.env.EPS_USERNAME || 'stub');
link('EpsPassword', process.env.EPS_PASSWORD || 'stub');
link('EpsHashKey', process.env.EPS_HASH_KEY || 'stub');
process.env.SST_RESOURCE_CfbdFolders = JSON.stringify({
  name: process.env.S3_BUCKET_NAME || 'cfbd-local-dev-stub',
});

const { default: app } = await import('../functions/api/src/index.js');

const port = Number(process.env.API_PORT || 3001);
serve({ fetch: app.fetch, port });
console.log(`API listening on http://localhost:${port}`);
