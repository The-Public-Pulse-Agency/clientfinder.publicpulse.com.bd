#!/usr/bin/env node
/**
 * Bulk upload CSV folders to S3 from a ZIP archive.
 *
 *   node scripts/upload-folders.js <path-to-zip> [--brand "Upwork-Fiverr-Client-List"] [--start CFBD01] [--dry]
 *
 * What it does:
 *   1. Unzips into a temp directory
 *   2. Finds every *.csv inside (recursively, ignores _MANIFEST.csv)
 *   3. If a CSV's filename matches an existing folder code (CFBDXX.csv),
 *      it uploads to that exact slot. Otherwise it sequentially assigns
 *      to the next available CFBD slot (starts at --start, default CFBD01).
 *   4. If a `_MANIFEST.csv` is present at any level inside the zip with
 *      columns {code,label,rows}, the label is used to build a friendly
 *      Content-Disposition. "(Verified)" / "Verified" tokens are stripped
 *      so customer-facing filenames stay honest.
 *   5. Uploads to s3://<bucket>/folders/CFBDXX.csv with
 *      Content-Disposition set to "<brand> - <label>.csv" so the
 *      customer's download lands as e.g.
 *      "Upwork-Fiverr-Client-List - USA Doctors Part 1 of 3.csv"
 *   6. Counts CSV rows (minus header) for email_count
 *   7. Upserts size_bytes / email_count / s3_key into the folders table
 *
 * Required env (.env):
 *   - DATABASE_URL
 *   - AWS_REGION (defaults to ap-southeast-1)
 *   - AWS credentials via the standard chain (env / aws-cli / SSO)
 *
 * Bucket name is read from .sst/outputs.json (auto-populated by `sst deploy`).
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { neon } from '@neondatabase/serverless';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---------- arg parsing ----------
const args = process.argv.slice(2);
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log(`
Usage: node scripts/upload-folders.js <zip-path> [options]

Options:
  --brand "Name"     Brand prefix for download filename
                     (default: "Upwork-Fiverr-Client-List")
  --start CFBD01     First folder code to fill (default: CFBD01)
  --overwrite        Replace existing files in occupied slots
  --dry              Print plan without uploading or touching DB
  -h, --help         This message

Example:
  node scripts/upload-folders.js ~/Desktop/leads.zip --brand "Upwork-Fiverr-Client-List"
`);
  process.exit(args.length ? 0 : 1);
}

const zipPath = path.resolve(args[0]);
const flag = (k) => args.includes(k);
const opt = (k, fallback) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const BRAND = opt('--brand', 'Upwork-Fiverr-Client-List');
const START = opt('--start', 'CFBD01').toUpperCase();
const OVERWRITE = flag('--overwrite');
const DRY = flag('--dry');

if (!fs.existsSync(zipPath)) {
  console.error(`❌ Zip not found: ${zipPath}`);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('❌ Missing DATABASE_URL in .env');
  process.exit(1);
}

// ---------- bucket name from SST outputs ----------
const outputsPath = path.join(ROOT, '.sst', 'outputs.json');
if (!fs.existsSync(outputsPath)) {
  console.error('❌ .sst/outputs.json not found — run `npm run deploy` first.');
  process.exit(1);
}
const { bucketName: BUCKET } = JSON.parse(fs.readFileSync(outputsPath, 'utf8'));
if (!BUCKET) {
  console.error('❌ bucketName missing from .sst/outputs.json');
  process.exit(1);
}

// ---------- helpers ----------
const sql = neon(process.env.DATABASE_URL);
const s3 = new S3Client({ region: process.env.AWS_REGION || 'ap-southeast-1' });

const slugify = (s) =>
  s.replace(/\.csv$/i, '')
   .replace(/[^a-zA-Z0-9]+/g, '-')
   .replace(/^-+|-+$/g, '')
   .replace(/-{2,}/g, '-');

// Filename-safe but human-friendly. Output is ASCII-only because
// Content-Disposition headers must be ASCII (RFC 6266). Smart quotes,
// em-dashes, and other typographic glyphs get folded to ASCII equivalents.
const friendly = (s) =>
  s.normalize('NFKD')                          // decompose accents
   .replace(/[‘’‚‛]/g, "'") // smart single quotes
   .replace(/[“”„‟]/g, '')  // smart double quotes — strip
   .replace(/[–—―−]/g, '-') // en/em-dashes/minus → hyphen
   .replace(/[…]/g, '...')                  // ellipsis
   .replace(/[   ]/g, ' ')        // weird spaces → regular
   .replace(/[^\x20-\x7E]/g, '')                 // drop anything still non-ASCII
   .replace(/[/\\?%*:|<>"]/g, '-')               // FS-illegal
   .replace(/-{2,}/g, '-')
   .replace(/\s{2,}/g, ' ')
   .trim();

// Strip "verified" claims to stay consistent with site copy.
const honestify = (s) =>
  s.replace(/\s*\((?:✓\s*)?(?:100%\s*)?Verified\)\s*/gi, ' ')
   .replace(/\bVerified\b/gi, '')
   .replace(/\s*—\s*/g, ' — ')           // normalize em-dashes
   .replace(/\s{2,}/g, ' ')
   .trim();

// Parse a tiny CSV (manifest only — no quoted-comma support beyond simple
// double-quote wrapping). Manifest format: code,label,rows,size_mb
function parseManifest(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return {};
  const map = {};
  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i]);
    if (!row || row.length < 2) continue;
    const code = row[0]?.trim().toUpperCase();
    const label = row[1]?.trim();
    if (code && label) map[code] = label;
  }
  return map;
}
function parseCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') inQ = false;
      else cur += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
  }
  out.push(cur);
  return out;
}

