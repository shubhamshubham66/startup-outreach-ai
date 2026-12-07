ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name text;
CREATE TABLE IF NOT EXISTS signup_challenges (
 email text PRIMARY KEY, full_name text NOT NULL, code_hash text NOT NULL,
 expires_at timestamptz NOT NULL, attempts integer NOT NULL DEFAULT 0,
 sent_at timestamptz NOT NULL DEFAULT now(), ticket_hash text
);
