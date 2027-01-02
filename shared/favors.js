// shared/favors.js: somebody out there would like something. They have a picture over their head, you have a few minutes, and if you
// don't make it, your good name suffers. This is never done by itself: it's what there is to do out there while you're around.
//
// Like rules.js this never changes a state, it returns a new one, and chance comes in as `dice`. A new favor is one entry in FAVORS,
// and the page and Discord can do it without another line of code.
import { MINUTE, beltsEarned, checkIn, dayIndex, walkTo, weatherAt, withCoins } from "./rules.js";
import { PLACES, restIn } from "./world.js";

export const FAVOR = Object.freeze({
  A_DAY: 3,          // so many ask you on one day, besides the farmer, who always does
  COINS: 20,         // for each
  COINS_PER_BELT: 10,
  WRONG_MS: MINUTE,  // what it costs to look in the wrong place, or to say the wrong thing
  PER_BED: 10,       // what grows in each bed in a day
  MOLES: 0.11,       // how often somebody has the other end. He keeps his carrot, so nothing is gone
});
export const BEDS = ["bed_1", "bed_2", "bed_3"];
const TEN = 10;

/**
 * who, at: who wants it, by the names in src/scene/pixel/outside/crowd.js, and where they are. name: what to call them.
 * wants: the picture over their head, from WANTS in people.js there. minutes: how long you have. when: only in this weather.
 * asks, thanks, late: what they say. late is what you think when it's over.
 * Then one of these:
 *   steps: where you have to go, one after the other. at: [place, spot from world.js]. says: what happens there. gives: what you have on your
 *     head from then on, from ON_HEADS in people.js. kicks: true if you kick it. After the last one it's back to whoever asked,
 *     unless that one has ends: true
 *   answers: what you can say, the right one first. wrong: what comes of the others
 *   harvest: so many things from the beds
 */
export const FAVORS = Object.freeze({
  carrots: {
    who: "farmer", at: "fields", name: "The farmer", wants: "carrot", minutes: 15, harvest: TEN,
    asks: "\"Ten carrots. I'd get them myself, but I'm asleep.\"", thanks: null, // see countText()
    late: "She has gone back to sleep. The pile is as small as it was.",
  },
  glasses: {
    who: "grandma", at: "street", name: "Grandma", wants: "glasses", minutes: 5,
    asks: "\"Have you seen my glasses? I can't look for them without my glasses.\"",
    answers: ["On your head", "In the planter", "The cat has them"], wrong: "She goes and looks, slowly. She comes back, slowly. No.",
    thanks: "\"Oh.\" She puts them on and looks at you for the first time. \"You're smaller than I thought.\"",
    late: "She has found them herself. They were on her head, and she thinks you knew.",
  },
  soup: {
    who: "uncle", at: "market", name: "A man with a beard", wants: "soup", minutes: 5,
    asks: "\"I can smell the soup from here. All the way from the street. I can't leave, I'm in a queue.\" There's no queue.",
    steps: [{ at: ["street", "ramen_stand"], says: "Filled to the brim. He puts it on your head without asking.", gives: "soup" }],
    thanks: "He drinks it in one go and gives you back the bowl. \"Now I've lost my place.\"",
    late: "He isn't hungry anymore. He's something else now.",
  },
  coin: {
    who: "kid", at: "street", name: "A kid", wants: "coin", minutes: 4,
    asks: "\"It ate my coin! And now it's humming!\"",
    steps: [{ at: ["street", "drinks_machine"], says: "You kick it. It coughs up a coin, and then it hums a little lower.", kicks: true }],
    thanks: "The coin is back. It goes right into the machine again.",
    late: "The kid has told everybody that you're on the machine's side.",
  },
  train: {
    who: "shopper", at: "market", name: "Somebody with too many bags", wants: "train", minutes: 2,
    asks: "\"The last train! I only have to pay for the leeks! Can you stand in the door?\"",
    steps: [{ at: ["market", "station_steps"], says: "You stand in the door. It closes, you say sorry, it opens. Four times. Then the leeks come flying in, and somebody after them.", ends: true }],
    thanks: null, late: "You can hear it leave. Somebody is standing there with a lot of leeks.",
  },
  fish: {
    who: "kid", at: "market", name: "A kid", wants: "fish", minutes: 4,
    asks: "\"The cat has been following me since the stairs. I think it wants something. I only have gum.\"",
    steps: [{ at: ["market", "oil_boat"], says: "One sardine. He looks at your head, shrugs, and puts it there.", gives: "sardine" }],
    thanks: "The cat eats the sardine. Then it follows you.",
    late: "The cat has the gum now. It isn't happy, and it remembers faces.",
  },
  umbrella: {
    who: "grandma", at: "market", name: "Grandma", wants: "umbrella", minutes: 3, when: "rain",
    asks: "\"Such nice weather. It's only so wet.\"",
    steps: [{ at: ["market", "umbrellas"], says: "The cheapest one. It has ducks on it." }],
    thanks: "She opens it, looks at the ducks, and nods at each of them.",
    late: "She's home by now, and wet. She told the whole street that it was lovely.",
  },
});
/** The stranger it is, the less it says so. */
const known = (id) => typeof id === "string" && Object.hasOwn(FAVORS, id);

