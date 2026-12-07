# Real founder catalog — provenance and import

As of **7 December 2026**, REACH includes **31 named co-founders/founders across 14 actual startups**, curated from **primary company, accelerator, and investor pages**. These are public, professional founder identity facts, **not verified contact email addresses**, hiring signals, or proof of current position/title beyond historical founder affiliation.

## Data sources

| Startup | Founder count | Source (public) |
|---|---:|---|
| Razorpay | 2 | https://www.ycombinator.com/companies/razorpay |
| Postman | 3 | https://www.postman.com/company/about-postman/ |
| BrowserStack | 2 | https://www.browserstack.com/company |
| Hasura | 2 | https://lsvp.com/company/hasura/ |
| Meesho | 2 | https://www.meesho.io/life |
| Chargebee | 2 | https://www.chargebee.com/company/ |
| Freshworks | 1 | https://www.freshworks.com/company/leadership/ |
| Zerodha | 2 | https://zerodha.com/about/ |
| Groww | 4 | https://groww.in/investor-relations/our-story |
| Ather Energy | 2 | https://www.atherenergy.com/about |
| Zepto | 2 | https://investors.zepto.com/governance |
| Unacademy | 3 | https://unacademy.com/about |
| Swiggy | 2 | https://www.elevationcapital.com/portfolio/swiggy |
| Ola | 2 | https://www.z47.com/portfolio/ola |

Each record stores `source`, `source_type`, and `source_checked_on`. All imported emails are null and `contact_status` is `not_available`. The application never guesses an email. Sources and company focus should be periodically rechecked because leadership and product positioning can change.

## Real data storage and APIs

The Render backend's `npm run migrate` executes `backend/migrations/001_schema.sql` and `002_founder_catalog.sql` and **idempotently upserts** bundled `backend/data/real-founders.json` into PostgreSQL.

Tables: `startups`, `founders` and `founder_sources`; existing `users`, `user_profiles`, `outreach_drafts`, `outreach_statuses`, `outreach_events` and `self_test_attempts` remain.

Public read-only endpoints:

- `GET /api/founders?limit=100` — source-backed records with source URLs and date, max 100/page
- `GET /api/founders?q=api&industry=Developer%20Tools&city=Bengaluru&offset=0&limit=20` — filtered/paginated, parameterized queries
- `GET /api/founders/:id` — individual founder record
- `GET /api/startups` — startup list
- `GET /api/health` — database connectivity and mail provider configuration status

On Vercel, configure `API_BASE_URL=https://startup-outreach-ai.onrender.com` and redeploy. The public frontend fetches the Render API. If temporarily unavailable, `real-founders.json` is served as an **explicit reviewed snapshot** bundled with the static frontend, rather than showing fake founder names. The top-bar status distinguishes `Live PostgreSQL catalog` from `Reviewed source snapshot`.

Real-workspace local state uses `reach.workspace.real.v1`. Prior mock data remains in a separate `reach.workspace.demo.v1` browser key and is not imported as genuine founder information. For authenticated synchronization, open `auth.html`, register/verify/log in and click `Upload real founder drafts`; `Download cloud data` merges matched source-backed drafts back locally. The self-only test action in the tracker uses the backend and the signed-in verified user's email only. **Never send messages to founders through this demo.**

## Add new founders by CSV

Template: `backend/data/import-template.csv`. Required columns:

`id,name,role,company,company_slug,industry,city,website,summary,topics,source,source_type,source_checked_on`

`topics` is semicolon-separated. Source URLs and websites must be HTTPS. Dates use `YYYY-MM-DD`, types `company`, `investor`, `accelerator`, or `other`. Only add identities verified using public professional sources. Do not include personal emails, private phone numbers, guessed role claims, or unsourced companies.

After database migration, in a trusted backend environment with `DATABASE_URL` set:

```bash
cd backend
npm install
npm run migrate
npm run import:founders -- data/import-template.csv
```

The importer validates every row, rejects duplicate founder IDs **within the CSV**, safely parameterizes SQL, updates matching IDs on reimport, and imports transactionally. This is an **operator command**, not a public HTTP upload, so unauthenticated visitors cannot rewrite the catalog.

For deployments managed through GitHub and Render, update both `real-founders.json` (Vercel fallback) and `backend/data/real-founders.json` (Render seed). Render will upsert the bundled backend catalog on migration. A CSV imported directly into a running database does not automatically update the static Vercel snapshot; synchronize the approved JSON in GitHub when adding records.

## Brevo transactional email

The backend supports Brevo's **REST transactional email API**, or Resend as fallback. On **Render only**, configure:

```dotenv
BREVO_API_KEY=<private REST API v3 key beginning xkeysib->
BREVO_SENDER_EMAIL=<verified sender email>
BREVO_SENDER_NAME=REACH
```

The older `xsmtpsib-` credential is an SMTP key, **not a REST API key**. Do not paste keys into GitHub or chat. Rotate any previously exposed Brevo, PostgreSQL or JWT secrets. Sending also depends on sender/domain verification and Brevo account restrictions.

The backend sends verification codes on registration and an optional self-only test to the **verified logged-in user's email**, never to a founder. Provider acceptance is not proof of inbox delivery. Limit: three self-test attempts per user in 24 hours.

## Not yet implemented

Automated ingestion from thousands of sources, job vacancy validation, real founder email finding/verification, automated verification freshness, contact compliance review, and role changes after source-check date. These would require further work, additional data rights, and recurring verification. A realistic cost-per-1,000-founders estimate should be based on measured sourcing time/provider pricing; it is not asserted from this initial 31-record set.
