-- Access keys (7 Dec 2026). Premium exams need an active grant; admins create keys that grant chosen exams for N days.
-- price is recorded for the Owner's sales totals only (payment is taken outside the site), in whole LKR per redemption.
CREATE TABLE premium_exams (
  exam TEXT PRIMARY KEY,
  updated_at INTEGER NOT NULL
);

CREATE TABLE access_keys (
  id TEXT PRIMARY KEY,           -- random hex, used in admin URLs
  code TEXT NOT NULL UNIQUE,     -- what the buyer types: EXAM-XXXX-XXXX-XXXX (no 0/O/1/I)
  exams TEXT NOT NULL,           -- JSON array of exam ids
  days INTEGER NOT NULL,         -- access length from the day of redemption
  price INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER NOT NULL DEFAULT 1,
  uses INTEGER NOT NULL DEFAULT 0,
  redeem_by INTEGER,             -- optional: key cannot be redeemed after this time
  batch TEXT,                    -- groups keys made together (bulk, CSV export)
  note TEXT,
  created_by INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE INDEX access_keys_batch ON access_keys (batch);

CREATE TABLE key_redemptions (
  key_id TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  price INTEGER NOT NULL,
  redeemed_at INTEGER NOT NULL,
  PRIMARY KEY (key_id, user_id)
);
CREATE INDEX key_redemptions_at ON key_redemptions (redeemed_at);

-- One row per user and exam; redeeming again extends ends_at. Revoking a key or a grant sets ends_at to now.
CREATE TABLE grants (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  ends_at INTEGER NOT NULL,
  key_id TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, exam)
);

-- Failed redeem attempts, to slow down guessing (10 per hour per user).
CREATE TABLE key_attempts (
  user_id INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX key_attempts_user ON key_attempts (user_id, at);
