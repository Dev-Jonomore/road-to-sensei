-- Phase 1 schema. Times are server epoch milliseconds. Discord IDs are TEXT because they are too
-- big for a JavaScript number. Activity, oil and rank ids come from shared/rules.js, so adding
-- one there needs no migration.

CREATE TABLE players (
  id             TEXT PRIMARY KEY,                -- Discord user ID. This is the account.
  kind           TEXT NOT NULL CHECK (kind IN ('human', 'bot')), -- same rules; bots can't get DMs
  name           TEXT NOT NULL,                   -- for display only, never for auth
  activity_id    TEXT NOT NULL,
  activity_since INTEGER NOT NULL,
  settled_at     INTEGER NOT NULL,                -- training is credited up to here
  seen_at        INTEGER NOT NULL,                -- the recap covers everything after this
  dm_alerts      INTEGER NOT NULL DEFAULT 0 CHECK (dm_alerts IN (0, 1)),
  created_at     INTEGER NOT NULL,
  rev            INTEGER NOT NULL DEFAULT 1,      -- +1 on every save
  -- A save based on an old rev sets rev to 0, which breaks this rule and undoes the whole save.
  CONSTRAINT stale_rev CHECK (rev > 0)
) STRICT;

CREATE TABLE keys (
  hash       TEXT PRIMARY KEY,                    -- SHA-256 of the key. The key is never stored.
  player_id  TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  nonce      TEXT NOT NULL,                       -- key = HMAC(KEY_SECRET, player id + nonce)
  issued_by  TEXT NOT NULL,                       -- Discord ID of whoever ran the command
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
) STRICT;
CREATE UNIQUE INDEX keys_one_live ON keys(player_id) WHERE revoked_at IS NULL;

CREATE TABLE activity_progress (
  player_id     TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  activity_id   TEXT NOT NULL,
  progress      REAL NOT NULL CHECK (progress >= 0),
  seen_progress REAL NOT NULL,                    -- progress when players.seen_at was set
  PRIMARY KEY (player_id, activity_id)
) STRICT, WITHOUT ROWID;

-- One row for each time a player filled and lit their lamp.
CREATE TABLE lamp_fills (
  player_id    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  lit_at       INTEGER NOT NULL,                  -- with player_id, identifies the fill
  ends_at      INTEGER NOT NULL,                  -- moves earlier if it is refilled or blown out
  oil_id       TEXT NOT NULL,
  multiplier   REAL NOT NULL,                     -- fixed when lit, so tuning never rewrites it
  cut_short    TEXT CHECK (cut_short IN ('refilled', 'blown_out')),
  blown_out_by TEXT REFERENCES players(id) ON DELETE SET NULL,
  PRIMARY KEY (player_id, lit_at),
  -- Blowing out a lamp that has changed since it was read sets ends_at to 0, which breaks this
  -- rule and undoes the whole action.
  CONSTRAINT stale_lamp CHECK (ends_at >= lit_at)
) STRICT, WITHOUT ROWID;
CREATE INDEX fills_by_end ON lamp_fills(player_id, ends_at);
CREATE INDEX fills_by_blower ON lamp_fills(blown_out_by, ends_at) WHERE blown_out_by IS NOT NULL;

CREATE TABLE dojo_log (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  at        INTEGER NOT NULL,
  kind      TEXT NOT NULL,                        -- 'joined', 'ranked_up' or 'blew_out'
  actor_id  TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  target_id TEXT REFERENCES players(id) ON DELETE CASCADE,
  detail    TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(detail))
) STRICT;
CREATE INDEX log_by_target ON dojo_log(target_id, at) WHERE target_id IS NOT NULL;
