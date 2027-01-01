// shared/rules.js: the ONLY home of game rules, formulas, balance numbers and activity content.
// The Worker, the Discord bot, the web page and the simulation all import this exact file.
//
// Pure ES module: no imports, clock, randomness, I/O, Node or browser APIs.
// Only + - * / and Math.sqrt/floor/ceil/min/max are used. Those give identical results in every
// JS engine; Math.pow and Math.exp may not, so avoid them here.
//
// TIME: every `now` is server epoch milliseconds.
//   Worker: reads Date.now() once per attempt and passes that value everywhere.
//   Page:   estimates server time from the last response, for display only. The server recomputes
//           everything, so a wrong device clock can only make the page look wrong until it syncs.
//
// STATE: functions never mutate. They return new state, or { ok, code?, state } for actions.

export const RULES_VERSION = "2.0.0"; // bump when a rule, number or activity changes

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

// ---------------------------------------------------------------------------
// Activities: one entry each. Everything else reads this table.
// ---------------------------------------------------------------------------

// To add an activity, add an entry. The core loop, database, API and page need no changes.
// Then run `npm run register` so Discord's /train menu lists it.
//
// Ground rule for all game text and art: cultural, never religious. See docs/DESIGN.md.
//
//   yieldMultiplier  scales training speed. Keep the average near 1, or the pacing shifts.
//   limitMs          how long it goes on before the next thing on the list starts
//   doing            completes "Kaito is ..."
//   blownOut         what its player reads when someone blows out their lamp
//   color            accent for the page and the Discord embed
//   art              optional picture for the Discord card, served from public/
export const ACTIVITIES = Object.freeze({
  meditation: {
    name: "Meditation",
    kanji: "瞑想",
    emoji: "🧘",
    color: "#8db4e8",
    art: "/art/meditation.jpg",
    doing: "sitting quietly and clearing their head",
    blownOut: "The room goes dark and your focus slips. You keep going, but only half as fast.",
    yieldMultiplier: 1,
    limitMs: 3 * DAY,
  },
  martial_arts: {
    name: "Martial Arts",
    kanji: "武道",
    emoji: "🥋",
    color: "#f08a6c",
    art: "/art/martial_arts.jpg",
    doing: "drilling sword forms",
    blownOut: "Swinging a sword in the dark takes care. You keep going, but only half as fast.",
    yieldMultiplier: 1,
    limitMs: 1 * DAY,
  },
  tea_ceremony: {
    name: "Tea Ceremony",
    kanji: "茶道",
    emoji: "🍵",
    color: "#a3c585",
    art: "/art/tea_ceremony.jpg",
    doing: "filling water jars for tea",
    blownOut: "Filling jars in the dark takes care. You keep going, but only half as fast.",
    yieldMultiplier: 1,
    limitMs: 1 * DAY, // until there are dishes to run out of
  },
});
export const DEFAULT_ACTIVITY = "meditation";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const TIMING = Object.freeze({
  LOCAL_SAVE_MS: 1 * MINUTE,
  SYNC_MS: 5 * MINUTE,
  // Away at least this long before "While you were away..." opens by itself. A blown-out lamp
  // always opens it.
  RECAP_AFTER_MS: 10 * MINUTE,
  // A "day" is a fixed 24h block starting at this UTC hour. 09:00 UTC is the middle of the
  // night in North America, so the reset never lands mid-session. No daylight-saving shifts.
  DAY_RESET_UTC_HOUR: 9,
});

// The to-do list. Activities run one after the other, each until its own limit, and a visit starts
// every limit over. So how long someone can stay away is the sum of the limits on their list.
export const LIST = Object.freeze({
  FITS_AT_FIRST: 2, // things on a white belt's list
  PER_BELT: 1,      // and how many more fit with each belt after that
});

export const SYNC = Object.freeze({
  MAX_CHANGES: 50, // offline changes to the list accepted in one sync
  // How far the page's own numbers may be from the server's before the sync says "corrected".
  // Covers network delay. The server's numbers win either way.
  TOLERANCE: 5,
});

