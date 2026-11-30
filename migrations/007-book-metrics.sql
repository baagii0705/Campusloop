CREATE TABLE IF NOT EXISTS book_metrics (
  listing TEXT NOT NULL, visitor TEXT NOT NULL, kind TEXT NOT NULL,
  pickup INTEGER NOT NULL, created INTEGER NOT NULL, observed INTEGER NOT NULL,
  offer_id TEXT UNIQUE, period TEXT NOT NULL, PRIMARY KEY (listing,visitor,kind,period)
);

CREATE TABLE IF NOT EXISTS book_publications (
  listing TEXT PRIMARY KEY, owner TEXT NOT NULL, period TEXT NOT NULL,
  created INTEGER NOT NULL, first_book INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS book_grants (owner TEXT PRIMARY KEY, listing TEXT NOT NULL UNIQUE);
