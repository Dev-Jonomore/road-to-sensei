// worker/game.js: everything a player can do. The API and the Discord bot both call these, so the
// two can't behave differently. The server's clock is the only one used.
import * as kata from "../shared/kata.js";
import * as favors from "../shared/favors.js";
import { FINDS } from "../shared/finds.js";
import * as cards from "../shared/cards.js";
import * as mind from "../shared/mind.js";
import * as serve from "../shared/serve.js";
import * as rules from "../shared/rules.js";
import { skinOf, titleOf } from "../shared/skins.js";
import { GameError, badRequest, refusal } from "./errors.js";
import { addDeck, changeDeck, dropDeck as removeDeck, findDeck, learnedStatement, listDecks, shareDeck as setShared } from "./decks.js";
import { canStillThere, isStale, loadPlayer, loadPlayers, logStatement, logVisit, markNotesRead, readBouts, readLog, saveStatements } from "./store.js";
import { alertAboutLamp } from "./discord/rest.js";

const MAX_ATTEMPTS = 5;
export const LOG_PAGE_SIZE = 20;
const BOUTS_KEPT = 7 * rules.DAY; // as long as somebody's kata is known for how it did
const VISIT_NOTE_EVERY = 20 * rules.HOUR; // not a whole day, or somebody with a habit would slip later and later

/** Current state without saving anything. Leaves the recap unread. */
export async function getState(env, playerId) {
  const now = Date.now();
  const player = await loadPlayer(env.DB, playerId, now);
  if (!player) throw unknownPlayer();
  return snapshot(env, player, rules.settle(player.state, now), now);
}

/**
 * Saves training up to now, and applies what the player did on a page that may have been offline.
 * @param options.changes see rules.replayChanges(). Without it, the call itself counts as coming by
 * @param options.reported what the page thinks it earned. Checked, never used.
 * @param options.seen true if the player is looking at the result, which clears their recap
 * @param options.told "page" or "discord", once the player knows that everybody has begun again, see saveStatements()
 */
export async function sync(env, playerId, { changes = [{ agoMs: 0 }], reported = null, seen = false, told = null } = {}) {
  const result = await update(env, playerId, (player, now) => ({
    state: rules.replayChanges(player.state, changes, now), seen, told: rules.seasonOf(now) > 0 ? told : null,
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

/** Says who the player is, once and for all. @param skin from shared/skins.js */
export async function arriveAs(env, playerId, skin, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const result = rules.arriveAs(player.state, skin, now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen };
  });
}

/** Goes outside, or to another place out there. @param at { place, x, y } */
export async function goOutside(env, playerId, at, { seen = false } = {}) {
  return update(env, playerId, (player, now) => ({ state: rules.goOutside(player.state, at, now), seen }));
}

/** In through a door, to what's behind it. @param door "dojo", "tea_house", or nothing for whatever is first on the list */
export async function goInside(env, playerId, door, { seen = false } = {}) {
  return update(env, playerId, ({ state }, now) => ({
    state: rules.setActivity(state, door ? rules.workBehind(door, state) : rules.orderOf(state)[0], now).state, seen,
  }));
}

/** @param change works out the new list from the current one, such as (list) => [...list, "tea_ceremony"] */
export async function changeList(env, playerId, change, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const current = rules.orderOf(player.state);
    const result = rules.setList(player.state, change(current), now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen };
  });
}

/** Fills the player's own lamp, as far as today's oil goes. */
export async function fillLamp(env, playerId, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const result = rules.fillLamp(player.state, now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen, extra: { poured: { ms: result.ms } } };
  });
}

/** Fills up the player's tea chest. */
export async function fillChest(env, playerId, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const result = rules.fillChest(player.state, now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen };
  });
}

// ---------- Playing yourself: shared/kata.js and shared/cards.js for martial arts, shared/mind.js for meditation, shared/serve.js for tea ----------

/** Chance, from 0 up to, but not, 1. Not Math.random(), because people do look for patterns. */
const dice = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

const playRound = (env, playerId, play, { seen = false } = {}) => update(env, playerId, async (player, now) => {
  const { ok, code, state, news, worthMs, bout, deck, learned } = await play(player.state, now);
  if (!ok) throw refusal(code, now);
  const also = deck ? [learnedStatement(env.DB, playerId, deck, learned)] : bout?.counts ? [logStatement(env.DB, { at: now, kind: "sparred", actorId: playerId, targetId: bout.with.id, detail: { isWon: bout.isWon, message: "" } })] : [];
  return { state, seen, also, extra: { round: { news, worthMs, bout } } };
});

