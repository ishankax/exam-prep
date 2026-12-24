-- Admin monitoring and management (8 Dec 2026).
ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0;   -- ms, refreshed at most every 5 minutes
ALTER TABLE reports ADD COLUMN status TEXT NOT NULL DEFAULT 'open'; -- 'open' or 'resolved'
ALTER TABLE reports ADD COLUMN resolved_at INTEGER;

-- One row per admin write.
CREATE TABLE admin_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  admin_id INTEGER NOT NULL,
  admin_name TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE INDEX admin_audit_at ON admin_audit (at);

-- Unhandled Worker errors, kept 7 days. ai = 1 when the error came from the AI binding.
CREATE TABLE error_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  path TEXT NOT NULL,
  message TEXT NOT NULL,
  ai INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX error_log_at ON error_log (at);

-- Successful sign-ins (activity feed, 30 days) and scheduled-job runs (health page).
CREATE TABLE login_log (
  user_id INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX login_log_at ON login_log (at);
CREATE TABLE cron_log (
  at INTEGER NOT NULL,
  job TEXT NOT NULL
);

-- Indexes for the dashboard and feed queries.
CREATE INDEX answers_ts ON answers (ts);
CREATE INDEX rounds_graded ON rounds (graded_at);
CREATE INDEX reports_created ON reports (created_at);
CREATE INDEX key_redemptions_user ON key_redemptions (user_id);
CREATE INDEX users_created ON users (created_at);
