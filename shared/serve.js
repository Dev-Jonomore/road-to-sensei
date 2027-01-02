// shared/serve.js: how you serve tea yourself. The neighbors say what they'd like, one after the other and each in their own way. You
// keep it in your head, and then you pour. The page and the bot both play by this file, and the server checks it. What a round is
// worth is in rules.js, and how the shop runs by itself, too.
import { HOUR, ROUNDS, checkIn, creditRound, levelFromProgress, roundWorthMs, roundsLeft } from "./rules.js";

/** The three pots, in the order they stand there. The colors are in src/scene/pixel/tea/sprites.js. */
export const POTS = Object.freeze(["green", "roasted", "cherry"]);

export const SERVE = Object.freeze({
  ACTIVITY: "tea_ceremony",
  MISSES: 3,                 // with the third the kettle is cold. It costs nothing, you just put it on again
  FASTEST_MS: 150,           // for every cup. Nobody listens and pours faster than that
  KEPT_MS: HOUR,             // how long a round that was started can be finished
  SHORT: 2,                  // in DMs only the last trays of a round come, it's a lot of buttons otherwise
  // From which level of tea ceremony on it goes like this: how many sit down each time, and the ways they have of saying it.
  STEPS: Object.freeze([
    { level: 1, trays: [2, 3, 3], ways: ["plain", "changed"] },
    { level: 5, trays: [2, 3, 4], ways: ["plain", "changed", "same"] },
    { level: 12, trays: [3, 3, 4], ways: ["plain", "changed", "same", "not"] },
    { level: 20, trays: [3, 4, 4], ways: ["plain", "changed", "same", "not", "last"] },
    { level: 30, trays: [3, 4, 4], ways: ["changed", "same", "not", "last", "usual"] },
    { level: 45, trays: [4, 4, 4], ways: ["changed", "same", "not", "last", "usual", "rest"] },
  ].map(Object.freeze)),
});

/**
 * Who comes. They live out there, see src/scene/pixel/outside/crowd.js.
 * name: as at the start of a sentence, and `called` in the middle of one. look: their picture. usual: what they nearly always have
 */
export const NEIGHBORS = Object.freeze({
  grandma: { name: "Grandma", called: "Grandma", look: "grandma", usual: 0 },
  kid: { name: "The kid", called: "the kid", look: "kid", usual: 2 },
  shopper: { name: "The shopper", called: "the shopper", look: "teal", usual: null }, // never the same twice, if they can help it
  uncle: { name: "The uncle", called: "the uncle", look: "beard", usual: 1 },
});

// How they say it. {tea} is what they want, {other} and {another} what they don't, and {who} somebody who has ordered already.
// A capital T makes it a capital. A new line is easy to add, at the end.
const PLAIN = Object.freeze({
  grandma: ["{Tea}, dear.", "{Tea}, and sit down for a moment yourself.", "I'll have {tea} today."],
  kid: ["{Tea}. In the big cup.", "Can I have {tea}?", "{Tea}, please. I ran all the way here."],
  shopper: ["{Tea}, and quickly. My bags are heavy.", "{Tea}, if there's any left.", "I've never had {tea}. I think."],
  uncle: ["{Tea}. I've been looking forward to it all day.", "{Tea}, and no hurry.", "Just {tea} for me."],
});
const ALWAYS = "{Tea}, as always.";
const SAYINGS = Object.freeze({
  changed: ["{Other}. No, wait. {Tea}.", "I had {other} yesterday, so {tea} today.", "{Other} smells good. But I'll take {tea}.", "Not {other} again. {Tea}."],
  same: ["The same as {who}.", "Whatever {who} is having.", "What {who} said."],
  not: ["Anything but {other} or {another}.", "Not {other}. Not {another} either.", "{Other} keeps me awake, and {another} makes me sleepy. So neither."],
  last: ["The same as before, please.", "What I had last time."],
  usual: ["The usual.", "You know what I like."],
  rest: ["Whatever nobody else is having.", "The one all the others forgot."],
});

// ---------------------------------------------------------------------------
// Making up a round
// ---------------------------------------------------------------------------

const idOf = (dice) => Math.floor(dice() * 36 ** 6).toString(36).padStart(6, "0");
const pickFrom = (list, dice) => list[Math.min(list.length - 1, Math.floor(dice() * list.length))];
const shuffled = (list, dice) => {
  const left = [...list];
  return list.map(() => left.splice(Math.min(left.length - 1, Math.floor(dice() * left.length)), 1)[0]);
};
const othersThan = (tea) => POTS.map((_, i) => i).filter((i) => i !== tea);

const stepAt = (level) => SERVE.STEPS.findLastIndex((step) => level >= step.level);
/** How good somebody is at it: the level of this activity alone. */
const skillOf = ({ progress }) => levelFromProgress(progress[SERVE.ACTIVITY] ?? 0);

/** What everybody at a table wants. Never all the same, or there'd be nothing to remember. */
function rollTeas(many, dice) {
  const teas = Array.from({ length: many }, () => pickFrom([0, 1, 2], dice));
  return teas.every((tea) => tea === teas[0]) ? teas.with(-1, pickFrom(othersThan(teas[0]), dice)) : teas;
}

/**
 * One table of guests: { orders: [{ who, tea, way, n: which saying, other?, of? }] in the order they speak, turns: in which order they hold
 * out their cups }.
 * @param had what each of them had before in this round, { [who]: tea }. It's brought up to date
 */
