// worker/store.js: every game query. Turns rows into the state shape shared/rules.js works on,
// and back. Nothing here decides a rule.
import * as rules from "../shared/rules.js";

// Before 0003_oil.sql, oil came in flasks, and the first one of a day counted double. Whoever hasn't
// been saved since then keeps the oil they had and everything it earned. This, OLD_LAMP and lamp_fills
// can go once the database has been reset.
function takeOver(row, now) {
  const { until = 0, times = 1 } = JSON.parse(row.old_lamp ?? "{}");
  const hours = Math.max(0, Math.min(until, now) - row.settled_at) / rules.HOUR;
  return { oilUntil: until, extra: Math.max(0, times * 100 - rules.PROGRESSION.BASE_PER_HOUR) * hours };
}
const OLD_LAMP = `CASE WHEN p.oil_until IS NULL THEN (
  SELECT json_object('until', ends_at, 'times', multiplier) FROM lamp_fills WHERE player_id = p.id ORDER BY ends_at DESC LIMIT 1
) END AS old_lamp`;

/**
 * Loads one player, or null.
 * @returns {{ row, state, savedProgress, seenProgress, seenShop, lampNews, isNewRoad } | null} state is as of the last
 *   save, so run it through the rules before showing it. isNewRoad: everybody has started over, and the page hasn't told this player yet
 */
export async function loadPlayer(db, id, now) {
  const [players, progress, news] = await db.batch([
    db.prepare(`SELECT p.*, ${OLD_LAMP} FROM players p WHERE p.id = ?1`).bind(id),
    db.prepare("SELECT * FROM activity_progress WHERE player_id = ?1").bind(id),
    // What others did at this player's that they haven't seen yet, for the recap.
    db.prepare(
      `SELECT l.at, l.kind, l.detail, a.id AS actor_id, a.name AS actor_name
       FROM dojo_log l JOIN players p ON p.id = l.target_id JOIN players a ON a.id = l.actor_id
       WHERE l.target_id = ?1 AND l.kind IN ('drained', 'helped', 'visited', 'umbrella', 'head', 'sparred') AND l.at > p.seen_at
       ORDER BY l.at, l.id`,
    ).bind(id),
  ]);
  const row = players.results[0];
  if (!row) return null;
  const state = toState(row, progress.results, now), more = JSON.parse(row.more), since = rules.seasonStart(now);
  const startsOver = state.season < rules.seasonOf(now); // then nothing from before counts as seen
  return {
    row,
    state,
    isNewRoad: beganAgain(row, now) && !more.sawRoad,
    savedProgress: Object.fromEntries(progress.results.map((p) => [p.activity_id, p.progress])),
    seenProgress: startsOver ? {} : Object.fromEntries(progress.results.map((p) => [p.activity_id, p.seen_progress])),
    seenShop: { earned: 0, guests: 0, ...(startsOver ? {} : more.seenShop) },
    lampNews: news.results.filter(({ at }) => at >= since).map(({ at, kind, detail, actor_id, actor_name }) => ({
      at, kind, by: { id: actor_id, name: actor_name }, ...JSON.parse(detail),
    })),
  };
}

/** Everyone, for the list of who's in the dojo. @returns {{ row, state }[]} */
export async function loadPlayers(db, now) {
  const [players, progress] = await db.batch([
    db.prepare(`SELECT p.*, ${OLD_LAMP} FROM players p ORDER BY p.name COLLATE NOCASE, p.id`),
    db.prepare("SELECT * FROM activity_progress"),
  ]);
  const progressOf = Map.groupBy(progress.results, (p) => p.player_id);
  return players.results.map((row) => ({ row, state: toState(row, progressOf.get(row.id) ?? [], now) }));
}

/** A number of their own for everybody, for what's drawn by lot. */
const seedOf = (id) => [...id].reduce((sum, letter) => (Math.imul(sum, 31) + letter.charCodeAt(0)) >>> 0, 7);

