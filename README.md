# FounderReach — Startup Outreach AI

> **Current real-data milestone (7 Dec 2026):** REACH now has 31 source-backed real founders from 14 companies, PostgreSQL catalog migration and read-only API, CSV importer, client-side live catalog with fallback snapshot, cloud sync of real drafts, and optional Brevo REST verification/self-only test. See [REAL_DATA.md](REAL_DATA.md). Earlier screenshots and descriptions of 28 fictional founders refer to an archived demo, not the current main directory. Real founder emails and job openings are not claimed.


Full-stack Proofr internship assignment. **Frontend: HTML/CSS/JavaScript on Vercel. Backend: Express/Node.js on Render. Database: PostgreSQL.** Test email service: Brevo REST API or Resend fallback. No email is ever addressed to founders in this assignment.

## Current UI — REACH light SaaS workspace (December 2026)

The entrypoint `index.html` is the **REACH** unified single-page workspace, using the uploaded logo, a white/blue left sidebar, and sections at `#overview`, `#profile`, `#founders`, `#composer`, `#tracker`, `#about`, and `#reviews`.

- `reach.css` — responsive, white/light-grey and blue visual design.
- `reach.js` — route navigation, live search, industry filters, relevance hints, bookmarking, editable email drafts, per-draft statuses, and activity history.
- `reach-demo-data.js` — **legacy demo archive only: 28 fictional founders, 24 populated drafts, 12 bookmarks and 35 activity entries**. These are explicitly demonstration data, not sourced founder identities, real employment openings, or confirmed sends.
- The archived demo workspace uses localStorage `reach.workspace.demo.v1`; the current real directory uses `reach.workspace.real.v1`, starting with no fictional drafts.
- Legacy page paths `profile.html`, `discover.html`, `compose.html`, and `tracker.html` now redirect into the unified workspace.
- `auth.html` has the matching light visual style but retains its prior **separate Render/PostgreSQL cloud workflow**, which still reads the older `founderreach.*.v1` local-storage keys. **Only matched source-backed real drafts are uploaded after authenticated user confirmation.** Cloud synchronization between the new workspace store and backend is a later integration task.
- Nothing in the demo emails anyone, and the current backend remains separate. No Render/Vercel deployment has been requested in this update.

**Run locally:** `npm test && npm run build`, then open the generated `dist/index.html` in a browser or serve `dist/` from a local static server. To reset the demo to its original 28/24/12/35 data, clear the `reach.workspace.demo.v1` localStorage key in browser Developer Tools.

### Latest site polish

- Sidebar REACH image reduced to a compact, better-proportioned wordmark.
- Overview hero redesigned for more descriptive, real-world product copy and clear actions.
- Added About and Reviews pages, both linked from sidebar and footer.
- Reviews include clearly labeled fictional feedback plus user-submitted **browser-local-only** reviews. Local submissions are not published as actual testimonials.
- Black, responsive footer: developer GitHub, developer contact email, source repository and "Made by" credit. The public footer includes the user-provided mobile number (+91 8174871687) via a clickable tel: link and credits Shubham Singh.
- UI buttons use the existing hash-based navigation and local demo data; PostgreSQL cloud sync is still separate.

## Architecture

```text
Vercel static website (index/profile/discover/compose/tracker/auth)
  ├─ Browser localStorage (offline drafts, profile, history)
  ├─ Browser sessionStorage (short-lived login token, per-tab)
  └─ HTTPS -> Render Express API (/api/...)
                ├─ PostgreSQL via DATABASE_URL
                └─ Resend (verified self-only test recipient)
```

## Available features

- Landing page, profile form with manual skills/education (CV file validates but does not parse/upload)
- Eight curated founder records across five Indian companies; source links, search/filter/sort, simple explainable keyword scoring
- Profile-based draft templating, editable subject/body, per-founder local drafts
- Outreach tracker, local statuses/activity, manual mailto preparation (external client)
- Render backend: email/password signup, 6-digit verification email, login, JWT authentication, PostgreSQL cloud profile/draft/status CRUD, safe test email to **verified signed-in user's own email**, max 3 test attempts per rolling 24h
- Cloud sync is **manual**: upload browser data to server or download into browser; not automatic or conflict-free
- Provider acceptance does **not** prove delivery

## Repository

```text
index.html, styles.css          Landing page
profile.html/.css/.js           Manual user profile
discover.html/.css/.js          Founder discovery
founders-data.js                Curated source-linked founder sample
compose.html/.css/.js           Email composer
tracker.html/.css/.js           Outreach tracker
tracker-store.js                Local tracking storage
auth.html, cloud.css/js         Login/verification and manual cloud sync
cloud-test.js                   Authenticated self-only test action
scripts/build.cjs               Static build, writes public API origin to dist/app-config.js
vercel.json                     Vercel static deployment
render.yaml                     Render Express + PostgreSQL blueprint
backend/
  src/server.cjs                Express REST API
  src/db.cjs                    PostgreSQL pool
  src/security.cjs              Validation and JWT/OTP helpers
  src/migrate.cjs               Idempotent SQL migration runner
  migrations/001_schema.sql     Users, verification codes, profiles, drafts, statuses, events, test attempts
  tests/security.test.cjs       Security tests
  package.json                  Express, pg, bcryptjs, jsonwebtoken
tests/security.test.cjs         Frontend/config checks
.github/workflows/check.yml     GitHub CI: frontend and backend checks
```

