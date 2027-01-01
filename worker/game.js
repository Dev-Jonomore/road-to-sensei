// worker/game.js: everything a player can do. The API and the Discord bot both call these, so the
// two can't behave differently. The server's clock is the only one used.
import * as rules from "../shared/rules.js";
import { GameError, badRequest, refusal } from "./errors.js";
import {
  blowOutStatement, isStale, loadPlayer, loadPlayers, logStatement, readLog, saveStatements,
} from "./store.js";
import { alertBlownOut } from "./discord/rest.js";

const MAX_ATTEMPTS = 5;
export const LOG_PAGE_SIZE = 20;

/** Current state without saving anything. Leaves the recap unread. */
export async function getState(env, playerId) {
  const now = Date.now();
  const player = await loadPlayer(env.DB, playerId, now);
  if (!player) throw unknownPlayer();
  return snapshot(env, player, rules.settle(player.state, now), now);
}

/**
 * Saves training up to now, and applies any changes the page made to the list while offline.
 * @param options.reported what the page thinks it earned. Checked, never used.
 * @param options.seen true if the player is looking at the result, which clears their recap
 */
export async function sync(env, playerId, { changes = [], reported = null, seen = false } = {}) {
  const result = await update(env, playerId, (player, now) => ({
    state: rules.replayChanges(player.state, changes, now), seen,
  }));
  const actual = result.state.progress;
  const corrected = Object.entries(reported ?? {})
    .some(([id, claimed]) => Math.abs(claimed - (actual[id] ?? 0)) > rules.SYNC.TOLERANCE);
  return { ...result, corrected };
}

/** Starts this activity now, and keeps the rest of the list after it. */
export async function switchActivity(env, playerId, activityId, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const result = rules.setActivity(player.state, activityId, now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen };
  });
}

/** @param change works out the new list from the current one, such as (list) => [...list, "tea_ceremony"] */
export async function changeList(env, playerId, change, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const current = rules.settle(player.state, now).list;
    const result = rules.setList(player.state, change(current), now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen };
  });
}

/**
 * Fills the lamp with the best oil the player has unlocked, and lights it.
 * @param options.refill litAt of the lamp as it is now, to refill it while it's still burning.
 *   Naming it means a repeated request can't use up a second flask.
 */
export async function lightLamp(env, playerId, { refill = null, seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const current = rules.settle(player.state, now);
    if (refill !== null && current.lamp?.litAt !== refill) throw refusal("LAMP_CHANGED", now);
    const oilId = rules.unlockedOils(current).at(-1).id;
    const result = rules.lightLamp(current, oilId, now, { refill: refill !== null });
    if (!result.ok) throw refusal(result.code, now, current.lamp);
    return { state: result.state, seen };
  });
}

/** Blows out someone's lamp. Both players are checked and saved in one transaction. */
export async function blowOut(env, ctx, playerId, targetId, { message = "", seen = false } = {}) {
  if (targetId === playerId) throw badRequest("That's your own lamp.");
  let target;
  const result = await update(env, playerId, async (player, now) => {
    target = await loadPlayer(env.DB, targetId, now);
    if (!target) throw unknownPlayer();
    const outcome = rules.blowOut(player.state, target.state, now);
    if (!outcome.ok) throw refusal(outcome.code, now, outcome.target.lamp);
    const hit = {
      targetId,
      targetName: target.row.name,
      forfeitedMs: outcome.forfeitedMs,
      activityId: outcome.target.list[0],
      message,
    };
    return {
      state: outcome.attacker,
      seen,
      also: [
        blowOutStatement(env.DB, { targetId, lamp: target.state.lamp, blowerId: playerId, now }),
        logStatement(env.DB, {
          at: now, kind: "blew_out", actorId: playerId, targetId,
          detail: { forfeitedMs: hit.forfeitedMs, activityId: hit.activityId, message },
        }),
      ],
      extra: { hit },
    };
  });
  // Happens after the answer is sent, so a Discord hiccup can't fail the action itself.
  ctx.waitUntil(alertBlownOut(env, target.row, result.player.name, result.hit));
  return result;
}

/** Everyone else in the dojo, highest level first, with what's needed to tell who can be blown out. */
export async function listPlayers(env, viewerId) {
  const now = Date.now();
  const players = (await loadPlayers(env.DB, now)).filter(({ row }) => row.id !== viewerId);
  return {
    serverTime: now,
    players: players.map(({ row, state }) => {
      const s = rules.settle(state, now);
      return {
        id: row.id,
        name: row.name,
        level: rules.levelOf(s),
        rank: rules.rankOf(s).name,
        activityId: s.list[0],
        asleep: rules.isAsleep(s),
        // The two parts of state that rules.shieldOf() reads, so the page can keep it current.
        lamp: s.lamp,
        today: { day: s.today.day, blowOutsReceived: s.today.blowOutsReceived },
        shield: rules.shieldOf(s, now),
        safeUntil: s.lamp && rules.safeUntil(s.lamp),
      };
    }).sort((a, b) => b.level - a.level),
  };
}

/** The shared dojo log, newest first. */
export async function getLog(env, { before, limit = LOG_PAGE_SIZE } = {}) {
  const entries = await readLog(env.DB, { before, limit: limit + 1 });
  const more = entries.length > limit;
  const page = entries.slice(0, limit);
  return { entries: page, nextBefore: more ? page.at(-1).id : null };
}

/**
 * Loads a player, applies `change`, and saves. If another request saved first, the database undoes
 * the whole batch and this starts over from fresh state with a fresh clock reading.
 * @param change (player, now) => { state, seen?, also?: D1 statements, extra?: response fields }
 */
async function update(env, playerId, change) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const now = Date.now();
    const player = await loadPlayer(env.DB, playerId, now);
    if (!player) throw unknownPlayer();
    const { state, seen = false, also = [], extra = {} } = await change(player, now);
    try {
      await env.DB.batch([...saveStatements(env.DB, player, state, { now, seen }), ...also]);
      return { ...snapshot(env, player, state, now), ...extra };
    } catch (error) {
      if (!isStale(error)) throw error;
    }
  }
  throw new GameError(503, "BUSY", "The dojo is busy. Try again in a moment.");
}

/** What the page, the bot and bot players all get back. */
function snapshot(env, player, state, now) {
  const { row, seenProgress, blowOuts } = player;
  const gained = Object.entries(state.progress).map(([id, n]) => [id, n - (seenProgress[id] ?? 0)]);
  return {
    version: env.VERSION.id, // an open page reloads itself when this changes
    serverTime: now,
    player: { id: row.id, name: row.name, isNew: !row.has_lit }, // new until the first lamp is lit
    state, // in the shape shared/rules.js works on
    summary: rules.describe(state, now), // the same, worked out for display
    recap: {
      since: row.seen_at,
      progress: Object.fromEntries(gained.filter(([, n]) => n > 0)),
      blowOuts,
    },
  };
}

const unknownPlayer = () => new GameError(404, "PLAYER_NOT_FOUND", "That player isn't in the dojo.");
