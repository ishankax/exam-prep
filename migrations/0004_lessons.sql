-- Learn path (1 Dec 2026): progress per micro-lesson. status 'done' (2+ of 3 right first time) or 'review'.
CREATE TABLE lesson_progress (
  user_id INTEGER NOT NULL,
  exam TEXT NOT NULL,
  chapter TEXT NOT NULL,
  lesson TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  status TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, exam, chapter, lesson)
);