/** One that may be the end of a bout. Then whoever's kata it was may want to know. */
async function playBout(env, ctx, playerId, play, options) {
  const result = await playRound(env, playerId, play, options);
  const { bout } = result.round;
  if (bout?.counts) ctx.waitUntil(tellAboutBout(env, result.player.name, bout));
  return result;
}

async function tellAboutBout(env, name, { with: friend, isWon }) {
  const { row } = await loadPlayer(env.DB, friend.id, Date.now());
  await alertAboutLamp(env, row, name, { kind: "sparred", isWon, activityId: kata.KATA.ACTIVITY, message: "" });
}

/** Starts a round. What to do is in state.kata.round. */
export const startKata = (env, playerId, options) => playRound(env, playerId, (state, now) => kata.startRound(state, dice, now), options);

/** Sparring: starts a round against a friend's kata. @param options { isSlow, seen } */
export const startBout = (env, playerId, friendId, { isSlow, ...options } = {}) => playRound(env, playerId, async (state, now) => {
  if (friendId === playerId) throw badRequest("You can't spar with yourself. The mirror has tried.");
  const friend = await loadPlayer(env.DB, friendId, now);
  if (!friend) throw unknownPlayer();
  return kata.startBout(state, { id: friendId, name: friend.row.name, state: rules.settle(friend.state, now) }, { isSlow }, dice, now);
}, options);

/** Puts the player's own kata together. @param moves ids, in order. None: the newest ones, whatever they are */
export const setOwnKata = (env, playerId, moves, options) => playRound(env, playerId, (state, now) => kata.setOwnKata(state, moves, now), options);

/** The page's rounds: played there, checked here. */
export const finishKata = (env, ctx, playerId, id, played, options) =>
  playBout(env, ctx, playerId, (state, now) => kata.finishRound(state, id, played, now), options);

/**
 * The bot's: one button after the other.
 * @param misses how many mistakes there were when the button was made. After a miss on the first cut the step is the same
 *   again, and without this a button that's pressed twice would count two mistakes.
 */
export const cutKata = (env, ctx, playerId, id, { step, misses, cut }, options) => playBout(env, ctx, playerId, (state, now) =>
  kata.cutOnce(state, id, state.kata.round?.misses === misses ? step : "stale", cut, now), options);

/** Learns one of the moves on offer. */
export const chooseMove = (env, playerId, id, options) => playRound(env, playerId, (state, now) => kata.chooseMove(state, id, now), options);

/** Starts a round of meditation. @param verse what to meditate on, or null for what comes next. @param options { isShort, seen } */
export const startVerse = (env, playerId, verse, { isShort, ...options } = {}) =>
  playRound(env, playerId, (state, now) => mind.startVerse(state, verse, { isShort }, dice, now), options);

/** The page's rounds: played there, checked here. */
export const finishVerse = (env, playerId, id, played, options) => playRound(env, playerId, (state, now) => mind.finishVerse(state, id, played, now), options);

/** The bot's: one button after the other. @param step "pass.gap.misses", where the player was when it was made */
export const pickWord = (env, playerId, id, step, choice, options) => playRound(env, playerId, (state, now) => mind.pickWord(state, id, step, choice, now), options);

/** Starts a round of serving tea. Who wants what is in state.serve.round. @param options { isShort, seen } */
export const startServing = (env, playerId, { isShort, ...options } = {}) =>
  playRound(env, playerId, (state, now) => serve.startServing(state, { isShort }, dice, now), options);

/** The page's rounds: played there, checked here. */
export const finishServing = (env, playerId, id, played, options) => playRound(env, playerId, (state, now) => serve.finishServing(state, id, played, now), options);

/** The bot's: one cup after the other. @param step "tray.turn.misses", where the player was when the button was made */
export const pourOne = (env, playerId, id, step, pot, options) => playRound(env, playerId, (state, now) => serve.pourOne(state, id, step, pot, now), options);

// Flashcards. The cards are in tables of their own, see decks.js, and the round is in state.cards.round.

const noDeck = (now) => refusal("NO_DECK", now);
const learnedIn = async (env, playerId, { cards: { round } }) => (round ? (await findDeck(env.DB, playerId, round.deck))?.learned ?? {} : {});

/** What somebody can train with, and room for how many of their own. */
export async function getDecks(env, playerId) {
  const { state, serverTime } = await getState(env, playerId);
  return { serverTime, fits: cards.decksFit(state), decks: await listDecks(env.DB, playerId, serverTime) };
}

