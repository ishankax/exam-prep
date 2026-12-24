-- Study tools (1 Dec 2026): question reports and review status, bookmarks, chapter notes, study plans,
-- daily activity (streaks), admin flag, mock-exam timer, nightly AI re-check.

ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rounds ADD COLUMN ends_at INTEGER;
ALTER TABLE questions ADD COLUMN checked_at INTEGER;

-- One report per user per question. A question with 2+ open reports is hidden until an admin decides.
CREATE TABLE reports (
  user_id INTEGER NOT NULL,
  question_id TEXT NOT NULL,
  exam TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE INDEX reports_question ON reports (question_id);

-- Review status per question: 'ok' (admin kept it), 'hidden' (admin or AI check), 'review' (AI check unsure).
CREATE TABLE question_flags (
  question_id TEXT PRIMARY KEY,
  exam TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT,
  updated_at INTEGER NOT NULL
);

-- Saved questions keep a copy of the question and answer, so they survive bank changes.
CREATE TABLE bookmarks (
  user_id INTEGER NOT NULL,
  question_id TEXT NOT NULL,
  exam TEXT NOT NULL,
  data TEXT NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE chapter_notes (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  chapter TEXT NOT NULL,
  text TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, exam, chapter)
);

CREATE TABLE chapter_reads (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  chapter TEXT NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY (user_id, exam, chapter)
);

CREATE TABLE plans (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  PRIMARY KEY (user_id, exam)
);

-- One row per user per day with any study activity (round, card review, chapter read). Drives streaks.
CREATE TABLE activity (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