## 1. PostgreSQL + Render deployment

Render supports PostgreSQL and Node/Express web services. Import the repository into Render as a **Blueprint** using `render.yaml`, review the proposed resources, and create the backend and PostgreSQL database in the same region.

- Render service root directory: `backend`
- Build command: `npm install --ignore-scripts && npm test`
- Start command: `npm run migrate && npm start` (applies idempotent schema on start)
- Health check: `/api/health`
- The blueprint wires PostgreSQL **internal** connection string into `DATABASE_URL` automatically. For an externally hosted PostgreSQL server, instead provide a secure full `DATABASE_URL` in Render.
- Set the following **private Render environment variables** in the dashboard:

```env
FRONTEND_ORIGIN=https://your-frontend.vercel.app
JWT_SECRET=<generated long random secret, 32+ characters; blueprint generates one>
RESEND_API_KEY=<private API key, never share or commit>
TEST_EMAIL_FROM=FounderReach <test@your-verified-domain.example>
```

Verify a sender domain with Resend before expecting email verification or test sends. Registration requires the email service to be configured.

The Render PostgreSQL database plan may be paid. Review pricing before confirming creation. The 31-record source-backed catalog seeds PostgreSQL through the 002 migration + idempotent import at service start.

## 2. Vercel frontend deployment

Import `shubhamshubham66/startup-outreach-ai` into Vercel as a static project:

- Framework preset: **Other**
- Root directory: repository root
- Build command: `npm run build`
- Output directory: `dist`
- Set **public build-time** variable: `API_BASE_URL=https://your-render-service.onrender.com` (no trailing slash)

`scripts/build.cjs` embeds **only** the public Render API origin into `dist/app-config.js` so `auth.html` and `tracker.html` can communicate with Render. Never put JWT secrets, PostgreSQL connection strings, passwords, or Resend keys in Vercel's public build variables.

After the frontend URL is known, update Render `FRONTEND_ORIGIN` to the exact HTTPS Vercel origin. Redeploy as needed. Render CORS accepts only that origin. Changing either deployment domain requires updating the matching setting.

## 3. Local development

Use Node.js 20+.

```bash
git clone https://github.com/shubhamshubham66/startup-outreach-ai.git
cd startup-outreach-ai
npm test
npm run build

cd backend
npm install
npm test
# Configure DATABASE_URL, FRONTEND_ORIGIN, JWT_SECRET and Resend values in your LOCAL environment (not Git)
npm run migrate
npm start
```

Serve `dist/` using a static HTTP server. For local frontend/backend HTTPS/CORS testing, configure the relevant origin; production config expects an HTTPS Vercel origin.

## 4. End-to-end verification checklist

1. Confirm Render `GET /api/health` returns `ok:true` with PostgreSQL connected.
2. Open Vercel `auth.html`, create account, verify 6-digit code arriving in **your own inbox**, then sign in.
3. Save an example profile and founder email draft locally. Select **Upload local profile & drafts**.
4. Select **Download cloud data** in the same browser and verify draft restored.
5. Open `tracker.html` and select **Send self-only test (cloud)**. The server derives the **only recipient** from the verified login email; it ignores sender-supplied recipient, subject and body, loading draft content from PostgreSQL.
6. Confirm provider acceptance, then check inbox manually. Do not interpret provider acceptance as confirmed delivery.

## Security and limitations

- Password hashes use bcrypt. Auth JWT lifetime is 2 hours and stored in `sessionStorage` (not cross-tab); suitable for a demo but production authentication needs hardened session lifecycle, stronger abuse prevention and monitoring.
- Verification uses a 6-digit code with 10-minute expiry and 5 verification attempts. The included in-memory IP rate limiting is per Render process and is **not distributed**.
- PostgreSQL queries are parameterized, row access always scoped to authenticated user ID; test quota uses per-user PostgreSQL advisory transaction lock.
- Do not deploy publicly without reviewing CORS, secret rotation, email-provider restrictions, HTTPS and abuse monitoring.
- Actual delivery depends on verified sender domain, configured Resend service and availability.
- No real founder emails are discovered, verified or sent to. Founder matching is deterministic; not an AI model.
- Render/Vercel deployment and live email test require your account permissions and configuration. A successful GitHub code push does not imply deployment.

## Project methodology

Separate submission document should explain source discovery, founder-email finding/verification method and cost for 1,000 founders, scoring, architecture, operating costs, limitations and next steps.
