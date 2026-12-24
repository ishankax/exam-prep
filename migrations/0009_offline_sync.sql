-- Native app offline sync (7 Dec 2026): each offline answer carries a client id so re-sending a batch never double-counts.
CREATE TABLE synced_answers (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