// The lamp decides how fast you train. It holds one flask of midnight oil.
export const LAMP = Object.freeze({
  DARK_SPEED: 0.5, // training speed with the lamp out. At 1 there'd be no reason to ever come by
  FLASKS_PER_DAY: 3,
  // Three 8h flasks already cover 24h, so longer-burning oil can't raise the ceiling. It buys
  // convenience: fewer check-ins for the same coverage. That helps normal players most.
  // `unlock` is the point of progression where the oil opens; it never closes again.
  OILS: Object.freeze([
    { id: "midnight", name: "Midnight oil", burnMs: 8 * HOUR, unlock: { styles: 0, level: 1 } },
    { id: "fine", name: "Fine midnight oil", burnMs: 9 * HOUR, unlock: { styles: 0, level: 25 } },
    { id: "superior", name: "Superior midnight oil", burnMs: 10 * HOUR, unlock: { styles: 1, level: 1 } },
    { id: "master", name: "Master's midnight oil", burnMs: 12 * HOUR, unlock: { styles: 2, level: 1 } },
  ]),
  // Yield multiplier on the first flask used each day. Everyone can get it, so it narrows the
  // gap between playing once a day and playing all day. 1 = off.
  FIRST_FLASK_MULTIPLIER: 2,
});

export const BLOW_OUT = Object.freeze({
  USES_PER_DAY: 1,
  // Protection 1: a whole group can't dogpile one person.
  RECEIVED_PER_DAY: 1,
  // Protection 2: a full lamp burns too strong to blow out. It can't be done until this share of
  // the oil is gone, so a hit costs at most the rest. At 0, someone who plays once a day can be
  // held at zero progress forever.
  PROTECTED_SHARE: 0.5,
  MESSAGE_MAX_LENGTH: 200,
});

export const PROGRESSION = Object.freeze({
  BASE_PER_HOUR: 100,   // progress per burning hour; the unit everything else is relative to
  MAX_LEVEL: 50,        // completes a style. The first time, this is the Sensei / Ronin fork
  // Total progress to reach level L in the first style, with n = L - 1:
  //   LINEAR * n + QUADRATIC * n * n
  // QUADRATIC sets how much slower levels get. Kept low on purpose: the last level takes about 4
  // times as long as the first, so there is no rush at the start and no crawl at the end.
  LINEAR: 590,
  QUADRATIC: 18,
  // Each mastered style makes the next one this much longer (added, not compounded).
  // Students also grow linearly, so runs neither collapse nor stall.
  STYLE_COST_STEP: 0.375,
});

// Lowest first. Ranks are never lost.
// NOT FINAL: the agreed shape is student -> samurai -> [sensei | ronin]. Ronin is missing until
// its bounties are designed (docs/DESIGN.md), and nothing past samurai is reachable yet (see
// "After the fork").
export const RANKS = Object.freeze([
  { id: "student", name: "Student", unlock: { styles: 0, level: 1 } },
  { id: "samurai", name: "Samurai", unlock: { styles: 0, level: 25 } },
  { id: "sensei", name: "Sensei", unlock: { styles: 1, level: 1 } },
  { id: "grandmaster", name: "Grandmaster", unlock: { styles: 2, level: 1 } },
]);

// Belts, by level within a style. They're the next thing to work toward. The black belt comes with
// finishing a style, and stays. The colors are in src/scene/pixel/belts.js.
export const BELTS = Object.freeze([
  { id: "white", level: 1 },
  { id: "yellow", level: 4 },
  { id: "orange", level: 9 },
  { id: "green", level: 15 },
  { id: "blue", level: 22 },
  { id: "purple", level: 30 },
  { id: "brown", level: 40 },
  { id: "black", level: 50 },
]);

