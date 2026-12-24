-- Profile avatars and friend challenges (7 Dec 2026).
-- avatar is "<icon>|<colour>" chosen from fixed lists in the app (validated by the server).
ALTER TABLE users ADD COLUMN avatar TEXT;

-- A challenge freezes the questions of one round; anyone with the code plays the same questions once.
CREATE TABLE challenges (
  code TEXT PRIMARY KEY,
  exam TEXT NOT NULL,
  question_ids TEXT NOT NULL,   -- JSON array
  owner_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE challenge_results (
  code TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  round_id TEXT,
  score INTEGER,
  total INTEGER,
  seconds INTEGER,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (code, user_id)
);
