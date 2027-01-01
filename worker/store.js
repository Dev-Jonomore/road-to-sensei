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
  const [players, progress, sticks, used, blowOuts] = await db.batch([
    db.prepare("SELECT * FROM players WHERE id = ?1").bind(id),
    db.prepare("SELECT * FROM activity_progress WHERE player_id = ?1").bind(id),
    // Today's sticks, plus any that ended since the last save and still has training to credit.
    db.prepare(
      `SELECT s.* FROM incense_sticks s JOIN players p ON p.id = s.player_id
       WHERE s.player_id = ?1 AND s.ends_at >= MIN(?2, p.settled_at)`,
    ).bind(id, today),
    db.prepare("SELECT COUNT(*) AS n FROM incense_sticks WHERE blown_out_by = ?1 AND ends_at >= ?2")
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
    state: toState(row, progress.results, sticks.results, used.results[0].n, now),
    seenProgress: Object.fromEntries(progress.results.map((p) => [p.activity_id, p.seen_progress])),
    blowOuts: blowOuts.results.map(({ at, detail, actor_id, actor_name }) => ({
      at, by: { id: actor_id, name: actor_name }, ...JSON.parse(detail),
    })),
  };
}

/** Everyone, for the list of who can be blown out. @returns {{ row, state }[]} */
export async function loadPlayers(db, now) {
  const today = rules.dayStart(now);
  const [players, progress, sticks] = await db.batch([
    db.prepare("SELECT * FROM players ORDER BY name COLLATE NOCASE, id"),
    db.prepare("SELECT * FROM activity_progress"),
    // CROSS JOIN makes SQLite go player by player. Left to choose, it reads every stick ever lit,
    // which would use up D1's free daily reads within months.
    db.prepare(
      `SELECT s.* FROM players p
       CROSS JOIN incense_sticks s ON s.player_id = p.id AND s.ends_at >= MIN(?1, p.settled_at)`,
    ).bind(today),
  ]);
  const progressOf = Map.groupBy(progress.results, (p) => p.player_id);
  const sticksOf = Map.groupBy(sticks.results, (s) => s.player_id);
  return players.results.map((row) => ({
    row,
    state: toState(row, progressOf.get(row.id) ?? [], sticksOf.get(row.id) ?? [], 0, now),
  }));
}

function toState(row, progress, sticks, blowOutsUsed, now) {
  const today = rules.dayStart(now);
  // At most one: lighting a stick settles everything before it. If someone blew it out, ends_at is
  // that moment, so settle() credits exactly up to there.
  const unsettled = sticks.find((s) => s.ends_at > row.settled_at);
  return {
    ...rules.createState(row.settled_at),
    // Falls back if an activity was removed from the rules while someone was training it.
    activityId: rules.isActivity(row.activity_id) ? row.activity_id : rules.DEFAULT_ACTIVITY,
    activitySince: row.activity_since,
    progress: Object.fromEntries(progress.map((p) => [p.activity_id, p.progress])),
    stick: unsettled
      ? {
        tierId: unsettled.tier_id,
        multiplier: unsettled.multiplier,
        litAt: unsettled.lit_at,
        burnsUntil: unsettled.ends_at,
      }
      : null,
    today: {
      day: rules.dayIndex(now),
      sticksLit: sticks.filter((s) => s.lit_at >= today).length,
      blowOutsUsed,
      blowOutsReceived: sticks.filter((s) => s.cut_short === "blown_out" && s.ends_at >= today).length,
    },
  };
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
         activity_id = ?3, activity_since = ?4, settled_at = ?5, seen_at = ?6
       WHERE id = ?1`,
    ).bind(row.id, row.rev, after.activityId, after.activitySince, after.settledAt, seen ? now : row.seen_at),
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

  if (after.stick && after.stick.litAt !== before.stick?.litAt) {
    if (before.stick) {
      // Does nothing if it had already burned out.
      statements.push(db.prepare(
        `UPDATE incense_sticks SET ends_at = ?3, cut_short = 'replaced'
         WHERE player_id = ?1 AND lit_at = ?2 AND ends_at > ?3`,
      ).bind(row.id, before.stick.litAt, now));
    }
    const { litAt, burnsUntil, tierId, multiplier } = after.stick;
    statements.push(db.prepare(
      `INSERT INTO incense_sticks (player_id, lit_at, ends_at, tier_id, multiplier)
       VALUES (?1, ?2, ?3, ?4, ?5)`,
    ).bind(row.id, litAt, burnsUntil, tierId, multiplier));
  }

  const rank = rules.rankOf(after);
  if (rank.id !== rules.rankOf(before).id) {
    statements.push(logStatement(db, { at: now, kind: "ranked_up", actorId: row.id, detail: { rankId: rank.id } }));
  }
  return statements;
}

/** Ends another player's stick. Undoes the whole batch if the stick changed since it was read. */
export function blowOutStatement(db, { targetId, stick, blowerId, now }) {
  return db.prepare(
    `UPDATE incense_sticks SET ends_at = CASE WHEN ends_at = ?3 THEN ?4 ELSE 0 END,
       cut_short = 'blown_out', blown_out_by = ?5
     WHERE player_id = ?1 AND lit_at = ?2`,
  ).bind(targetId, stick.litAt, stick.burnsUntil, now, blowerId);
}

/** True if a batch was undone because someone else saved first. Reload and try again. */
export function isStale(error) {
  return /stale_rev|stale_stick/.test(String(error?.message));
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

/** Creates the player if they're new, and keeps their display name current. */
export async function savePlayer(db, { id, kind, name }, now) {
  const fresh = rules.createState(now);
  await db.batch([
    db.prepare(
      `INSERT INTO players (id, kind, name, activity_id, activity_since, settled_at, seen_at, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?5, ?5) ON CONFLICT (id) DO NOTHING`,
    ).bind(id, kind, name, fresh.activityId, now),
    // changes() is 1 only if the insert above added someone.
    db.prepare("INSERT INTO dojo_log (at, kind, actor_id) SELECT ?2, 'joined', ?1 WHERE changes() = 1")
      .bind(id, now),
    db.prepare("UPDATE players SET name = ?2 WHERE id = ?1 AND name <> ?2").bind(id, name),
  ]);
}

export async function findPlayer(db, id) {
  return db.prepare("SELECT id, kind, name, dm_alerts FROM players WHERE id = ?1").bind(id).first();
}

export async function setAlerts(db, id, on) {
  await db.prepare("UPDATE players SET dm_alerts = ?2 WHERE id = ?1").bind(id, on ? 1 : 0).run();
}