export const STUDENTS = Object.freeze({
  FIRST_RECRUITS: 3,          // granted on first becoming Sensei
  LEVELS_PER_RECRUIT: 10,     // +1 per this many levels in later styles
  YIELD_SHARE: 0.05,          // each trains at this share of BASE_PER_HOUR
  // Students need no oil and can't be blown out, but stop this long after the last visit.
  UNATTENDED_MS: 48 * HOUR,
});

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export function createState(now) {
  return {
    list: [DEFAULT_ACTIVITY],   // what to do, in order. The first is going on now
    listSince: now,             // when the player last changed it; the latest change wins
    startedAt: now,             // when the limit of the first one began to count
    finished: 0,                // how many have reached their limit since the last visit
    progress: {},               // { [activity id]: progress earned by training it }, fractional
    lamp: null,                 // { oilId, multiplier, litAt, burnsUntil }, or null when it's out
    today: freshDay(now),
    settledAt: now,             // progress is credited up to here

    // After the fork. Nothing in Phase 1 changes these.
    stylesMastered: 0,          // prestige count
    spentProgress: 0,           // used up by finished styles
    studentProgress: 0,         // earned by students rather than by training
    lastSeenAt: now,            // last time the player acted; students stop a while after it
  };
}

// Counters carry their day, so they reset by themselves and need no scheduled job.
function freshDay(now) {
  return { day: dayIndex(now), flasksUsed: 0, blowOutsUsed: 0, blowOutsReceived: 0 };
}
const todayOf = (state, now) => (state.today.day === dayIndex(now) ? state.today : freshDay(now));

// ---------------------------------------------------------------------------
// Days and seasons
// ---------------------------------------------------------------------------

const RESET_OFFSET = TIMING.DAY_RESET_UTC_HOUR * HOUR;

export function dayIndex(now) {
  return Math.floor((now - RESET_OFFSET) / DAY);
}

/** Server timestamp of the latest daily reset. */
export function dayStart(now) {
  return dayIndex(now) * DAY + RESET_OFFSET;
}

/** Server timestamp of the next daily reset. */
export function nextDayAt(now) {
  return dayStart(now) + DAY;
}

/** Japan's season. Only the scenery uses it for now. Japan is UTC+9 all year. */
export function seasonAt(now) {
  const month = new Date(now + 9 * HOUR).getUTCMonth(); // 0 = January
  if (month < 2 || month === 11) return "winter";
  if (month < 5) return "spring";
  return month < 8 ? "summer" : "autumn";
}

// ---------------------------------------------------------------------------
// Levels, ranks and students
// ---------------------------------------------------------------------------

const styleCost = (stylesMastered) => 1 + PROGRESSION.STYLE_COST_STEP * stylesMastered;

/** Total progress needed to reach `level` in the style after `stylesMastered` completed ones. */
export function progressForLevel(level, stylesMastered = 0) {
  const n = level - 1;
  return (PROGRESSION.LINEAR * n + PROGRESSION.QUADRATIC * n * n) * styleCost(stylesMastered);
}

/** Inverse of progressForLevel, capped at MAX_LEVEL. */
export function levelFromProgress(progress, stylesMastered = 0) {
  const { LINEAR: a, QUADRATIC: b, MAX_LEVEL } = PROGRESSION;
  const p = progress / styleCost(stylesMastered);
  let level = 1 + Math.floor((Math.sqrt(a * a + 4 * b * p) - a) / (2 * b));
  // Correct for rounding right at a threshold.
  if (progress >= progressForLevel(level + 1, stylesMastered)) level += 1;
  else if (progress < progressForLevel(level, stylesMastered)) level -= 1;
  return Math.max(1, Math.min(MAX_LEVEL, level));
}

/** Progress in the current style. Every activity counts toward the same level. */
export function styleProgress(state) {
  const trained = Object.values(state.progress).reduce((sum, n) => sum + n, 0);
  return trained + state.studentProgress - state.spentProgress;
}

