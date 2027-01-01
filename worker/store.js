// worker/store.js: every game query. Turns rows into the state shape shared/rules.js works on,
// and back. Nothing here decides a rule.
import * as rules from "../shared/rules.js";

/**
 * Loads one player, or null.
 * @returns {{ row, state, seenProgress, blowOuts } | null} state is as of the last save, so run it
 *   through the rules before showing it.
 */
export async function loadPlayer(db, id, now) {
  const today = rules.dayStart(now);
  const [players, progress, fills, used, blowOuts] = await db.batch([
    db.prepare(
      `SELECT p.*, EXISTS (SELECT 1 FROM lamp_fills WHERE player_id = p.id) AS has_lit
       FROM players p WHERE p.id = ?1`,
    ).bind(id),
    db.prepare("SELECT * FROM activity_progress WHERE player_id = ?1").bind(id),
    // Today's flasks, plus any that ended since the last save and still has training to credit.
    db.prepare(
      `SELECT f.* FROM lamp_fills f JOIN players p ON p.id = f.player_id
       WHERE f.player_id = ?1 AND f.ends_at >= MIN(?2, p.settled_at)`,
    ).bind(id, today),
    db.prepare("SELECT COUNT(*) AS n FROM lamp_fills WHERE blown_out_by = ?1 AND ends_at >= ?2")
      .bind(id, today),
    // Not yet seen by this player, for the recap.
    db.prepare(
      `SELECT l.at, l.detail, a.id AS actor_id, a.name AS actor_name
       FROM dojo_log l JOIN players p ON p.id = l.target_id JOIN players a ON a.id = l.actor_id
       WHERE l.target_id = ?1 AND l.kind = 'blew_out' AND l.at > p.seen_at
       ORDER BY l.at`,
    ).bind(id),
  ]);
  const row = players.results[0];
  if (!row) return null;
  return {
    row,
    state: toState(row, progress.results, fills.results, used.results[0].n, now),
    seenProgress: Object.fromEntries(progress.results.map((p) => [p.activity_id, p.seen_progress])),
    blowOuts: blowOuts.results.map(({ at, detail, actor_id, actor_name }) => ({
      at, by: { id: actor_id, name: actor_name }, ...JSON.parse(detail),
    })),
  };
}

/** Everyone, for the list of who can be blown out. @returns {{ row, state }[]} */
export async function loadPlayers(db, now) {
  const today = rules.dayStart(now);
  const [players, progress, fills] = await db.batch([
    db.prepare("SELECT * FROM players ORDER BY name COLLATE NOCASE, id"),
    db.prepare("SELECT * FROM activity_progress"),
    // CROSS JOIN makes SQLite go player by player. Left to choose, it reads every flask ever used,
    // which would use up D1's free daily reads within months.
    db.prepare(
      `SELECT f.* FROM players p
       CROSS JOIN lamp_fills f ON f.player_id = p.id AND f.ends_at >= MIN(?1, p.settled_at)`,
    ).bind(today),
  ]);
  const progressOf = Map.groupBy(progress.results, (p) => p.player_id);
  const fillsOf = Map.groupBy(fills.results, (f) => f.player_id);
  return players.results.map((row) => ({
    row,
    state: toState(row, progressOf.get(row.id) ?? [], fillsOf.get(row.id) ?? [], 0, now),
  }));
}

function toState(row, progress, fills, blowOutsUsed, now) {
  const today = rules.dayStart(now);
  // At most one: lighting the lamp settles everything before it. If someone blew it out, ends_at is
  // that moment, so settle() credits exactly up to there.
  const unsettled = fills.find((f) => f.ends_at > row.settled_at);
  return {
    ...rules.createState(row.settled_at),
    list: listOf(row),
    listSince: row.activity_since,
    startedAt: row.started_at,
    finished: row.finished,
    progress: Object.fromEntries(progress.map((p) => [p.activity_id, p.progress])),
    lamp: unsettled
      ? {
        oilId: unsettled.oil_id,
        multiplier: unsettled.multiplier,
        litAt: unsettled.lit_at,
        burnsUntil: unsettled.ends_at,
      }
      : null,
    today: {
      day: rules.dayIndex(now),
      flasksUsed: fills.filter((f) => f.lit_at >= today).length,
      blowOutsUsed,
      blowOutsReceived: fills.filter((f) => f.cut_short === "blown_out" && f.ends_at >= today).length,
    },
  };
}

/** Leaves out any activity that was removed from the rules while it was on someone's list. */
function listOf(row) {
  const list = JSON.parse(row.list).filter(rules.isActivity);
  return list.length > 0 ? list : [rules.DEFAULT_ACTIVITY];
}

/**
 * Statements that save `after` over a player from loadPlayer. Run them in one db.batch(), which is
 * a transaction: if anyone saved this player in between, all of it is undone (see isStale).
 * @param seen true if the player is looking at the result, which clears their recap
 */
