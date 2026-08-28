CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  request TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  batch_position INTEGER NOT NULL,
  url TEXT NOT NULL,
  canonical_url TEXT NOT NULL UNIQUE,
  story_key TEXT,
  original_title TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  source TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  dismissed_at TEXT,
  CHECK (length(trim(title)) > 0),
  CHECK (length(trim(description)) > 0)
);

CREATE TABLE IF NOT EXISTS seen (
  canonical_url TEXT PRIMARY KEY,
  story_key TEXT,
  title TEXT,
  first_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reconciled_at TEXT,
  CHECK (length(text) > 0)
);

CREATE INDEX IF NOT EXISTS idx_batches_created_at ON batches(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cards_feed_order ON cards(dismissed_at, batch_id, batch_position);
CREATE INDEX IF NOT EXISTS idx_cards_story_key ON cards(story_key);
CREATE INDEX IF NOT EXISTS idx_seen_story_key ON seen(story_key);
CREATE INDEX IF NOT EXISTS idx_feedback_reconciled ON feedback(reconciled_at, created_at);