export function levelOf(state) {
  return levelFromProgress(styleProgress(state), state.stylesMastered);
}

/** True once the player has ever been at least this far. Stays true after prestige. */
export function hasReached(state, { styles, level }) {
  return state.stylesMastered > styles
    || (state.stylesMastered === styles && levelOf(state) >= level);
}

export function rankOf(state) {
  return RANKS.filter((rank) => hasReached(state, rank.unlock)).at(-1);
}

export function beltOf(state) {
  if (state.stylesMastered > 0) return "black";
  return BELTS.filter((belt) => levelOf(state) >= belt.level).at(-1).id;
}

/** The belt after this one, or null when it's black. */
export function nextBeltOf(state) {
  if (state.stylesMastered > 0) return null;
  return BELTS.find((belt) => belt.level > levelOf(state)) ?? null;
}

/** Derived from progress, so it needs no storage. Never drops: a finished style's recruits stay. */
export function studentCount(state) {
  if (state.stylesMastered === 0) return 0;
  const perStyle = Math.floor(PROGRESSION.MAX_LEVEL / STUDENTS.LEVELS_PER_RECRUIT);
  return STUDENTS.FIRST_RECRUITS
    + (state.stylesMastered - 1) * perStyle
    + Math.floor(levelOf(state) / STUDENTS.LEVELS_PER_RECRUIT);
}

// ---------------------------------------------------------------------------
// Passing time
// ---------------------------------------------------------------------------

export function isActivity(id) {
  return typeof id === "string" && Object.hasOwn(ACTIVITIES, id);
}

export function burnTimeLeft(state, now) {
  return state.lamp ? Math.max(0, state.lamp.burnsUntil - now) : 0;
}

/** True once everything on the list has reached its limit. Any visit wakes the student up. */
export function isAsleep(state) {
  return state.finished >= state.list.length;
}

/** Progress per hour from each source, if that source is running. */
export function hourlyRates(state) {
  const speed = state.lamp ? state.lamp.multiplier : LAMP.DARK_SPEED;
  return {
    training: isAsleep(state) ? 0 : PROGRESSION.BASE_PER_HOUR * ACTIVITIES[state.list[0]].yieldMultiplier * speed,
    students: PROGRESSION.BASE_PER_HOUR * STUDENTS.YIELD_SHARE * studentCount(state),
  };
}

/**
 * The core loop. Credits all progress from settledAt to now, to whichever activity was going on.
 * The only function that turns time into progress.
 * Jumps from one change to the next (the oil runs out, an activity reaches its limit, students stop,
 * a student joins), so a month away costs a handful of steps, and one long settle equals many short
 * ones.
 */
export function settle(state, now) {
  if (now <= state.settledAt) return state; // a clock step backwards credits nothing
  let s = state;
  while (s.settledAt < now) {
    const from = s.settledAt;
    if (s.lamp && s.lamp.burnsUntil <= from) s = { ...s, lamp: null };
    const activityId = s.list[0];
    const { training, students } = hourlyRates(s);
    const limitAt = isAsleep(s) ? Infinity : Math.max(from, s.startedAt + ACTIVITIES[activityId].limitMs);
    const studentsStopAt = s.lastSeenAt + STUDENTS.UNATTENDED_MS;
    const teaching = from < studentsStopAt ? students : 0;

    let until = Math.min(now, limitAt, s.lamp?.burnsUntil ?? Infinity);
    if (teaching > 0) until = Math.min(until, studentsStopAt);
    const untilRecruit = nextRecruitProgress(s) - styleProgress(s);
    if (training + teaching > 0 && untilRecruit < Infinity) {
      // Stop on the first whole millisecond at or past the recruit, then continue at the new rate.
      const wait = Math.ceil((untilRecruit * HOUR) / (training + teaching));
      until = Math.min(until, from + Math.max(1, wait));
    }

    const hours = (until - from) / HOUR;
    const trained = (s.progress[activityId] ?? 0) + training * hours;
    s = {
      ...s,
      settledAt: until,
      progress: training > 0 ? { ...s.progress, [activityId]: trained } : s.progress,
      studentProgress: s.studentProgress + teaching * hours,
    };
    // Its limit is reached, so it goes to the back of the list and the next one starts.
    if (until === limitAt) {
      s = { ...s, list: [...s.list.slice(1), activityId], startedAt: until, finished: s.finished + 1 };
    }
  }
  return s.lamp && s.lamp.burnsUntil <= now ? { ...s, lamp: null } : s;
}

