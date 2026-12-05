# FounderReach — Startup Outreach AI

A static HTML/CSS/JavaScript prototype for the Proofr founding-engineer assignment, built step-by-step.

## Progress

- **Step 1:** Responsive landing page (`index.html`, `styles.css`)
- **Step 2:** Manual profile onboarding, local validation and browser-local profile saving (`profile.html`, `profile.css`, `profile.js`)
- **Step 3:** Working founder discovery UI, search, filters, sorting, explainable matching, bookmarks and sourced founder detail dialog (`discover.html`, `discover.css`, `discover.js`, `founders-data.js`)
- **Step 4:** Founder-linked email composer, deterministic fact-based drafts, editable subject/body, browser-local draft saving, restoring, copying, and discarding (`compose.html`, `compose.css`, `compose.js`)\n- **Next:** Self-only test-send, outreach tracking, persistent database and deployment

## Run locally

1. Clone repository: `git clone https://github.com/shubhamshubham66/startup-outreach-ai.git`
2. Open `index.html` in a browser or serve the folder using VS Code Live Server.
3. Select **Get started**, fill in a profile, and click **Save my profile**.
4. Select **Discover founders** from the profile page. Search founders/companies/topics, filter industry or Indian location, toggle saved only, sort results, open details and bookmark founders.
5. To test relevance, set skills such as `API, PostgreSQL` or interests such as `Fintech, Developer Tools`, then revisit the dashboard.\n6. Click **Compose email** for a founder, or visit `compose.html?founder=hasura-tanmai`. Edit the subject/body, save, switch founders and reopen the saved draft.\n7. Try **Copy email**, **Regenerate from facts**, and **Discard draft**; nothing is sent.

No packages, backend, paid APIs or API keys are required for this frontend demo.

## Architecture

```text
startup-outreach-ai/
├── index.html           # Landing page
├── styles.css           # Shared landing design system
├── profile.html         # Profile form
├── profile.css          # Profile page CSS
├── profile.js           # Form validation and browser-local storage
├── discover.html        # Dashboard, filters, founder detail dialog
├── discover.css         # Dashboard styles
├── discover.js          # Client-side search/filter/sort/matching/bookmarks
├── founders-data.js     # Eight source-linked Indian founder records\n├── compose.html         # Founder-linked email editor\n├── compose.css          # Composer styling\n├── compose.js           # Fact-based generation and local draft storage
└── README.md
```

## Founder sourcing / provenance

The initial curated sample contains **8 founder records across 5 companies** (Razorpay, Postman, BrowserStack, Hasura, Meesho). Each record includes an external source page and company website. Representative references:

- Razorpay founders: https://www.ycombinator.com/companies/razorpay
- Postman: https://www.postman.com/company/about-postman/
- BrowserStack: https://www.browserstack.com/company
- Hasura: https://hasura.io/events/ai-disrupt
- Meesho: https://www.meesho.io/life and https://www.elevationcapital.com/portfolio/meesho

`location` means associated Indian company office/founding ecosystem, **not necessarily global headquarters**. Founder/role data is a sourced snapshot, not continuously refreshed. There are no verified founder emails. No claim is made that any company has current open roles.

## Matching approach

The matching function reads optional skills, interests and preferred city from the **Step 2 localStorage profile** (`founderreach.profile.v1`). It applies deterministic keyword overlap to founder-company focus tags:

- Matching user skill: +3 keyword points
- Matching user interest: +4 keyword points
- Location preference contains the record's associated Indian city: +2 keyword points

No learning model or prediction is involved, and the points are **not** a probability or hiring likelihood. The UI explains the matching terms. With no profile, relevance sorting falls back to alphabetical results.

Search and filters run instantly over the eight records. Saved founder IDs are kept in browser localStorage (`founderreach.saved.v1`); they are not synced across devices.

## Step 4: email personalization\n\nSelecting a founder passes the record ID in the query string, for example `compose.html?founder=postman-abhinav`. The composer finds that ID in the curated sample and reads the Step 2 profile from `founderreach.profile.v1`. Its transparent deterministic template can include only the user's explicitly saved name, education, role, skills and interests and the founder/company name, role, descriptive summary, and source-backed focus tags. It only mentions a shared topic when a user-entered skill/interest overlaps a curated focus tag. It avoids claiming personal connections, employment openings, or unverified projects. User must review all output.\n\nEach founder has its own local draft under `founderreach.drafts.v1` with subject/body/timestamps. Saves/loads, copy, discard, and unsaved-changes prompts work in the browser. Storage is **local to this browser**, not shared across devices, and profile edits do not automatically overwrite a saved draft. `Regenerate from facts` explicitly overwrites the editor after confirmation if there are unsaved changes; saving is a separate action.\n\nNo founder email addresses are stored or inferred. This version does not email anyone. No external AI model or paid API is used.\n\n## Limitations and safety

- This is **frontend-only**. No live data fetching, server-side matching, authentication or shared database yet.
- The resume selector validates PDF/DOC/DOCX files up to 5 MB; it **does not parse, upload or store** the file.
- Browser-local profile data is **not appropriate for sensitive data**; do not paste secrets.
- Source links should be rechecked before outreach. No founder email addresses are included or guessed.
- No emails are sent, including test email; self-only test-send capability is planned for later development.
- Respect source terms and avoid prohibited scraping.

## Planned end-to-end product

Profile/CV → extracted verified facts → India startup/founder data → explainable ranking → fact-grounded editable draft → **test email to self only** → outreach tracker → deploy and document methodology.
