# FounderReach — Startup Outreach AI

Proofr founding-engineer assignment: Indian startup founder discovery, personalized outreach drafts, self-only test email and outreach tracking. Built with static HTML/CSS/JS, Supabase Auth/Postgres and Vercel Node.js API functions. **No founder emails are sent.**

## What works

1. **Landing page**: `index.html`
2. **Profile**: `profile.html` — manual profile entry and client-side saved draft, optional resume file validation only (not uploaded or parsed)
3. **Discovery**: `discover.html` — eight curated founder records (five Indian startups), live filtering and sorting, explainable keyword matching
4. **Composer**: `compose.html` — founder-linked editable fact-based drafts and localStorage saving
5. **Tracker**: `tracker.html` — draft statuses, search/filter, activity and external mail-app test preparation
6. **Cloud account**: `auth.html` — Supabase email/password login, explicit upload/download of browser-local profile/drafts/statuses
7. **Secure self-only test**: `api/test-email.js` — authenticated backend accepts a saved cloud draft, sends only to the **verified logged-in user's email** using Resend, rate-limited to **three attempts per rolling 24 hours per user**. Provider acceptance is not delivery proof.

**Important:** Cloud features and real test-email sending require configuration; this repository is not proof that any email was sent or deployment completed.

## Architecture

```text
Browser pages: index / profile / discover / compose / tracker / auth
    │                 │
    ├── localStorage (offline drafts, profiles, statuses, activity)
    │
    └── Supabase Auth (email/password via pinned CDN client)
            │ access token
            ▼
       Vercel Node.js API
          /api/public-config (public Supabase URL/anon key only)
          /api/data          (verified user, scoped CRUD operations)
          /api/test-email    (verified recipient, saved draft, quota)
            │                │
            ▼                ▼
      Supabase Postgres     Resend (verified sender only)
      server-side service   POST /emails: TO = user.email
      role credentials      (never founder address)
```

### Key files
- `founders-data.js`, `discover.js`, `discover.css`: sample founder records and discovery UI
- `profile.js`, `compose.js`, `tracker.js`, `tracker-store.js`: local-first frontend behavior
- `cloud.js`, `cloud.css`, `cloud-test.js`: login, manual cloud synchronization, authenticated test-email action
- `api/_lib/auth.cjs`, `api/_lib/security.cjs`: authentication and validation helpers
- `api/data.js`, `api/test-email.js`, `api/public-config.js`, `api/health.js`: Vercel functions
- `supabase/migrations/001_founderreach.sql`: DB schema, RLS, server-only quota procedure
- `tests/security.test.cjs`: security/unit checks
- `scripts/build.cjs`: static assets to dist
- `vercel.json`, `package.json`, `.env.example`: deployment configuration

## Run and test

Prerequisite: Node.js 20+.

```bash
git clone https://github.com/shubhamshubham66/startup-outreach-ai.git
cd startup-outreach-ai
npm install
npm test
npm run build
```

Open `index.html` directly for the browser-only demo, or use a local static web server. **Do not expect API requests to work under a plain static server**. To run the backend use `vercel dev` with local environment variables configured.

## Configure Supabase and Resend

1. Create a Supabase project. In **Supabase SQL Editor**, apply `supabase/migrations/001_founderreach.sql`. This creates `fr_profiles`, `fr_drafts`, `fr_statuses`, `fr_events`, `fr_self_tests`, enables RLS/revokes direct browser table privileges, and adds an atomic 3-per-24-hour quota function executable only by `service_role`.
2. In Supabase Auth settings, enable email/password and email verification; set allowed site/redirect URLs to your intended Vercel domain. Test with a confirmed account.
3. In Resend, verify your own sending domain and configure a permitted sender address. Use an email address you own. Do not use founders' addresses.
4. Set **Vercel Project → Settings → Environment Variables**:
   - `SUPABASE_URL` — Supabase project URL
   - `SUPABASE_ANON_KEY` — public Supabase anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — **secret, server-only**
   - `RESEND_API_KEY` — **secret, server-only**
   - `TEST_EMAIL_FROM` — verified sender, e.g. `FounderReach <test@your-domain.tld>`
5. Import the GitHub repository into Vercel, select the repository root, install dependencies with `npm install`, and use `npm run build` (output `dist`). Vercel detects functions in `api/`. Deploy, then check `/api/health` and test login/sync.
6. Start from `profile.html`; create a profile and drafts. Navigate to `auth.html`, sign up and verify your account, sign in, click **Upload local profile & drafts**, open `tracker.html` and use **Send self-only test (cloud)**. Inspect your own inbox for delivery. No background sends happen.

Never paste credentials into chat, never commit `.env` files, and never put `SUPABASE_SERVICE_ROLE_KEY` or `RESEND_API_KEY` in browser JavaScript.

## Data sourcing and matching

The curated snapshot contains eight founder records from Razorpay, Postman, BrowserStack, Hasura and Meesho. Each record links to an external source page; verify current roles and company data before real-world outreach. Indian location denotes an associated Indian ecosystem/office, not necessarily global headquarters. No founder email address is collected or guessed. No hiring openings are claimed.

Deterministic keyword matching: declared skill overlap +3, interest overlap +4, preferred Indian-city overlap +2. These scores are not probabilities, and no LLM is used. Email text is template-generated only from user-entered facts and sample founder descriptions; verify before use.

## Cloud sync and security model

LocalStorage remains the offline default; `auth.html` explicitly uploads or downloads data. Cloud sync is **not background automatic** and **is not conflict-free**: uploading overwrites matching cloud drafts; downloading replaces matching local drafts. The browser does not receive privileged Supabase keys.

Each API request authenticates a Supabase Auth bearer token using `getUser(token)` before data access. Service-role database operations use the verified user ID as the row scope. RLS is enabled on all application tables with direct `anon`/`authenticated` table grants revoked. The test endpoint does **not** accept recipient, email subject, or body from the request; it reads the chosen saved draft from the verified user's database rows and sends only to their confirmed Auth email. The SQL function serializes per-user quota reservation. Failed provider attempts consume quota to deter abuse. Server does not expose provider secrets.

Email status distinctions:
- `test-prepared`: external mail-app handoff requested (not sent).
- `test-sent`: historical UI label for a **self-report** or, if using the cloud API, provider **acceptance**; it does not imply delivery.
- No founder contacts or replies are tracked or claimed.

## Limitations and trade-offs

- Cloud functionality depends on configured Supabase/Resend services and a deployed Vercel API; without them only local HTML/JS features function.
- No CV parsing, live startup ingestion, dynamic founder emails, AI model generation, or automatic email verification.
- The user must explicitly opt in to upload local data to Supabase. Data migrations run manually.
- Supabase Auth frontend library is pinned to `2.49.4` from an external CDN; production could bundle it locally with a modern build pipeline.
- Activity history is mostly browser-local; server events are recorded separately. An authenticated UI view of server events is not yet built.
- The test endpoint responds with provider acceptance, **not proof of delivery**.
- Resend free-tier and verified sender restrictions apply; do not assume an unverified sender can email.
- Real browser integration testing and actual provider delivery tests require external services and configuration.

## Submission

Hosted URL (after successful deployment), GitHub URL, and a separate public Methodology Google Doc explaining sourcing, email finding/verification cost per 1,000 founders, matching, engineering choices, costs and limitations.