/** One of their own, as a text to write on in. */
export async function getDeckText(env, playerId, id) {
  const deck = await findDeck(env.DB, playerId, id);
  if (!deck?.isMine) throw noDeck(Date.now());
  return { id, name: deck.name, text: cards.writeCards(deck.cards) };
}

/** Puts a deck together from a text, a new one or one of their own. @returns all of them, and { id, cards, skipped } of this one in `saved` */
export async function saveDeck(env, playerId, { id, name, text }) {
  const now = Date.now();
  const deck = { name, ...cards.readCards(text) };
  const code = cards.deckRefusal(deck);
  if (code) throw refusal(code, now);
  if (id && !(await changeDeck(env.DB, playerId, id, deck, now))) throw noDeck(now);
  const newId = id ?? await addDeck(env.DB, playerId, deck, cards.decksFit((await getState(env, playerId)).state), now);
  if (!newId) throw refusal("DECKS_FULL", now);
  return { ...await getDecks(env, playerId), saved: { id: newId, cards: deck.cards.length, skipped: deck.skipped } };
}

export async function shareDeck(env, playerId, id, isShared) {
  if (!(await setShared(env.DB, playerId, id, isShared))) throw noDeck(Date.now());
  return getDecks(env, playerId);
}

export async function dropDeck(env, playerId, id) {
  if (!(await removeDeck(env.DB, playerId, id))) throw noDeck(Date.now());
  return getDecks(env, playerId);
}

/** @param options { isTurned, seen }. isTurned: the answers are asked */
export const startCards = (env, playerId, deckId, { isTurned, ...options } = {}) => playRound(env, playerId, async (state, now) => {
  const deck = await findDeck(env.DB, playerId, deckId);
  return deck ? cards.startCards(state, deck, deck.learned, { isTurned }, dice, now) : { ok: false, code: "NO_DECK" };
}, options);

/** The page's rounds: played there, checked here. */
export const finishCards = (env, playerId, id, choices, options) => playRound(env, playerId, async (state, now) =>
  cards.finishCards(state, id, choices, await learnedIn(env, playerId, state), now), options);

/** The bot's: one button after the other. @param step how many dummies were down when it was made */
export const cutOne = (env, playerId, id, step, choice, options) => playRound(env, playerId, async (state, now) =>
  cards.cutOne(state, id, step, choice, await learnedIn(env, playerId, state), now), options);

/** @param thought { text, isVerse, until } */
export const addThought = (env, playerId, thought, options) => playRound(env, playerId, (state, now) => mind.addThought(state, thought, dice, now), options);

export const forgetThought = (env, playerId, id, options) => playRound(env, playerId, (state, now) => mind.forgetThought(state, id, now), options);

/** Buys something for the player's tea shop. @param step which step of it, so a repeated request can't buy two */
export async function buy(env, playerId, what, step, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const result = rules.buy(player.state, what, step, now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen };
  });
}

/** A coin into the drinks machine at `place`, and the can in this slot. @returns the snapshot, and can: { what } */
export async function buyCan(env, playerId, place, slot, { seen = false } = {}) {
  return update(env, playerId, async (player, now) => {
    const others = (await loadPlayers(env.DB, now)).filter(({ row }) => row.id !== playerId);
    const gone = others.flatMap(({ state }) => rules.todayCans(state, now)[place] ?? []);
    const result = rules.buyCan(player.state, place, slot, { gone, dice, finds: FINDS }, now);
    if (!result.ok) throw refusal(result.code, now);
    const also = [canStillThere(env.DB, { playerId, place, day: rules.dayIndex(now), slot })];
    return { state: result.state, seen, also, extra: { can: result.can } };
  });
}

/** Kicks the machine that owes him. @returns the snapshot, and can: { what, more } */
export async function kickMachine(env, playerId, place, { seen = false } = {}) {
  return update(env, playerId, (player, now) => {
    const result = rules.kickMachine(player.state, place, { dice, finds: FINDS }, now);
    if (!result.ok) throw refusal(result.code, now);
    return { state: result.state, seen, extra: { can: result.can } };
  });
}

// ---------- Favors, see shared/favors.js ----------

const doFavor = (env, playerId, act, { seen = false } = {}) => update(env, playerId, (player, now) => {
  const { ok, code, state, ...news } = act(player.state, now);
  if (!ok) throw refusal(code, now);
  return { state, seen, extra: { favor: news } };
});

/** Says yes to somebody. @returns the snapshot, and favor: { news, says, coins } */
export const takeFavor = (env, playerId, id, options) => doFavor(env, playerId, (state, now) => favors.takeFavor(state, id, now), options);