const startNum = parseInt(START.replace(/^CFBD/i, ''), 10);
if (!Number.isFinite(startNum)) {
  console.error(`❌ --start must look like CFBD01 (got "${START}")`);
  process.exit(1);
}
const codeAt = (n) => `CFBD${String(n).padStart(2, '0')}`;

async function fileExistsInS3(code) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: `folders/${code}.csv` }));
    return true;
  } catch (e) {
    if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return false;
    throw e;
  }
}

function countRows(filepath) {
  // Stream-read so we don't load multi-GB CSVs into memory.
  const buf = Buffer.alloc(64 * 1024);
  const fd = fs.openSync(filepath, 'r');
  let lines = 0;
  let bytes;
  try {
    while ((bytes = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      for (let i = 0; i < bytes; i++) if (buf[i] === 0x0a) lines++;
    }
  } finally {
    fs.closeSync(fd);
  }
  return Math.max(0, lines - 1); // minus header
}

// ---------- run ----------
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfbd-folders-'));
console.log(`📂 Extracting ${path.basename(zipPath)} → ${tmpDir}`);

try {
  execSync(`unzip -oq "${zipPath}" -d "${tmpDir}"`, { stdio: 'inherit' });
} catch (e) {
  console.error('❌ unzip failed (is `unzip` installed?)');
  process.exit(1);
}

// Walk and collect CSVs (skip the manifest itself — pick it up separately)
const csvs = [];
let manifestPath = null;
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === '__MACOSX') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && /\.csv$/i.test(entry.name)) {
      if (/^_?manifest\.csv$/i.test(entry.name)) manifestPath = full;
      else csvs.push(full);
    }
  }
})(tmpDir);
csvs.sort((a, b) => a.localeCompare(b));

if (!csvs.length) {
  console.error('❌ No .csv files found inside the zip.');
  process.exit(1);
}

console.log(`📄 Found ${csvs.length} CSV file(s)${manifestPath ? ' + manifest' : ''}`);

const labels = manifestPath ? parseManifest(fs.readFileSync(manifestPath, 'utf8')) : {};
if (manifestPath) console.log(`📑 Manifest labels: ${Object.keys(labels).length}`);

// Plan: prefer the filename's CFBDXX code if it matches one; else sequential.
const used = new Set();
const plan = [];
let cursor = startNum;

for (const csv of csvs) {
  const base = path.basename(csv);
  const directMatch = base.match(/^(CFBD\d{2})\.csv$/i);

  let code;
  if (directMatch) {
    code = directMatch[1].toUpperCase();
    if (used.has(code)) {
      console.error(`❌ Duplicate code in zip: ${code}`);
      process.exit(1);
    }
    if (!OVERWRITE && (await fileExistsInS3(code))) {
      console.log(`   ↷ ${code} occupied in S3, skipping (use --overwrite to replace)`);
      continue;
    }
  } else {
    while (true) {
      if (cursor > 40) {
        console.error(`❌ Ran out of folder slots (CFBD01–CFBD40).`);
        process.exit(1);
      }
      const next = codeAt(cursor++);
      if (used.has(next)) continue;
      if (!OVERWRITE && (await fileExistsInS3(next))) {
        console.log(`   ↷ ${next} occupied, skipping (use --overwrite to replace)`);
        continue;
      }
      code = next;
      break;
    }
  }

  used.add(code);
  const rawLabel = labels[code] || slugify(base);
  const label = friendly(honestify(rawLabel));
  plan.push({ code, csv, label });
}

console.log('\n📋 Upload plan:');
for (const { code, csv, label } of plan) {
  const downloadAs = `${BRAND} - ${label}.csv`;
  const sizeMb = (fs.statSync(csv).size / 1024 / 1024).toFixed(1);
  console.log(`   ${code}  ←  ${path.basename(csv).padEnd(14)} ${sizeMb.padStart(5)}MB → "${downloadAs}"`);
}

if (DRY) {
  console.log('\n[dry-run] No uploads performed.');
  process.exit(0);
}

console.log('');
let success = 0;
for (const { code, csv, label } of plan) {
  const filename = path.basename(csv);
  const downloadAs = `${BRAND} - ${label}.csv`;
  const stat = fs.statSync(csv);
  const rows = countRows(csv);

  process.stdout.write(`⬆  ${code}  ${filename.padEnd(14)} ${(stat.size/1024/1024).toFixed(1).padStart(5)}MB · ${rows.toLocaleString().padStart(8)} rows... `);
  try {
    // Buffer-load the file: simpler than streaming, avoids fd leaks if a
    // pre-flight (e.g. header validation) rejects the request before the
    // body is consumed. Files are <30 MB so RAM cost is fine.
    const body = fs.readFileSync(csv);
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: `folders/${code}.csv`,
      Body: body,
      ContentType: 'text/csv',
      ContentDisposition: `attachment; filename="${downloadAs}"`,
      Metadata: { brand: BRAND, label: label.slice(0, 240) },
    }));

    await sql(
      `UPDATE folders
         SET s3_key = $1, size_bytes = $2, email_count = $3, status = 'available', updated_at = NOW()
       WHERE code = $4`,
      [`folders/${code}.csv`, stat.size, rows, code]
    );

    process.stdout.write('✓\n');
    success++;
  } catch (e) {
    process.stdout.write(`✗\n   ${e.message}\n`);
  }
}

console.log(`\n✓ Uploaded ${success}/${plan.length} folder(s).`);
console.log(`   Bucket: ${BUCKET}`);
console.log(`   Download brand: "${BRAND} - <label>.csv"`);

// Cleanup
fs.rmSync(tmpDir, { recursive: true, force: true });