// Progress at which the next student joins in this style, or Infinity.
function nextRecruitProgress(state) {
  if (state.stylesMastered === 0) return Infinity;
  const step = STUDENTS.LEVELS_PER_RECRUIT;
  const level = (Math.floor(levelOf(state) / step) + 1) * step;
  return level > PROGRESSION.MAX_LEVEL ? Infinity : progressForLevel(level, state.stylesMastered);
}

/** Call whenever the player opens the game or acts. Banks progress and starts every limit over. */
export function checkIn(state, now) {
  const s = settle(state, now);
  const visit = Math.max(s.lastSeenAt, now);
  return { ...s, lastSeenAt: visit, startedAt: visit, finished: 0 };
}

// ---------------------------------------------------------------------------
// The list, online and offline
// ---------------------------------------------------------------------------

/** How many things fit on this player's list. */
export function listFits(state) {
  const belt = BELTS.findIndex(({ id }) => id === beltOf(state));
  return LIST.FITS_AT_FIRST + LIST.PER_BELT * belt;
}

// The list with one activity moved or added to the front. The last one falls off if it doesn't fit.
const startWith = (state, activityId) =>
  [activityId, ...state.list.filter((id) => id !== activityId)].slice(0, listFits(state));

/** Does this now, and the rest of the list after it. */
export function setActivity(state, activityId, now) {
  const s = checkIn(state, now);
  if (!isActivity(activityId)) return { ok: false, code: "UNKNOWN_ACTIVITY", state: s };
  return { ok: true, state: { ...s, list: startWith(s, activityId), listSince: now } };
}

/** Replaces the whole list. Time already passed is credited to the old one first. */
export function setList(state, list, now) {
  const s = checkIn(state, now);
  if (!list.every(isActivity)) return { ok: false, code: "UNKNOWN_ACTIVITY", state: s };
  if (list.length === 0) return { ok: false, code: "LIST_EMPTY", state: s };
  if (new Set(list).size < list.length) return { ok: false, code: "LIST_REPEATS", state: s };
  if (list.length > listFits(s)) return { ok: false, code: "LIST_TOO_LONG", state: s };
  return { ok: true, state: { ...s, list: [...list], listSince: now } };
}

/**
 * Replays changes a page made to the list while offline, then settles to now.
 * @param changes [{ list, agoMs }]. "How long ago" survives a wrong device clock; a timestamp would
 *   not.
 *
 * Each change lands between settledAt (already credited) and now, so it only decides what the
 * server's own elapsed time is spent on. Changes older than the current list are skipped, so the
 * latest one wins across devices and a repeated request changes nothing.
 * A change counts as a visit, so it also starts the limits over. That's the one thing taken on
 * trust, and it's worth no more than opening the page would have been.
 */
export function replayChanges(state, changes, now) {
  const timeline = changes
    .map(({ list, agoMs }) => ({ list, at: Math.min(now, now - agoMs) }))
    .sort((a, b) => a.at - b.at);
  let s = state;
  for (const { list, at } of timeline) {
    if (at <= s.listSince) continue;
    const result = setList(settle(s, at), list, at);
    if (result.ok) s = result.state;
  }
  return checkIn(s, now);
}

/**
 * What's on the list and when, if nobody comes by.
 * @returns [{ id, startsAt, endsAt }] for what's still to do, then [{ id, finished: true }]
 */
