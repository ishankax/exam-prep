-- Course material users upload (PDF, Word, text) per exam. Only the extracted text is kept, split into chunks
-- that ground AI question generation. The text is never shown to other users; only generated questions are shared.
CREATE TABLE materials (
  id TEXT PRIMARY KEY,
  exam TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  chars INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX materials_exam ON materials (exam);

CREATE TABLE material_chunks (
  material_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (material_id, idx)
);
