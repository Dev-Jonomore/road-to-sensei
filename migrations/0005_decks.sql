-- Flashcards. Only adds tables, so the version of the game before this one keeps working on the same database. worker/decks.js makes them
-- by itself if nobody has run this yet, so it says IF NOT EXISTS, and running it later does no harm.
CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES players (id), name TEXT NOT NULL,
  cards TEXT NOT NULL CHECK (json_valid(cards)), is_shared INTEGER NOT NULL DEFAULT 0, changed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS decks_by_owner ON decks (owner_id);

-- What somebody knows of a deck, their own or a friend's: { [card]: [how many times in a row, when it's back] }, see shared/cards.js
CREATE TABLE IF NOT EXISTS deck_progress (
  player_id TEXT NOT NULL, deck_id TEXT NOT NULL, learned TEXT NOT NULL CHECK (json_valid(learned)), PRIMARY KEY (player_id, deck_id)
) WITHOUT ROWID;