function rollTray(many, ways, had, dice) {
  const guests = shuffled(Object.keys(NEIGHBORS), dice).slice(0, many);
  const teas = rollTeas(many, dice);
  const orders = guests.map((who, i) => {
    const tea = teas[i], before = guests.slice(0, i), heard = new Set(teas.slice(0, i));
    const likeMe = before.filter((_, n) => teas[n] === tea);
    const fits = {
      plain: true, changed: true, not: true,
      same: likeMe.length > 0,
      last: had[who] === tea,
      usual: NEIGHBORS[who].usual === tea,
      rest: many > 2 && i === many - 1 && heard.size === 2 && !heard.has(tea),
    };
    const way = pickFrom(ways.filter((one) => fits[one]), dice);
    return {
      who, tea, way, n: Math.floor(dice() * (way === "plain" ? PLAIN[who] : SAYINGS[way]).length),
      ...((way === "changed" || way === "not") && { other: pickFrom(othersThan(tea), dice) }),
      ...(way === "same" && { of: pickFrom(likeMe, dice) }),
    };
  });
  orders.forEach(({ who, tea }) => { had[who] = tea; });
  return { orders, turns: shuffled(guests.map((_, i) => i), dice) };
}

/**
 * Starts a round. Another one that was still open is gone.
 * @param isShort for DMs: fewer trays
 * @param dice    () => 0 to 1, the server's
 */
export function startServing(state, { isShort = false }, dice, now) {
  const s = checkIn(state, now);
  const { trays, ways } = SERVE.STEPS[stepAt(skillOf(s))];
  const had = {};
  const all = (isShort ? trays.slice(-SERVE.SHORT) : trays).map((many) => rollTray(many, ways, had, dice));
  return { ok: true, state: { ...s, serve: { round: { id: idOf(dice), trays: all, at: now, tray: 0, turn: 0, misses: 0 } } } };
}

/** The round that's still open, or null. */
export const openServing = ({ serve: { round } }, now) => (round && now - round.at < SERVE.KEPT_MS ? round : null);

/** What somebody says. @param order one of a tray. */
export function sayingOf({ who, tea, way, n, other, of }) {
  const isUsual = way === "plain" && NEIGHBORS[who].usual === tea && n === 0;
  const line = isUsual ? ALWAYS : (way === "plain" ? PLAIN[who] : SAYINGS[way])[n];
  const big = (word) => word[0].toUpperCase() + word.slice(1);
  const words = {
    tea: POTS[tea], other: POTS[other], another: POTS.find((_, i) => i !== tea && i !== other), who: of && NEIGHBORS[of].called,
  };
  return line.replace(/\{(\w)(\w+)\}/g, (_, first, rest) => {
    const word = words[first.toLowerCase() + rest];
    return first === first.toUpperCase() ? big(word) : word;
  });
}

/** Whose cup it is. @returns the order of whoever holds it out */
export const cupAt = ({ trays }, tray, turn) => trays[tray].orders[trays[tray].turns[turn]];

// ---------------------------------------------------------------------------
// Playing it
// ---------------------------------------------------------------------------

const closed = (s) => ({ ...s, serve: { ...s.serve, round: null } });
function finished(s, now) {
  const { state, worthMs } = creditRound(closed(s), SERVE.ACTIVITY, now);
  return { ok: true, state, news: "done", worthMs };
}
const lost = (s) => ({ ok: true, state: closed(s), news: "over", worthMs: 0 });

/**
 * A whole round at once, from the page, where it's played.
 * @param pours for each tray which pot everybody got in the end, in the order of `turns`: [[0, 2], ...]. misses: how many were wrong before
 * @returns {{ ok, state, news, worthMs }} worthMs is 0 when today's rounds are used up, or when it didn't work out
 */
export function finishServing(state, id, { pours, misses }, now) {
  const s = checkIn(state, now);
  const round = openServing(s, now);
  if (!round || round.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (misses >= SERVE.MISSES) return lost(s);
  const isDone = pours.length === round.trays.length
    && round.trays.every(({ turns }, i) => pours[i].length === turns.length && turns.every((_, n) => pours[i][n] === cupAt(round, i, n).tea));
  const isPossible = now - round.at >= round.trays.flatMap(({ turns }) => turns).length * SERVE.FASTEST_MS;
  if (!isDone || !isPossible) return { ok: false, code: "NOT_A_ROUND", state: s };
  return finished(s, now);
}

/**
 * One cup after the other, for DMs.
 * @param step "tray.turn.misses", where the player was when the button was made, so one that's pressed twice counts once
 * @returns {{ ok, state, news, worthMs }} news: "right", "next" when that was the last cup of a tray, "miss", "again" for an old button,
 *   "over" or "done"
 */
export function pourOne(state, id, step, pot, now) {
  const s = checkIn(state, now);
  const round = openServing(s, now);
  if (!round || round.id !== id) return { ok: false, code: "ROUND_IS_OVER", state: s };
  if (step !== `${round.tray}.${round.turn}.${round.misses}`) return { ok: true, state: s, news: "again", worthMs: 0 };
  const go = (change, news) => ({ ok: true, state: { ...s, serve: { ...s.serve, round: { ...round, ...change } } }, news, worthMs: 0 });
  if (cupAt(round, round.tray, round.turn).tea !== pot) return round.misses + 1 >= SERVE.MISSES ? lost(s) : go({ misses: round.misses + 1 }, "miss");
  if (round.turn + 1 < round.trays[round.tray].turns.length) return go({ turn: round.turn + 1 }, "right");
  if (round.tray + 1 < round.trays.length) return go({ tray: round.tray + 1, turn: 0 }, "next");
  return finished(s, now);
}

export const describeServing = (state, now) => ({
  roundsLeft: roundsLeft(state, now), // that count today, whatever you play. More are only for yourself
  roundsPerDay: ROUNDS.PER_DAY,
  worthMs: roundWorthMs(state),
  isHarderAt: SERVE.STEPS[stepAt(skillOf(state)) + 1]?.level ?? null, // from this level of tea ceremony on they have another way of saying it
});
