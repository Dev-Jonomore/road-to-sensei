-- The tea shop. Only adds a column, so the version of the game before this one keeps working on the
-- same database.
-- Everything about a player that's only ever read together with them goes in here as JSON: their shop
-- for now. So the next thing of that kind needs no migration. loadPlayer() fills in what's missing.
ALTER TABLE players ADD COLUMN more TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(more));