export function saveStatements(db, player, after, { now, seen = false }) {
  const { row, state: before, seenProgress } = player;
  const statements = [
    db.prepare(
      `UPDATE players SET rev = CASE WHEN rev = ?2 THEN rev + 1 ELSE 0 END,
         activity_id = ?3, list = ?4, activity_since = ?5, started_at = ?6, finished = ?7,
         settled_at = ?8, seen_at = ?9
       WHERE id = ?1`,
    ).bind(
      row.id, row.rev, after.list[0], JSON.stringify(after.list), after.listSince, after.startedAt, after.finished,
      after.settledAt, seen ? now : row.seen_at,
    ),
  ];

  for (const [activityId, progress] of Object.entries(after.progress)) {
    const seenNow = seen ? progress : seenProgress[activityId] ?? 0;
    if (progress === before.progress[activityId] && seenNow === seenProgress[activityId]) continue;
    statements.push(db.prepare(
      `INSERT INTO activity_progress (player_id, activity_id, progress, seen_progress)
       VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (player_id, activity_id)
       DO UPDATE SET progress = excluded.progress, seen_progress = excluded.seen_progress`,
    ).bind(row.id, activityId, progress, seenNow));
  }

  if (after.lamp && after.lamp.litAt !== before.lamp?.litAt) {
    if (before.lamp) {
      // Does nothing if it had already run dry.
      statements.push(db.prepare(
        `UPDATE lamp_fills SET ends_at = ?3, cut_short = 'refilled'
         WHERE player_id = ?1 AND lit_at = ?2 AND ends_at > ?3`,
      ).bind(row.id, before.lamp.litAt, now));
    }
    const { litAt, burnsUntil, oilId, multiplier } = after.lamp;
    statements.push(db.prepare(
      `INSERT INTO lamp_fills (player_id, lit_at, ends_at, oil_id, multiplier)
       VALUES (?1, ?2, ?3, ?4, ?5)`,
    ).bind(row.id, litAt, burnsUntil, oilId, multiplier));
  }

  const rank = rules.rankOf(after);
  if (rank.id !== rules.rankOf(before).id) {
    statements.push(logStatement(db, { at: now, kind: "ranked_up", actorId: row.id, detail: { rankId: rank.id } }));
  }
  return statements;
}

/** Puts out another player's lamp. Undoes the whole batch if it changed since it was read. */
export function blowOutStatement(db, { targetId, lamp, blowerId, now }) {
  return db.prepare(
    `UPDATE lamp_fills SET ends_at = CASE WHEN ends_at = ?3 THEN ?4 ELSE 0 END,
       cut_short = 'blown_out', blown_out_by = ?5
     WHERE player_id = ?1 AND lit_at = ?2`,
  ).bind(targetId, lamp.litAt, lamp.burnsUntil, now, blowerId);
}

/** True if a batch was undone because someone else saved first. Reload and try again. */
export function isStale(error) {
  return /stale_rev|stale_lamp/.test(String(error?.message));
}

export function logStatement(db, { at, kind, actorId, targetId = null, detail = {} }) {
  return db.prepare("INSERT INTO dojo_log (at, kind, actor_id, target_id, detail) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(at, kind, actorId, targetId, JSON.stringify(detail));
}

/** Newest first. Pass the last entry's id as `before` for the next page. */
export async function readLog(db, { before, limit }) {
  const { results } = await db.prepare(
    `SELECT l.id, l.at, l.kind, l.detail,
       a.id AS actor_id, a.name AS actor_name, t.id AS target_id, t.name AS target_name
     FROM dojo_log l JOIN players a ON a.id = l.actor_id LEFT JOIN players t ON t.id = l.target_id
     WHERE l.id < ?1 ORDER BY l.id DESC LIMIT ?2`,
  ).bind(before ?? Number.MAX_SAFE_INTEGER, limit).all();
  return results.map((r) => ({
    id: r.id,
    at: r.at,
    kind: r.kind,
    actor: { id: r.actor_id, name: r.actor_name },
    target: r.target_id && { id: r.target_id, name: r.target_name },
    ...JSON.parse(r.detail),
  }));
}

/** Creates the player if they're new, and keeps their display name current. Returns whether they're new. */
export async function savePlayer(db, { id, kind, name }, now) {
  const fresh = rules.createState(now);
  const [added] = await db.batch([
    db.prepare(
      `INSERT INTO players
         (id, kind, name, activity_id, list, activity_since, started_at, settled_at, seen_at, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?6, ?6, ?6) ON CONFLICT (id) DO NOTHING`,
    ).bind(id, kind, name, fresh.list[0], JSON.stringify(fresh.list), now),
    // changes() is 1 only if the insert above added someone.
    db.prepare("INSERT INTO dojo_log (at, kind, actor_id) SELECT ?2, 'joined', ?1 WHERE changes() = 1")
      .bind(id, now),
    db.prepare("UPDATE players SET name = ?2 WHERE id = ?1 AND name <> ?2").bind(id, name),
  ]);
  return added.meta.changes > 0;
}

export async function findPlayer(db, id) {
  return db.prepare("SELECT id, kind, name, dm_alerts FROM players WHERE id = ?1").bind(id).first();
}

export async function setAlerts(db, id, on) {
  await db.prepare("UPDATE players SET dm_alerts = ?2 WHERE id = ?1").bind(id, on ? 1 : 0).run();
}
