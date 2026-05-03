# ClientFinderBD — Deployment Guide

This is the **first-time deployment** runbook. After this, you'll just run `npx sst deploy --stage prod` from your local PC whenever you change code.

**Total time: ~45 minutes** (most of it waiting for AWS to provision things).

---

## Prerequisites — install once on your local PC

```bash
# Node 20+
node --version  # should be 20.x or higher

# AWS CLI
aws --version

# Configure AWS credentials (one-time)
aws configure
# Enter: AWS Access Key, Secret Key, region: ap-southeast-1, output: json
```

You need an AWS account with admin access. If you don't have one yet:
1. Create at https://aws.amazon.com
2. Add a payment method (won't be charged until you exceed free tier)
3. Create an IAM user with `AdministratorAccess` policy
4. Generate access keys for that user, run `aws configure` with them

---

## Step 1 — Get a Neon database (5 min)

1. Go to https://console.neon.tech and sign up (free, no credit card)
2. Click **Create Project**
   - Project name: `clientfinderbd`
   - Postgres version: 16
   - Region: **AWS · Asia Pacific (Singapore)** — same region as your Lambda
3. Copy the connection string shown — looks like:
   ```
   postgresql://neondb_owner:abc123@ep-cool-fire-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
4. Save this as `DATABASE_URL` for the next step.

> **Free tier limits:** 0.5 GB storage, sleeps after 5 min idle (5–10s wake-up). Upgrade to Launch plan ($19/month) when you have steady traffic.

---

## Step 2 — Set up your `.env` file (2 min)

```bash
cd clientfinderbd
cp .env.example .env
```

Edit `.env`:

```bash
# Paste the Neon URL from Step 1
DATABASE_URL=postgresql://neondb_owner:abc123@ep-cool-fire-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require

# Generate a random JWT secret
JWT_SECRET=<run: openssl rand -base64 32>

# EPS sandbox credentials (get from EPS onboarding email)
EPS_MERCHANT_ID=your-merchant-id
EPS_STORE_ID=your-store-id
EPS_USERNAME=your-eps-username
EPS_PASSWORD=your-eps-password
EPS_HASH_KEY=your-hash-key
```

> **Don't have EPS yet?** You can deploy without payment working first. Use placeholder values for the EPS fields — everything else (signup, login, admin) will work. Add real EPS values later and redeploy.

To generate a JWT secret:
```bash
openssl rand -base64 32
# Copy the output into .env JWT_SECRET=...
```

---

## Step 3 — Install dependencies (3 min)

```bash
npm install
```

This installs SST, the React frontend, and the Lambda function deps in one go (npm workspaces).

---

## Step 4 — Run database migrations (1 min)

```bash
npm run migrate
npm run seed
npm run create-admin
```

`migrate` creates the 7 tables in your Neon database.
`seed` inserts the 3 packages, 40 folders (CFBD01–CFBD40), and 3 promo codes.
`create-admin` will prompt you for admin name, email, phone, password — this is how you'll log into the admin panel later.

Verify in Neon Console → SQL Editor:
```sql
SELECT COUNT(*) FROM users;     -- 1 (your admin)
SELECT COUNT(*) FROM packages;  -- 3
SELECT COUNT(*) FROM folders;   -- 40
```

---

## Step 5 — Push secrets to SST (1 min)

SST stores secrets in AWS SSM Parameter Store, encrypted. They never appear in your code.

```bash
npm run secrets:set -- --stage=prod
```

This reads your `.env` and pushes each secret to AWS. You only do this once per stage (`prod` here). When you change a secret later, run this again.

---

## Step 6 — Deploy! (10–15 min first time, 1–2 min after)

```bash
npx sst deploy --stage prod
```

What this does:
1. Creates an S3 bucket for CSV folders
2. Creates an S3 bucket + CloudFront for the frontend
3. Bundles your Hono API into a Lambda function
4. Wires up IAM permissions, environment variables, secrets
5. Builds the React app with `VITE_API_URL` baked in
6. Uploads everything

When done, you'll see output like:
```
✓  Complete
   apiUrl:    https://abc123xyz.lambda-url.ap-southeast-1.on.aws
   webUrl:    https://d1a2b3c4def.cloudfront.net
   bucketName: clientfinderbd-prod-cfbdfolders-xxxxx
```

**Open the `webUrl` in your browser** — your site is live!

---

## Step 7 — Test end-to-end

1. Open `webUrl` → see the landing page
2. Go to `/admin` → login with the admin you created in Step 4
3. Go to **Folders** tab → click **Upload CSV** on CFBD01 → upload a test CSV
4. Open a private window, go to `webUrl/checkout?pkg=newbie` → fill the form → click pay
5. (If EPS is set up) → complete payment in sandbox → check email + dashboard
6. Back in admin → **Orders** tab → see the order

---

## Step 8 — Connect your custom domain (10 min)

You want `clientfinder.publicpulse.com.bd` to point to your CloudFront URL.

### In Cloudflare (your DNS):

Go to publicpulse.com.bd zone → **DNS** → Add record:

```
Type:    CNAME
Name:    clientfinder
Target:  d1a2b3c4def.cloudfront.net    ← from SST output
Proxy:   DNS only (gray cloud) for first time, can proxy later
TTL:     Auto
```

Wait 1–2 minutes for DNS to propagate. Visit https://clientfinder.publicpulse.com.bd

> **For HTTPS on the custom domain:** You'll need an ACM certificate (free) in `us-east-1` (CloudFront requirement). When ready, uncomment the `domain` block in `sst.config.ts` and redeploy. SST creates the certificate and validates it via DNS.

---

## Step 9 — Set up SES email (15 min — required before launch)

1. AWS Console → SES → **Verified Identities** → **Create identity**
2. Choose **Domain** → enter `clientfinder.publicpulse.com.bd`
3. AWS gives you 3 CNAME records — add them to Cloudflare DNS
4. Wait 10 min, status changes to **Verified**
5. SES → **Account dashboard** → Click **Request production access**
   - Use case: "Transactional emails — order confirmations and download links to customers who paid"
   - Expected volume: 100/day
   - AWS approves in 24h

Until SES is out of sandbox, emails only send to **verified email addresses**. Use a verified test email for development.

---

## Step 10 — Get real EPS credentials (varies)

Until you have real EPS credentials:
- Frontend works fully
- Checkout form submits but **payment will fail at EPS**

To onboard:
1. Go to https://eps.com.bd → Apply for merchant account
2. Submit:
   - Trade license (Public Pulse Agency)
   - BIN: 009043032-0102
   - Bank account details
   - Website URL: https://clientfinder.publicpulse.com.bd
3. EPS sends you sandbox credentials in 2–5 business days
4. Update `.env` with sandbox keys → run `npm run secrets:set -- --stage=prod` → `npx sst deploy --stage prod`
5. Test sandbox payment end-to-end
6. EPS gives you production keys after you confirm sandbox works
7. Update `.env` with production keys → secrets:set → deploy

> **Honest note on EPS signing:** The exact signature algorithm in `functions/api/src/lib/eps.js` follows the publicly available Python SDK pattern. EPS may give you a different spec at onboarding — confirm it then update `signPayload()` accordingly.

---

## Daily workflow (after first deploy)

You'll spend most of your time editing code locally with Claude Code. To deploy changes:

```bash
# Pull any updates
git pull

# Deploy whatever you changed
npx sst deploy --stage prod
```

That's it. Frontend changes, backend changes, infrastructure changes — all one command.

### Local dev (preview before deploying)

```bash
npx sst dev
```

This runs Lambda **locally** (using SST live reload) and the frontend on localhost. Test changes instantly without deploying.

### Watch live logs

```bash
npx sst console
```

Opens a web UI showing every Lambda invocation, with full logs and request/response.

---

## Cost monitoring

AWS Billing Console shows everything. Watch:

1. **Lambda invocations** — first 1M/month free
2. **API Gateway / Function URL requests** — first 1M/month free
3. **CloudFront** — first 1TB transfer/month free
4. **S3 storage** — $0.023/GB
5. **SES** — first 62K emails/month free
6. **Neon** — managed separately at console.neon.tech

Set a billing alert at $5/month so you get notified before things spiral.

---

## Common issues

### "Cannot find module 'sst'"
```bash
npm install
```

### Lambda returns 500 on first request
First-ever cold start can take 5–10 seconds while Neon DB also wakes up. Refresh.

### Admin upload fails
- Check S3 bucket CORS in `sst.config.ts` includes your frontend origin
- File too large? Lambda has 6MB body limit — pre-signed URL pattern bypasses this

### "Invalid host header" on custom domain
- Add the domain to `sst.config.ts` `domain` block
- Provision ACM cert in us-east-1
- Redeploy

### Cookies not setting
- Check `Set-Cookie` is in `exposeHeaders` of CORS config
- Frontend must use `credentials: 'include'` (already done in `api/client.js`)
- Browser blocks `SameSite=None` cookies on insecure HTTP — must be HTTPS

---

## Tearing it down

If you want to delete everything (no charges):

```bash
npx sst remove --stage prod
```

This destroys the Lambda, S3 buckets, CloudFront, etc. Your Neon DB is independent — delete it from Neon Console separately.

---

## Going from dev → production

Best practice: deploy two stages.

```bash
# Dev (your testing)
npx sst deploy --stage dev

# Prod (real customers)
npx sst deploy --stage prod
```

Each stage has its own AWS resources, secrets, and URLs. Test in dev, deploy to prod when ready.

---

## Help

- SST docs: https://sst.dev
- Neon docs: https://neon.tech/docs
- AWS Lambda + Hono: https://hono.dev/docs/getting-started/aws-lambda

For project-specific issues, ping @moshiur.