export function planOf(state) {
  let startsAt = state.startedAt;
  return state.list.map((id, i) => {
    if (i >= state.list.length - state.finished) return { id, finished: true };
    const item = { id, startsAt, endsAt: startsAt + ACTIVITIES[id].limitMs };
    startsAt = item.endsAt;
    return item;
  });
}

// ---------------------------------------------------------------------------
// The lamp and its oil
// ---------------------------------------------------------------------------

/** Flasks left today. A flask counts on the day it's lit. Unused ones do not carry over. */
export function flasksLeft(state, now) {
  return Math.max(0, LAMP.FLASKS_PER_DAY - todayOf(state, now).flasksUsed);
}

export function unlockedOils(state) {
  return LAMP.OILS.filter((oil) => hasReached(state, oil.unlock));
}

/**
 * Fills the lamp with one flask and lights it. It holds only one, or one visit could cover the
 * whole day.
 * While it's still burning, pass { refill: true }: the oil that was left is wasted and a fresh
 * flask is used. Without this, a half-full lamp at bedtime would block the overnight flask, and
 * having it blown out could actually help.
 * A lamp lit before the daily reset keeps burning through it.
 */
export function lightLamp(state, oilId, now, { refill = false } = {}) {
  const s = checkIn(state, now);
  const oil = LAMP.OILS.find((o) => o.id === oilId);
  if (!oil) return { ok: false, code: "UNKNOWN_OIL", state: s };
  if (!hasReached(s, oil.unlock)) return { ok: false, code: "OIL_LOCKED", state: s };
  if (burnTimeLeft(s, now) > 0 && !refill) return { ok: false, code: "ALREADY_BURNING", state: s };
  if (flasksLeft(s, now) === 0) return { ok: false, code: "NO_OIL_LEFT", state: s };

  const today = todayOf(s, now);
  const multiplier = today.flasksUsed === 0 ? LAMP.FIRST_FLASK_MULTIPLIER : 1;
  return {
    ok: true,
    state: {
      ...s,
      lamp: { oilId, multiplier, litAt: now, burnsUntil: now + oil.burnMs },
      today: { ...today, flasksUsed: today.flasksUsed + 1 },
    },
  };
}

// ---------------------------------------------------------------------------
// Blowing out someone's lamp: costs time, never earned progress
// ---------------------------------------------------------------------------

/** Server timestamp from which a lit lamp is low enough to blow out. */
export function safeUntil(lamp) {
  return lamp.litAt + (lamp.burnsUntil - lamp.litAt) * BLOW_OUT.PROTECTED_SHARE;
}

export function blowOutsLeft(state, now) {
  return Math.max(0, BLOW_OUT.USES_PER_DAY - todayOf(state, now).blowOutsUsed);
}

/** Why this player's lamp can't be blown out right now, or null if it can. */
export function shieldOf(target, now) {
  if (burnTimeLeft(target, now) === 0) return "LAMP_NOT_LIT";
  if (todayOf(target, now).blowOutsReceived >= BLOW_OUT.RECEIVED_PER_DAY) return "TARGET_ALREADY_HIT";
  if (now < safeUntil(target.lamp)) return "LAMP_TOO_FULL";
  return null;
}

/**
 * Attacker blows out the target's lamp.
 *  - The target keeps everything earned up to `now`, and only the oil that was left is lost.
 *  - The flask stays used, but the target may light another right away if any are left.
 *  - A refused attempt does not use up the attacker's daily use.
 * The caller must pass two different players, each with all earlier events applied.
 */
export function blowOut(attacker, target, now) {
  const a = checkIn(attacker, now);
  const t = settle(target, now); // not a visit by the target, so lastSeenAt stays
  const code = blowOutsLeft(a, now) === 0 ? "NO_USES_LEFT" : shieldOf(t, now);
  if (code) return { ok: false, code, attacker: a, target: t, forfeitedMs: 0 };

  const mine = todayOf(a, now);
  const theirs = todayOf(t, now);
  return {
    ok: true,
    attacker: { ...a, today: { ...mine, blowOutsUsed: mine.blowOutsUsed + 1 } },
    target: { ...t, lamp: null, today: { ...theirs, blowOutsReceived: theirs.blowOutsReceived + 1 } },
    forfeitedMs: burnTimeLeft(t, now),
  };
}

