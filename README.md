# FounderReach — Startup Outreach AI

A cold-email outreach project for the Proofr founding full-stack internship assignment. This repository is being built **step by step**.

## Current stage: Step 1 — Landing page UI

This first iteration contains only a responsive **HTML + CSS landing page**. The founder cards are illustrative placeholders; there is no real matching, database, authentication, or email sending yet.

## Run locally

1. Clone this repository or download the files.
2. Open `index.html` in your browser. No installation required.
3. Keep `index.html` and `styles.css` in the same directory.

## Proposed folder architecture

```text
startup-outreach-ai/
├── index.html              # Step 1: static landing page
├── styles.css              # Step 1: responsive styles
├── README.md
└── (planned Next.js application)
    ├── src/app/             # Pages: onboarding, discover, founder detail, compose, tracker
    ├── src/components/      # Shared UI
    ├── src/lib/             # Matching, parsing, email rules, database clients
    ├── src/app/api/         # Backend endpoints
    ├── data/                # Sourced startup sample & provenance
    └── supabase/            # Database schema / migrations
```

## Planned end-to-end workflow

User profile or CV -> fact extraction -> curated Indian startup / founder database -> explainable rank -> fact-grounded email draft -> manual edit -> **test send to self only** -> outreach status tracking.

## Build sequence

1. Responsive landing page (done)
2. Onboarding / CV form
3. Founder search and list
4. Founder detail and matching reasons
5. Email composer with explicit user review
6. Tracking dashboard
7. Backend, database and integration / deploy

## Safety and assignment constraints

- Do not contact real founders as part of the assignment.
- Use only permitted data sources and respect websites' terms.
- Do not invent founder details, addresses or shared interests.
- Do not commit secrets or API keys.
- Maintain clear provenance for any real startup sample data.