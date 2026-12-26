CREATE TABLE IF NOT EXISTS stories (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  city_id TEXT,
  clock TEXT NOT NULL,
  scene INTEGER NOT NULL CHECK(scene BETWEEN 0 AND 8),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 200),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected','hidden')),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  updated INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS by_state ON stories(state,seq);
CREATE INDEX IF NOT EXISTS by_city ON stories(city_id,state,seq);
