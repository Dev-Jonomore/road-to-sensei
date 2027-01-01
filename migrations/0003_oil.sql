-- The light stays on, and the oil runs out. Only adds columns, so the version of the game before this
-- one keeps working on the same database. That one has its oil in lamp_fills.
ALTER TABLE players ADD COLUMN oil_until INTEGER; -- when the oil runs out. NULL until this version first saves the player
-- Counters for the day that counted_at is in. On any other day they're 0.
ALTER TABLE players ADD COLUMN counted_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN poured_ms INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN drains INTEGER NOT NULL DEFAULT 0;
