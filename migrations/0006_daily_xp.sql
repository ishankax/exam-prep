-- Daily challenge, XP and leaderboard (7 Dec 2026). XP is worked out from answers and lessons; daily challenges store
-- the bonus XP they earned. Leaderboards show names only; hide_leaderboard leaves an account off them.
CREATE TABLE daily_challenges (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  day TEXT NOT NULL,          -- YYYY-MM-DD in Sri Lanka time
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, exam, day)
);
CREATE INDEX daily_by_exam ON daily_challenges (exam, completed_at);
ALTER TABLE users ADD COLUMN hide_leaderboard INTEGER NOT NULL DEFAULT 0;
