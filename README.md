# ClientFinderBD

**৪০ লাখ ভেরিফাইড ক্লায়েন্ট ইমেইল** — Bangladeshi B2B email leads marketplace under Public Pulse Agency.

100% serverless. Pays nothing at idle. Scales to thousands of customers without a server in sight.

---

## Stack

| Layer | Service | Why |
|---|---|---|
| API | AWS Lambda + Hono | Cold starts ~150ms, $0 at idle |
| DB | Neon Postgres (serverless) | Scales to zero, free tier 0.5GB |
| Frontend | React + Vite on S3 + CloudFront | Free CDN at low traffic |
| File storage | S3 (private) | Pre-signed URLs, $0.023/GB |
| Email | AWS SES | First 62K/month free |
| Payment | EPS Bangladesh | Local cards + bKash + Nagad |
| Infra-as-Code | SST v3 (Pulumi-based) | One command deploy |

## Cost expectations

- Zero traffic: **$0/month**
- 1,000 customers/month: **$0–2/month**
- 50,000 customers/month: **~$20/month**

## Quick start

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
# Edit .env with Neon DATABASE_URL, JWT_SECRET, EPS keys

# 3. Migrate DB
npm run migrate
npm run seed
npm run create-admin

# 4. Push secrets to SST
npm run secrets:set -- --stage=dev

# 5. Deploy
npx sst deploy --stage dev
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full step-by-step.

## Project structure

```
clientfinderbd/
├── sst.config.ts          # All AWS infra defined here
├── apps/web/              # React + Vite frontend
├── functions/api/         # Hono API → Lambda handler
│   ├── src/index.js       # Main entry, routes wired
│   ├── src/routes/        # auth, catalog, eps, orders, admin
│   ├── src/lib/           # db (Neon), eps, s3, email, auth
│   └── src/migrations/    # SQL schema
├── scripts/               # migrate, seed, create-admin, setup-secrets
└── DEPLOYMENT.md          # Full deploy guide
```

## Daily workflow

```bash
# Local dev (Lambda + frontend running together)
npm run dev

# Deploy to AWS
npx sst deploy --stage prod

# View Lambda logs
npx sst console
```

## Brand & content

- Tagline: ৪০ লাখ ভেরিফাইড ক্লায়েন্ট ইমেইল
- Sub-brand of Public Pulse Agency (publicpulse.com.bd)
- Subdomain target: clientfinder.publicpulse.com.bd
- Brand colors: Public Pulse red `#D32F2F`, slate `#1E293B`

## Honest caveats

- **EPS signature spec** — exact hash algorithm needs confirmation at merchant onboarding. The placeholder in `functions/api/src/lib/eps.js` follows the public Python SDK pattern.
- **SES sandbox** — out of the box AWS SES is in sandbox (can only email verified addresses). Request production access before launch.
- **Neon cold starts** — free tier sleeps after 5 min idle, wakes in ~5–10s. Upgrade to $19/month plan when you have real traffic, or ping every 4 minutes.
- **Cookie domain** — current setup uses `SameSite=None` for cross-origin. If you put both frontend and API behind the same domain (Cloudflare proxy), tighten this to `Lax`.
- **Compliance** — buyers are responsible for following GDPR / CAN-SPAM / DMA-2018 for their outreach. The footer disclaimer makes this explicit.

## License

Proprietary © Public Pulse Agency, Dhaka. All rights reserved.
