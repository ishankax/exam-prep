-- Study groups, AI study coach, notifications (7 Dec 2026).
CREATE TABLE study_groups (
  id TEXT PRIMARY KEY,           -- random hex
  code TEXT NOT NULL UNIQUE,     -- invite code people type or open as a link
  name TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE group_members (
  group_id TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user ON group_members (user_id);

-- One coach plan per user per week (Monday, Sri Lanka time). data is the plan JSON; done lists ticked task keys.
CREATE TABLE coach_plans (
  user_id INTEGER NOT NULL,
  week TEXT NOT NULL,
  data TEXT NOT NULL,
  done TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL,          -- 'ai' or 'rules'
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, week)
);

-- In-app inbox; a push only wakes the service worker, which then reads the unread items here.
CREATE TABLE notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  key TEXT NOT NULL,             -- de-duplicates (e.g. "streak-2026-12-07")
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT,
  created_at INTEGER NOT NULL,
  read_at INTEGER,
  UNIQUE (user_id, key)
);
CREATE INDEX notifications_user ON notifications (user_id, created_at);

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX push_user ON push_subscriptions (user_id);