const NUMBERS = [
  "no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
  "eighteen", "nineteen", "twenty",
];
const inWords = (n) => NUMBERS[n] ?? String(n);
const big = (text) => text[0].toUpperCase() + text.slice(1);

/** What the farmer says to what you bring her. */
function countText({ carrot, radish }) {
  const all = carrot + radish;
  if (all === 0) return FAVORS.carrots.asks;
  if (all < TEN) return `"${big(inWords(all))}. I asked for ten."`;
  const both = `${big(inWords(carrot))} carrots and ${radish === 1 ? "a radish" : `${inWords(radish)} radishes`}.`;
  if (radish === 0) return `${big(inWords(carrot))} carrots and no radish. She counts again. She doesn't trust it.`;
  if (radish > 1) return `${both} She looks at you. She looks for a while.`;
  return carrot === TEN - 1 ? `"${both} It's always like that."` : `"${both} I said ten. I'm not giving any back."`;
}

/** The same number between 0 and 1 for the same seed. */
function lot(seed) {
  let n = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

// ---------------------------------------------------------------------------
// Who asks today
// ---------------------------------------------------------------------------

/** Where things stand at this moment: another day brings new ones, and what took too long is over. Nothing of it has to be saved to be true. */
function upToDate(state, now) {
  const { favors } = state;
  const today = dayIndex(now);
  const isToday = favors.day === today;
  const isLate = favors.open !== null && now >= favors.open.until;
  const late = isLate && known(favors.open.id) ? FAVORS[favors.open.id] : null;
  return {
    ...favors,
    day: today,
    done: [...(isToday ? favors.done : []), ...(isLate && dayIndex(favors.open.until) === today ? [favors.open.id] : [])],
    beds: isToday ? favors.beds : {},
    harvest: state.outside ? favors.harvest : { carrot: 0, radish: 0 }, // indoors it's only dinner
    open: isLate || (favors.open && !known(favors.open.id)) ? null : favors.open,
    missed: isLate ? { id: favors.open.id, at: favors.open.until } : favors.missed,
    sulks: late && !favors.sulks.includes(late.who) ? [...favors.sulks, late.who] : favors.sulks,
    name: Math.max(0, favors.name - (isLate ? 1 : 0)),
  };
}

/** Everybody who would ask this player today, also those who did. Each player gets others, and nobody asks for two things at once. */
function askersOn(state, now) {
  const today = dayIndex(now);
  const others = Object.keys(FAVORS).filter((id) => id !== "carrots" && (!FAVORS[id].when || FAVORS[id].when === weatherAt(now)))
    .map((id, i) => ({ id, lot: lot((state.seed % 1e9) + today * 7919 + i * 104729) })).sort((a, b) => a.lot - b.lot).map(({ id }) => id);
  return ["carrots", ...others.slice(0, FAVOR.A_DAY)];
}

const coinsFor = (state) => FAVOR.COINS + FAVOR.COINS_PER_BELT * beltsEarned(state);
const harvested = ({ harvest }) => harvest.carrot + harvest.radish;

/** What somebody with this many favors behind them is to people. */
export function nameText(n) {
  if (n === 0) return "Nobody out there knows you yet.";
  if (n < 5) return "A few people out there nod at you.";
  if (n < 15) return "People out there know your face, and they don't mind it.";
  if (n < 40) return "People out there know your name, and some of them say it right.";
  if (n < 100) return "Everybody out there knows you. So do the cats.";
  return "Out there they tell their children about you. Most of it is true.";
}

// ---------------------------------------------------------------------------
// Doing one
// ---------------------------------------------------------------------------

const isSulking = ({ sulks }, { who }) => sulks.includes(who);

function finish(s, favors, id) {
  const favor = FAVORS[id];
  const forgives = isSulking(favors, favor);
  const coins = forgives ? 0 : coinsFor(s);
  return {
    ok: true, news: "done", coins, name: favors.name + 1,
    knows: nameText(favors.name + 1) === nameText(favors.name) ? null : nameText(favors.name + 1), // only when it's news
    says: favor.harvest ? countText(favors.harvest) : favor.thanks,
    state: {
      ...withCoins(s, coins),
      favors: {
        ...favors, open: null, done: [...favors.done, id], name: favors.name + 1, sulks: favors.sulks.filter((who) => who !== favor.who),
        ...(favor.harvest && { harvest: { carrot: 0, radish: 0 } }),
      },
    },
  };
}

/** Says yes to somebody. In the fields she takes what you have on your head at once, if it's enough. */
export function takeFavor(state, id, now) {
  const s = checkIn(state, now);
  const favors = upToDate(s, now);
  const at = { ...s, favors };
  if (!s.outside) return { ok: false, code: "NOT_OUT_THERE", state: at };
  if (favors.open) return { ok: false, code: "ALREADY_ON_IT", state: at };
  if (!known(id) || favors.done.includes(id) || !askersOn(s, now).includes(id)) return { ok: false, code: "NOBODY_ASKED", state: at };
  const favor = FAVORS[id];
  const there = walkTo(at, restIn(favor.at), now);
  if (favor.harvest && harvested(favors) >= favor.harvest) return finish(there, favors, id);
  const open = { id, step: 0, since: now, until: now + favor.minutes * MINUTE };
  return { ok: true, news: "took", says: favor.asks, state: { ...there, favors: { ...favors, open, missed: null } } };
}

/** Where to go next: [place, spot], or [place] when it's back to whoever asked. */
function nextOf({ open }) {
  const { steps = [], at } = FAVORS[open.id];
  return steps[open.step]?.at ?? [at];
}

/**
 * You're somewhere, or you say something, and it may be the right thing.
 * @param play { step, where: "street.ramen_stand", or "market" for whoever asked there, answer: the one you picked, by its words }
 * @returns {{ ok, code?, state, news, says, coins }} news: "step", "wrong", "done", "again" when that step was done already, or "late"
 */
export function goOnWithFavor(state, { step, where, answer }, now) {
  const s = checkIn(state, now);
  const favors = upToDate(s, now);
  const at = { ...s, favors };
  if (!s.outside) return { ok: false, code: "NOT_OUT_THERE", state: at };
  if (!favors.open) {
    const isJustOver = state.favors.open !== null;
    return isJustOver ? { ok: true, news: "late", says: FAVORS[favors.missed.id]?.late, state: at } : { ok: false, code: "NOBODY_ASKED", state: at };
  }
  const { id } = favors.open;
  const favor = FAVORS[id];
  if (step !== favors.open.step) return { ok: true, news: "again", state: at };
  const [place, spot] = nextOf(favors);
  const isThere = where === [place, spot].filter(Boolean).join(".");
  const isSaid = !favor.answers || answer === favor.answers[0];
  if (!isThere || !isSaid) {
    const open = { ...favors.open, until: favors.open.until - FAVOR.WRONG_MS };
    return { ok: true, news: "wrong", says: isThere ? favor.wrong : null, state: { ...at, favors: upToDate({ ...at, favors: { ...favors, open } }, now) } };
  }
  const there = walkTo(at, restIn(place), now);
  if (favor.harvest && harvested(favors) < favor.harvest) return { ok: true, news: "more", says: countText(favors.harvest), state: there };
  if (!spot) return finish(there, favors, id);
  const { says, ends } = favor.steps[step];
  if (ends) return { ...finish(there, favors, id), says };
  return { ok: true, news: "step", says, state: { ...there, favors: { ...favors, open: { ...favors.open, step: step + 1 } } } };
}

/**
 * Pulls something out of a bed.
 * @param isBroad when it's the one with the broader leaves
 * @returns {{ ok, code?, state, what, left }} what: "carrot", "radish", "mole", or null when nothing is left
 */
export function pullBed(state, bed, isBroad, dice, now) {
  const s = checkIn(state, now);
  const favors = upToDate(s, now);
  const at = { ...s, favors };
  if (!BEDS.includes(bed)) return { ok: false, code: "UNKNOWN_BED", state: at };
  if (s.outside?.place !== "fields") return { ok: false, code: "NOT_OUT_THERE", state: at };
  const { out, radish } = { out: 0, radish: false, ...favors.beds[bed] };
  const left = FAVOR.PER_BED - out;
  if (left <= 0) return { ok: true, state: at, what: null, left: 0 };
  if (!isBroad && dice() < FAVOR.MOLES) return { ok: true, state: at, what: "mole", left };
  // One in every bed is a radish. Whoever doesn't look at the leaves gets it at the latest with the last one.
  const what = !radish && (isBroad || left === 1) ? "radish" : "carrot";
  return {
    ok: true, what, left: left - 1,
    state: { ...at, favors: {
      ...favors, beds: { ...favors.beds, [bed]: { out: out + 1, radish: radish || what === "radish" } },
      harvest: { ...favors.harvest, [what]: favors.harvest[what] + 1 },
    } },
  };
}

/** Everything to show about it. */
export function describeFavors(state, now) {
  const favors = upToDate(state, now);
  const { open, done, beds, sulks, missed, harvest, name } = favors;
  const mixed = (answers, n) => answers?.map((one, i) => [lot(n % 1e9 + i * 7907), one]).sort(([a], [b]) => a - b).map(([, one]) => one);
  const about = (id) => {
    const { who, at, name: called, wants, asks, minutes, answers, harvest: many } = FAVORS[id];
    const isSulky = isSulking(favors, { who });
    return {
      id, who, at, name: called, minutes, asks: isSulky ? `You get a bowl with a single noodle in it. ${asks}` : asks, coins: isSulky ? 0 : coinsFor(state),
      wants: isSulky ? "noodle" : wants, isSulky, answers: mixed(answers, open?.since ?? 0), harvest: many ?? null,
    };
  };
  const [place, spot] = open ? nextOf(favors) : [];
  return {
    asking: open ? [] : askersOn(state, now).filter((id) => !done.includes(id)).map(about),
    open: open && {
      ...about(open.id), step: open.step, until: open.until, left: Math.max(0, (open.until - now) / (FAVORS[open.id].minutes * MINUTE)),
      carries: FAVORS[open.id].steps?.slice(0, open.step).findLast(({ gives }) => gives)?.gives ?? null,
      place, spot: spot ?? null, kicks: Boolean(FAVORS[open.id].steps?.[open.step]?.kicks),
    },
    missed: missed && known(missed.id) ? { ...missed, who: FAVORS[missed.id].who, place: FAVORS[missed.id].at, name: FAVORS[missed.id].name, says: FAVORS[missed.id].late } : null,
    done, // today, their ids
    beds: Object.fromEntries(BEDS.map((bed) => [bed, FAVOR.PER_BED - (beds[bed]?.out ?? 0)])),
    harvest, name, sulks,
    known: name > 0 ? nameText(name) : null,
  };
}

/** Three places to look, for Discord, where nobody walks: the right one and two others, in the same order every time. */
export function placesToLook(open, seed) {
  const right = [open.place, open.spot].filter(Boolean).join(".");
  const all = Object.entries(PLACES).filter(([place]) => place === open.place || place === open.at).flatMap(([place, { spots }]) => Object.entries(spots)
    .filter(([, { hidden, to, inside, pulls }]) => !hidden && !to && !inside && !pulls).map(([spot, { name }]) => ({ where: `${place}.${spot}`, name })));
  const dice = (n) => lot((seed % 1e9) + open.step * 31 + open.until % 1e6 + n * 7907);
  const others = all.filter(({ where }) => where !== right).map((one, i) => ({ ...one, n: dice(i) })).sort((a, b) => a.n - b.n).slice(0, 2);
  const it = open.spot ? all.find(({ where }) => where === right) : { where: right, name: `Back to ${open.name[0].toLowerCase()}${open.name.slice(1)}` };
  return [it, ...others].map((one, i) => ({ where: one.where, name: one.name, n: dice(100 + i) })).sort((a, b) => a.n - b.n).map(({ where, name }) => ({ where, name }));
}
