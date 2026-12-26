CREATE TABLE IF NOT EXISTS night_activity (
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  first_story TEXT,
  continued INTEGER NOT NULL DEFAULT 0 CHECK(continued IN (0,1)),
  stage INTEGER NOT NULL DEFAULT 0 CHECK(stage BETWEEN 0 AND 3),
  returned INTEGER NOT NULL DEFAULT 0 CHECK(returned IN (0,1)),
  PRIMARY KEY(day, visitor)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS night_totals (
  day TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0,
  readers INTEGER NOT NULL DEFAULT 0,
  continued INTEGER NOT NULL DEFAULT 0,
  writers INTEGER NOT NULL DEFAULT 0,
  previews INTEGER NOT NULL DEFAULT 0,
  submitted INTEGER NOT NULL DEFAULT 0,
  returned INTEGER NOT NULL DEFAULT 0
);
INSERT INTO night_totals(day)
SELECT date('now','+8 hours') WHERE NOT EXISTS (SELECT 1 FROM night_totals);
CREATE INDEX IF NOT EXISTS stories_by_created ON stories(created);
