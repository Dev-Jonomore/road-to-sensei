// worker/store.js: every game query. Turns rows into the state shape shared/rules.js works on,
// and back. Nothing here decides a rule.
import * as rules from "../shared/rules.js";

// Players who haven't been saved since 0003_oil.sql still have their oil in lamp_fills.
const OLD_LAMP = "CASE WHEN p.oil_until IS NULL THEN (SELECT MAX(ends_at) FROM lamp_fills WHERE player_id = p.id) END AS old_lamp_until";

/**
 * Loads one player, or null.
 * @returns {{ row, state, seenProgress, lampNews } | null} state is as of the last save, so run it
 *   through the rules before showing it.
 */
export async function loadPlayer(db, id) {
  const [players, progress, news] = await db.batch([
    db.prepare(`SELECT p.*, ${OLD_LAMP} FROM players p WHERE p.id = ?1`).bind(id),
    db.prepare("SELECT * FROM activity_progress WHERE player_id = ?1").bind(id),
    // What others did to this player's lamp that they haven't seen yet, for the recap.
    db.prepare(
      `SELECT l.at, l.kind, l.detail, a.id AS actor_id, a.name AS actor_name
       FROM dojo_log l JOIN players p ON p.id = l.target_id JOIN players a ON a.id = l.actor_id
       WHERE l.target_id = ?1 AND l.kind IN ('drained', 'helped') AND l.at > p.seen_at
       ORDER BY l.at, l.id`,
    ).bind(id),
  ]);
  const row = players.results[0];
  if (!row) return null;
  return {
    row,
    state: toState(row, progress.results),
    seenProgress: Object.fromEntries(progress.results.map((p) => [p.activity_id, p.seen_progress])),
    lampNews: news.results.map(({ at, kind, detail, actor_id, actor_name }) => ({
      at, kind, by: { id: actor_id, name: actor_name }, ...JSON.parse(detail),
    })),
  };
}

/** Everyone, for the list of who's in the dojo. @returns {{ row, state }[]} */
export async function loadPlayers(db) {
  const [players, progress] = await db.batch([
    db.prepare(`SELECT p.*, ${OLD_LAMP} FROM players p ORDER BY p.name COLLATE NOCASE, p.id`),
    db.prepare("SELECT * FROM activity_progress"),
  ]);
  const progressOf = Map.groupBy(progress.results, (p) => p.player_id);
  return players.results.map((row) => ({ row, state: toState(row, progressOf.get(row.id) ?? []) }));
}

function toState(row, progress) {
  return {
    ...rules.createState(row.settled_at),
    list: listOf(row),
    listSince: row.activity_since,
    startedAt: row.started_at,
    finished: row.finished,
    progress: Object.fromEntries(progress.map((p) => [p.activity_id, p.progress])),
    oilUntil: row.oil_until ?? row.old_lamp_until ?? 0,
    today: { at: row.counted_at, pouredMs: row.poured_ms, drains: row.drains },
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
         settled_at = ?8, seen_at = ?9, oil_until = ?10, counted_at = ?11, poured_ms = ?12, drains = ?13
       WHERE id = ?1`,
    ).bind(
      row.id, row.rev, after.list[0], JSON.stringify(after.list), after.listSince, after.startedAt, after.finished,
      after.settledAt, seen ? now : row.seen_at,
      after.oilUntil, after.today.at, after.today.pouredMs, after.today.drains,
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

  const rank = rules.rankOf(after);
  if (rank.id !== rules.rankOf(before).id) {
    statements.push(logStatement(db, { at: now, kind: "ranked_up", actorId: row.id, detail: { rankId: rank.id } }));
  }
  return statements;
}

/** True if a batch was undone because someone else saved first. Reload and try again. */
export function isStale(error) {
  return /stale_rev/.test(String(error?.message));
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
         (id, kind, name, activity_id, list, activity_since, started_at, settled_at, seen_at, created_at, oil_until)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?6, ?6, ?6, ?7) ON CONFLICT (id) DO NOTHING`,
    ).bind(id, kind, name, fresh.list[0], JSON.stringify(fresh.list), now, fresh.oilUntil),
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