function toState(row, rows, now) {
  const list = listOf(row);
  const progress = Object.fromEntries(rows.map((p) => [p.activity_id, p.progress]));
  const { oilUntil, extra } = row.oil_until === null ? takeOver(row, now) : { oilUntil: row.oil_until, extra: 0 };
  if (extra > 0) progress[list[0]] = (progress[list[0]] ?? 0) + extra;
  const fresh = rules.createState(row.settled_at);
  const more = JSON.parse(row.more);
  return {
    ...fresh,
    season: more.season ?? rules.seasonOf(row.created_at),
    list,
    listSince: row.activity_since,
    startedAt: row.started_at,
    finished: row.finished,
    progress,
    oilUntil,
    today: { at: row.counted_at, pouredMs: row.poured_ms, drains: row.drains, umbrellas: more.umbrellas ?? 0, rounds: more.rounds ?? {} },
    lastSeenAt: more.lastSeenAt ?? fresh.lastSeenAt,
    shop: { ...fresh.shop, ...more.shop },
    cans: more.cans ?? fresh.cans,
    things: more.things ?? fresh.things,
    outside: more.outside ?? null,
    skin: more.skin ?? null,
    kata: { ...fresh.kata, ...more.kata },
    favors: { ...fresh.favors, ...more.favors },
    mind: { ...fresh.mind, ...more.mind },
    serve: { ...fresh.serve, ...more.serve },
    cards: { ...fresh.cards, ...more.cards },
    seed: seedOf(row.id),
    movedAt: more.movedAt ?? row.activity_since,
  };
}

/** Whether the reset was somewhere in the middle of this player's time here. Somebody who never came by has nothing to start over. */
const beganAgain = (row, now) => rules.seasonOf(now) > rules.seasonOf(row.created_at) && row.seen_at !== row.created_at;

