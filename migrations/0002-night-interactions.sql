CREATE TABLE IF NOT EXISTS story_details (
  story_id TEXT PRIMARY KEY REFERENCES stories(id),
  receipt_hash TEXT UNIQUE,
  choice_prompt TEXT,
  choice_a TEXT,
  choice_b TEXT,
  topic_day TEXT,
  topic_prompt TEXT
);
CREATE INDEX IF NOT EXISTS details_topic ON story_details(topic_day, story_id);
CREATE TABLE IF NOT EXISTS story_endings (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  story_id TEXT NOT NULL REFERENCES stories(id),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 300),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected','hidden')),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  updated INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS endings_state ON story_endings(state, seq);
CREATE INDEX IF NOT EXISTS endings_story ON story_endings(story_id, seq);
CREATE UNIQUE INDEX IF NOT EXISTS endings_active ON story_endings(story_id) WHERE state IN ('pending','approved');
CREATE TABLE IF NOT EXISTS story_reactions (
  story_id TEXT NOT NULL REFERENCES stories(id),
  reader_hash TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('lamp','vote')),
  value INTEGER NOT NULL CHECK((kind='lamp' AND value=1) OR (kind='vote' AND value IN (1,2))),
  PRIMARY KEY(story_id, kind, reader_hash)
);
CREATE TABLE IF NOT EXISTS daily_questions (
  day TEXT PRIMARY KEY,
  prompt TEXT NOT NULL CHECK(length(prompt) BETWEEN 1 AND 80)
);