/** He's somewhere, or says something. @param play { step, where, answer } */
export const goOnWithFavor = (env, playerId, play, options) => doFavor(env, playerId, (state, now) => favors.goOnWithFavor(state, play, now), options);

/** Pulls something out of a bed in the fields. @returns the snapshot, and favor: { what, left } */
export const pullBed = (env, playerId, bed, isBroad, options) => doFavor(env, playerId, (state, now) => favors.pullBed(state, bed, isBroad, dice, now), options);

/** Drains someone's lamp. @param options { message, seen } */
export const drain = (env, ctx, playerId, targetId, options) =>
  doTo(env, ctx, playerId, targetId, { kind: "drained", act: rules.drain, ...options });

/** Pours some of the player's own oil into someone's lamp. @param options { message, seen } */
export const pourFor = (env, ctx, playerId, targetId, options) =>
  doTo(env, ctx, playerId, targetId, { kind: "helped", act: rules.pourFor, ...options });

/** Leaves the player's umbrella with someone who sits outside. @param options { message, seen } */
export const lendUmbrella = (env, ctx, playerId, targetId, options) =>
  doTo(env, ctx, playerId, targetId, { kind: "umbrella", act: (me, them, now) => rules.lendUmbrella(me, them, playerId, now), ...options });

/** Puts something on the head of someone who sits outside. @param what a name from ON_HEADS in shared/world.js */
export const putOnHead = (what) => (env, ctx, playerId, targetId, options) =>
  doTo(env, ctx, playerId, targetId, { kind: "head", detail: { what }, act: (me, them, now) => rules.putOnHead(me, them, what, playerId, now), ...options });

/** What one player does to another. Both are checked and saved in one transaction. */
async function doTo(env, ctx, playerId, targetId, { kind, act, detail: what = {}, message = "", seen = false }) {
  if (targetId === playerId) throw badRequest("You can't do that to yourself.");
  let target;
  const result = await update(env, playerId, async (player, now) => {
    target = await loadPlayer(env.DB, targetId, now);
    if (!target) throw unknownPlayer();
    const { ok, code, me, them, ms } = act(player.state, target.state, now);
    if (!ok) throw refusal(code, now);
    const detail = { ...what, ms, activityId: rules.activityOf(them), message };
    return {
      state: me,
      seen,
      also: [
        ...saveStatements(env.DB, target, them, { now }),
        logStatement(env.DB, { at: now, kind, actorId: playerId, targetId, detail }),
      ],
      extra: { deed: { kind, targetId, targetName: target.row.name, ...detail } },
    };
  });
  // Happens after the answer is sent, so a Discord hiccup can't fail the action itself.
  ctx.waitUntil(alertAboutLamp(env, target.row, result.player.name, result.deed));
  return result;
}

/**
 * Everyone else in the dojo, highest level first, with what's needed to see how much oil they have.
 * With each: how their kata did this week, { moves, held, passed }, but never what's in it. yours: the same about the player's own.
 * sweeps: who has the broom today, see standings() in shared/kata.js
 */
export async function listPlayers(env, viewerId) {
  const now = Date.now();
  const [all, bouts] = await Promise.all([loadPlayers(env.DB, now), readBouts(env.DB, Math.max(now - BOUTS_KEPT, rules.seasonStart(now) - 1))]);
  const { held, passed, sweeps } = kata.standings(bouts, now);
  const howItDid = ({ row: { id }, state }) => ({ moves: kata.ownKataOf(rules.settle(state, now)).length, held: held[id] ?? 0, passed: passed[id] ?? 0 });
  const you = all.find(({ row }) => row.id === viewerId);
  const players = all.filter((player) => player !== you).map((player) => ({ ...seenByOthers(player, now), kata: howItDid(player) }));
  return { serverTime: now, players: players.sort((a, b) => b.level - a.level), yours: you && howItDid(you), sweeps };
}

/** What everybody may know about a player. */
function seenByOthers({ row, state }, now) {
  const s = rules.settle(state, now);
  const { shop: { cups, tables, pays, chestHolds, leavesLeft, guestsPerHour, guests }, belt } = rules.describe(s, now);
  return {
    id: row.id,
    name: row.name,
    level: rules.levelOf(s),
    rank: titleOf({ skin: s.skin, rank: rules.rankOf(s) }).name, // what people call them
    skin: skinOf(s), // who they are, by the names in shared/skins.js
    belt,
    activityId: rules.activityOf(s),
    outside: s.outside, // where they sit, with whose umbrella and what's on their head, or null
    asleep: rules.isAsleep(s),
    oilUntil: s.oilUntil,
    holdsMs: rules.tankOf(s),
    shop: { cups, tables, pays, chestHolds, leavesLeft, guestsPerHour, guests },
    cans: (({ street, grove }) => ({ street, grove }))(rules.todayCans(s, now)), // gone from the drinks machines today, by their doing
  };
}