// ---------------------------------------------------------------------------
// Everything a player may want to see, in one place
// ---------------------------------------------------------------------------

/**
 * Whether "While you were away..." should open by itself.
 * @param recap { since, blowOuts } from the server
 */
export function isRecapDue(state, recap, now) {
  if (recap.blowOuts.length > 0) return true;
  const started = styleProgress(state) > 0; // someone who has never trained has missed nothing
  return started && now - recap.since >= TIMING.RECAP_AFTER_MS;
}

// Where `progress` stands between two levels.
function levelProgress(progress, stylesMastered = 0) {
  const level = levelFromProgress(progress, stylesMastered);
  const start = progressForLevel(level, stylesMastered);
  const size = progressForLevel(level + 1, stylesMastered) - start;
  return { level, into: progress - start, size, maxed: level === PROGRESSION.MAX_LEVEL };
}

/**
 * Display values, derived from state. The page, the Discord cards and the API all show these,
 * so they can't disagree.
 */
export function describe(state, now) {
  const s = settle(state, now);
  const oil = unlockedOils(s).at(-1);
  const today = todayOf(s, now);
  return {
    ...levelProgress(styleProgress(s), s.stylesMastered),
    rank: rankOf(s),
    belt: beltOf(s),
    nextBelt: nextBeltOf(s),
    atFork: canPrestige(s),
    activityId: s.list[0],
    list: planOf(s),
    listFits: listFits(s),
    asleep: isAsleep(s),
    activities: Object.keys(ACTIVITIES).map((id) => ({
      id,
      progress: s.progress[id] ?? 0,
      ...levelProgress(s.progress[id] ?? 0),
    })),
    perHour: hourlyRates(s).training,
    lamp: s.lamp && {
      ...s.lamp,
      name: LAMP.OILS.find((o) => o.id === s.lamp.oilId)?.name ?? "Oil",
      safeUntil: safeUntil(s.lamp),
      doubled: s.lamp.multiplier > 1,
    },
    flasksLeft: flasksLeft(s, now),
    nextFlask: {
      oilId: oil.id,
      name: oil.name,
      burnMs: oil.burnMs,
      doubled: today.flasksUsed === 0 && LAMP.FIRST_FLASK_MULTIPLIER > 1,
    },
    blowOutsLeft: blowOutsLeft(s, now),
    nextDayAt: nextDayAt(now),
  };
}

// ---------------------------------------------------------------------------
// After the fork
// ---------------------------------------------------------------------------
// The tuned math for what follows level 50: only scripts/simulate.js calls it. The Worker won't
// until Sensei versus Ronin is designed. Players who get there early keep earning, and prestige()
// carries everything past the threshold forward, so nobody loses anything by waiting.

export function canPrestige(state) {
  return styleProgress(state) >= progressForLevel(PROGRESSION.MAX_LEVEL, state.stylesMastered);
}

/**
 * Completes the style and starts the next one.
 *  Resets:   level within the style.
 *  Persists: rank, students, unlocked oils, each activity's own progress, the lit lamp,
 *            daily counters, and any progress past the threshold.
 */
export function prestige(state, now) {
  const s = checkIn(state, now);
  if (!canPrestige(s)) return { ok: false, code: "REQUIREMENT_NOT_MET", state: s };
  return {
    ok: true,
    state: {
      ...s,
      spentProgress: s.spentProgress + progressForLevel(PROGRESSION.MAX_LEVEL, s.stylesMastered),
      stylesMastered: s.stylesMastered + 1,
    },
  };
}
