-- The to-do list. Only adds columns, so the version of the game before this one keeps working on
-- the same database. That one reads activity_id, which always holds the first thing on the list.
ALTER TABLE players ADD COLUMN list TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(list)); -- activity ids, in order
ALTER TABLE players ADD COLUMN started_at INTEGER NOT NULL DEFAULT 0; -- when the first one's limit began to count
ALTER TABLE players ADD COLUMN finished INTEGER NOT NULL DEFAULT 0;   -- how many reached their limit since the last visit
UPDATE players SET list = json_array(activity_id), started_at = settled_at;