/** Comes by a friend's tea shop. They find a note about it, one a day at most. Nothing else changes. */
export async function visit(env, playerId, hostId) {
  if (hostId === playerId) throw badRequest("That's your own tea shop.");
  const now = Date.now();
  const host = await loadPlayer(env.DB, hostId, now);
  if (!host) throw unknownPlayer();
  const visited = seenByOthers(host, now);
  await logVisit(env.DB, { at: now, since: now - VISIT_NOTE_EVERY, actorId: playerId, targetId: hostId, isOpen: visited.shop.guestsPerHour > 0 });
  return { serverTime: now, visited };
}

/** The notes by a player's lamp: what the others did there, newest first. The read ones have a readAt, and are gone after a while. */
export const getNotes = (env, playerId, options) => readPage(env, { ...options, notesOf: { targetId: playerId, now: Date.now() } });

/** Marks them as read, up to the newest one the player has seen. @returns the notes, as getNotes does */
export async function readNotes(env, playerId, upTo, options) {
  await markNotesRead(env.DB, { targetId: playerId, upTo, now: Date.now() });
  return getNotes(env, playerId, options);
}

/** Everything everyone did, newest first. Only for the owner, so check that first. */
export const getEveryonesLog = (env, options) => readPage(env, options);

async function readPage(env, { before, limit = LOG_PAGE_SIZE, notesOf }) {
  const entries = await readLog(env.DB, { before, limit: limit + 1, notesOf });
  const more = entries.length > limit;
  const page = entries.slice(0, limit);
  return { entries: page, nextBefore: more ? page.at(-1).id : null };
}

/**
 * Loads a player, applies `change`, and saves. If another request saved first, the database undoes
 * the whole batch and this starts over from fresh state with a fresh clock reading.
 * @param change (player, now) => { state, seen?, told?, also?: D1 statements, extra?: response fields }
 */
async function update(env, playerId, change) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const now = Date.now();
    const player = await loadPlayer(env.DB, playerId, now);
    if (!player) throw unknownPlayer();
    const { state, seen = false, told = null, also = [], extra = {} } = await change(player, now);
    try {
      await env.DB.batch([...saveStatements(env.DB, player, state, { now, seen, told }), ...also]);
      return { ...snapshot(env, player, state, now), ...extra };
    } catch (error) {
      if (!isStale(error)) throw error;
    }
  }
  throw new GameError(503, "BUSY", "The dojo is busy. Try again in a moment.");
}

/**
 * What the page, the bot and bot players all get back.
 * state.activityId and recap.blowOuts are only there for pages from before rules 3.0.0 that are still open.
 * They reload themselves when they see a new version, and without these two they'd break before that.
 */
function snapshot(env, player, state, now) {
  const { row, seenProgress, seenShop, lampNews, isNewRoad } = player;
  const gained = Object.entries(state.progress).map(([id, n]) => [id, n - (seenProgress[id] ?? 0)]);
  return {
    version: env.VERSION.id, // an open page reloads itself when this changes
    serverTime: now,
    player: {
      id: row.id, name: row.name, isNew: row.seen_at === row.created_at, // new until the first visit
      isOwner: isOwner(env, row.id),
    },
    state: { ...state, activityId: rules.activityOf(state) }, // in the shape shared/rules.js works on
    summary: rules.describe(state, now), // the same, worked out for display
    recap: {
      since: row.seen_at,
      progress: Object.fromEntries(gained.filter(([, n]) => n >= 1)), // less would be listed as +0
      shop: { coins: state.shop.earned - seenShop.earned, guests: state.shop.guests - seenShop.guests },
      lamp: lampNews,
      isNewRoad, // everybody has begun again at level 1, and this player hasn't seen that on the page yet
      blowOuts: [],
    },
  };
}

/** Whoever runs this dojo. They can see everyone's log and make keys for bot players. */
export const isOwner = (env, playerId) => playerId === env.OWNER_DISCORD_ID;

export const ownerOnly = () => new GameError(403, "OWNER_ONLY", "Only the dojo's owner can do that.");

const unknownPlayer = () => new GameError(404, "PLAYER_NOT_FOUND", "That player isn't in the dojo.");
