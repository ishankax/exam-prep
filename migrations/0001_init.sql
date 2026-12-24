CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pin_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  failed INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- User-defined exams (any other professional certificate). Shared with every user.
CREATE TABLE custom_exams (
  id TEXT PRIMARY KEY,
  owner_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  vendor TEXT NOT NULL,
  domains TEXT NOT NULL,
  pass_pct INTEGER NOT NULL,
  level TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- AI-generated questions, shared by everyone taking the same exam.
CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  exam TEXT NOT NULL,
  domain TEXT NOT NULL,
  level TEXT NOT NULL,
  data TEXT NOT NULL,
  created_for INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX questions_exam ON questions (exam);

CREATE TABLE rounds (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  mode TEXT NOT NULL,
  level TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  result TEXT,
  created_at INTEGER NOT NULL,
  graded_at INTEGER
);
CREATE INDEX rounds_user ON rounds (user_id, exam, created_at);

CREATE TABLE answers (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  question_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  concept TEXT,
  correct INTEGER NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX answers_user ON answers (user_id, exam, ts);

-- Flashcard state. card_id 'b:<bank card id>' or 'q:<question id>' (a missed question).
CREATE TABLE cards (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  card_id TEXT NOT NULL,
  box INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL,
  front TEXT,
  back TEXT,
  domain TEXT,
  PRIMARY KEY (user_id, card_id)
);
CREATE INDEX cards_due ON cards (user_id, exam, due);

CREATE TABLE ai_usage (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
