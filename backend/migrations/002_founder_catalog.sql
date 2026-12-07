CREATE TABLE IF NOT EXISTS startups (
 slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]{2,90}$'),
 name text NOT NULL,
 industry text NOT NULL,
 city text,
 website text NOT NULL CHECK (website ~ '^https://'),
 summary text NOT NULL,
 topics text[] NOT NULL DEFAULT '{}',
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS founders (
 id text PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{2,110}$'),
 startup_slug text NOT NULL REFERENCES startups(slug) ON DELETE RESTRICT,
 name text NOT NULL,
 role text NOT NULL,
 source_url text NOT NULL CHECK (source_url ~ '^https://'),
 source_type text NOT NULL CHECK (source_type IN ('company','investor','accelerator','other')),
 source_checked_on date NOT NULL,
 email text,
 contact_status text NOT NULL DEFAULT 'not_available' CHECK (contact_status IN ('not_available','unverified','verified_public')),
 is_demo boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (email IS NULL OR contact_status IN ('unverified','verified_public')),
 CHECK (contact_status != 'verified_public' OR email IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS founder_sources (
 founder_id text NOT NULL REFERENCES founders(id) ON DELETE CASCADE,
 source_url text NOT NULL,
 checked_on date NOT NULL,
 source_type text NOT NULL,
 PRIMARY KEY(founder_id,source_url)
);
CREATE INDEX IF NOT EXISTS startups_industry_idx ON startups(industry);
CREATE INDEX IF NOT EXISTS founders_startup_idx ON founders(startup_slug);