/** What somebody had the moment before the reset. */
function rehearsalOf(state) {
  const { progress, shop, kata, things } = rules.settle(state, rules.SEASON.STARTS_AT - 1);
  return { progress, shop, kata, things };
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
 * @param told "page" or "discord", if they have just been told there that everybody has begun again. The page shows the story even if
 *   Discord was first, and not the other way around
 */
export function saveStatements(db, player, after, { now, seen = false, told = null }) {
  const { row, state: before, seenProgress, seenShop } = player;
  const { earned, guests } = after.shop;
  // The reset, see SEASON in the rules. What was before is kept, should anybody ever want it back.
  const startsOver = after.season !== before.season;
  const savedProgress = startsOver ? {} : player.savedProgress;
  const old = JSON.parse(row.more);
  const more = {
    ...old, ...(startsOver && { rehearsal: rehearsalOf(before) }), season: after.season, sawRoad: old.sawRoad || told === "page", heardRoad: old.heardRoad || told !== null, lastSeenAt: after.lastSeenAt, shop: after.shop, outside: after.outside, movedAt: after.movedAt, skin: after.skin,
    cans: after.cans, things: after.things, kata: after.kata, mind: after.mind, serve: after.serve, cards: after.cards, favors: after.favors,
    umbrellas: after.today.umbrellas, rounds: after.today.rounds, seenShop: seen ? { earned, guests } : seenShop,
  };
  const statements = [
    db.prepare(
      `UPDATE players SET rev = CASE WHEN rev = ?2 THEN rev + 1 ELSE 0 END,
         activity_id = ?3, list = ?4, activity_since = ?5, started_at = ?6, finished = ?7,
         settled_at = ?8, seen_at = ?9, oil_until = ?10, counted_at = ?11, poured_ms = ?12, drains = ?13,
         more = ?14
       WHERE id = ?1`,
    ).bind(
      row.id, row.rev, after.list[0], JSON.stringify(after.list), after.listSince, after.startedAt, after.finished,
      after.settledAt, seen ? now : row.seen_at,
      after.oilUntil, after.today.at, after.today.pouredMs, after.today.drains,
      JSON.stringify(more),
    ),
  ];

  if (startsOver) statements.push(db.prepare("DELETE FROM activity_progress WHERE player_id = ?1").bind(row.id));
  for (const [activityId, progress] of Object.entries(after.progress)) {
    const seenNow = seen ? progress : seenProgress[activityId] ?? 0;
    if (progress === savedProgress[activityId] && seenNow === seenProgress[activityId]) continue;
    statements.push(db.prepare(
      `INSERT INTO activity_progress (player_id, activity_id, progress, seen_progress)
       VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (player_id, activity_id)
       DO UPDATE SET progress = excluded.progress, seen_progress = excluded.seen_progress`,
    ).bind(row.id, activityId, progress, seenNow));
  }

  const rank = rules.rankOf(after);
  if (!startsOver && rank.id !== rules.rankOf(before).id) {
    statements.push(logStatement(db, { at: now, kind: "ranked_up", actorId: row.id, detail: { rankId: rank.id, skin: after.skin } }));
  }
  return statements;
}

/**
 * For the same batch as a purchase: undoes all of it, as a stale save does, if somebody else took that can meanwhile. Then it starts
 * over and finds the can gone.
 */
export const canStillThere = (db, { playerId, place, day, slot }) => db.prepare(
  `UPDATE players SET rev = 0 WHERE id = ?1 AND EXISTS (
     SELECT 1 FROM players o, json_each(o.more, '$.cans.' || ?2) c WHERE o.id <> ?1 AND json_extract(o.more, '$.cans.day') = ?3 AND c.value = ?4)`,
).bind(playerId, place, day, slot);

/** True if a batch was undone because someone else saved first. Reload and try again. */
export function isStale(error) {
  return /stale_rev/.test(String(error?.message));
}

export function logStatement(db, { at, kind, actorId, targetId = null, detail = {} }) {
  return db.prepare("INSERT INTO dojo_log (at, kind, actor_id, target_id, detail) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(at, kind, actorId, targetId, JSON.stringify(detail));
}

/** Writes down that somebody came by, unless they already did since then. */
export const logVisit = (db, { at, since, actorId, targetId, isOpen }) => db.prepare(
  `INSERT INTO dojo_log (at, kind, actor_id, target_id, detail) SELECT ?1, 'visited', ?2, ?3, ?4
   WHERE NOT EXISTS (SELECT 1 FROM dojo_log WHERE target_id = ?3 AND at > ?5 AND actor_id = ?2 AND kind = 'visited')`,
).bind(at, actorId, targetId, JSON.stringify({ isOpen, message: "" }), since).run();

/**
 * Newest first. Pass the last entry's id as `before` for the next page.
 * @param notesOf only the notes by this player's lamp: what was done to it, without what's been read a while ago. Without
 *   it, everything
 */
export async function readLog(db, { before, limit, notesOf: { targetId, now } = {} }) {
  const { results } = await db.prepare(
    `SELECT l.id, l.at, l.kind, l.detail,
       a.id AS actor_id, a.name AS actor_name, t.id AS target_id, t.name AS target_name
     FROM dojo_log l JOIN players a ON a.id = l.actor_id LEFT JOIN players t ON t.id = l.target_id
     WHERE l.id < ?1 ${targetId
    ? `AND l.target_id = ?3 AND l.at > ?4 AND COALESCE(json_extract(l.detail, '$.readAt'), ?6) > ?5 ORDER BY l.at DESC, l.id DESC`
    : "ORDER BY l.id DESC"} LIMIT ?2`,
  ).bind(
    before ?? Number.MAX_SAFE_INTEGER, limit,
    ...(targetId ? [targetId, Math.max(now - rules.NOTES.KEPT_MS, rules.seasonStart(now) - 1), now - rules.NOTES.READ_KEPT_MS, now] : []),
  ).all();
  return results.map((r) => ({
    id: r.id,
    at: r.at,
    kind: r.kind,
    actor: { id: r.actor_id, name: r.actor_name },
    target: r.target_id && { id: r.target_id, name: r.target_name },
    ...JSON.parse(r.detail),
  }));
}

/** Every bout that was written down since then, the newest first. See standings() in shared/kata.js. */
export async function readBouts(db, since) {
  const { results } = await db.prepare(
    `SELECT l.at, json_extract(l.detail, '$.isWon') AS won, a.id AS actor_id, a.name AS actor_name, t.id AS target_id, t.name AS target_name
     FROM players t JOIN dojo_log l ON l.target_id = t.id AND l.at > ?1 AND l.kind = 'sparred' JOIN players a ON a.id = l.actor_id
     ORDER BY l.at DESC, l.id DESC`,
  ).bind(since).all();
  return results.map((r) => ({ at: r.at, isWon: r.won === 1, actor: { id: r.actor_id, name: r.actor_name }, target: { id: r.target_id, name: r.target_name } }));
}

/** The notes by a player's lamp have been read, up to this one. */
export const markNotesRead = (db, { targetId, upTo, now }) => db.prepare(
  `UPDATE dojo_log SET detail = json_set(detail, '$.readAt', ?1)
   WHERE target_id = ?2 AND at > ?4 AND id <= ?3 AND json_extract(detail, '$.readAt') IS NULL`,
).bind(now, targetId, upTo, now - rules.NOTES.KEPT_MS).run();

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

/** Whether everybody has begun again, and nobody has told this player yet, neither the page nor the bot. */
export async function isStillToHear(db, id, now) {
  if (rules.seasonOf(now) === 0) return false;
  const row = await db.prepare("SELECT created_at, seen_at, more FROM players WHERE id = ?1").bind(id).first();
  const { sawRoad, heardRoad } = JSON.parse(row.more);
  return beganAgain(row, now) && !sawRoad && !heardRoad;
}

export async function setAlerts(db, id, on) {
  await db.prepare("UPDATE players SET dm_alerts = ?2 WHERE id = ?1").bind(id, on ? 1 : 0).run();
}
