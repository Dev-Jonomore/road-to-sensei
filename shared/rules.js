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

export const RULES_VERSION = "5.6.0"; // bump when a rule, number or activity changes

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
//   distracted       why its player noticed nothing when someone drained their lamp
//   color            accent for the page and the Discord embed
//   songs            what plays on the page meanwhile, and the level in this activity that unlocks it. They share
//                    tempo, key and length, so any of them can follow any other. Recordings: src/music/tracks.js
export const ACTIVITIES = Object.freeze({
  meditation: {
    name: "Meditation",
    kanji: "瞑想",
    emoji: "🧘",
    color: "#8db4e8",
    doing: "sitting quietly and clearing their head",
    distracted: "You had your eyes closed the whole time.",
    yieldMultiplier: 1,
    limitMs: 3 * DAY,
    songs: [
      { id: "midnight-oil", name: "Midnight Oil", level: 1 },
      { id: "still-water", name: "Still Water", level: 5 },
      { id: "lantern-river", name: "Lantern River", level: 15 },
    ],
  },
  martial_arts: {
    name: "Martial Arts",
    kanji: "武道",
    emoji: "🥋",
    color: "#f08a6c",
    doing: "drilling sword forms",
    distracted: "You were in the middle of a kata and saw nothing.",
    yieldMultiplier: 1,
    limitMs: 1 * DAY,
    songs: [
      { id: "neon-kata", name: "Neon Kata", level: 1 },
      { id: "last-train", name: "Last Train", level: 5 },
      { id: "straw-dummies", name: "Straw Dummies", level: 15 },
    ],
  },
  tea_ceremony: {
    name: "Tea Shop",
    kanji: "茶屋",
    emoji: "🍵",
    color: "#a3c585",
    doing: "running their tea shop",
    distracted: "You were busy with your guests.",
    yieldMultiplier: 1,
    limitMs: 1 * DAY,
    songs: [
      { id: "tea-money", name: "Tea Money", level: 1 },
      { id: "three-cups", name: "Three Cups", level: 5 },
      { id: "last-guest", name: "Last Guest", level: 15 },
    ],
  },
});
export const DEFAULT_ACTIVITY = "meditation";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const TIMING = Object.freeze({
  LOCAL_SAVE_MS: 1 * MINUTE,
  SYNC_MS: 5 * MINUTE,
  // Away at least this long before "While you were away..." opens by itself. If anyone has touched
  // the lamp, it always opens.
  RECAP_AFTER_MS: 10 * MINUTE,
  // A "day" is a fixed 24h block starting at this UTC hour. 09:00 UTC is the middle of the
  // night in North America, so the reset never lands mid-session. No daylight-saving shifts.
  DAY_RESET_UTC_HOUR: 9,
});

// The to-do list. Activities run one after the other, each until its own limit or until what it needs is
// gone, and coming by starts the list from the top again. Coming by is a moment: opening the page, coming
// back to it, or doing something. While a page just stays open, time passes as it does for everyone.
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

// The lamp never goes out, but its oil runs down, an hour of it every hour. With oil you train at
// full speed.
export const LAMP = Object.freeze({
  EMPTY_SPEED: 0.5, // training speed without oil. At 1 there'd be no reason to ever come by
  // What everyone can pour in a day, into their own lamp and into others'. It's exactly a day's worth,
  // so an hour that's drained is an hour lost, even for someone who never sleeps.
  OIL_PER_DAY_MS: 24 * HOUR,
  // What the lamp holds. A bigger tank makes nobody faster. It saves visits, which helps those who
  // come by rarely and gives a bot nothing. Each comes with a belt. Once there are coins, you'll buy them instead.
  TANKS: Object.freeze([
    { holdsMs: 12 * HOUR, belt: "white" },
    { holdsMs: 16 * HOUR, belt: "green" },
    { holdsMs: 20 * HOUR, belt: "purple" },
    { holdsMs: 24 * HOUR, belt: "black" },
  ]),
});

// Outside, between the places where there's work. Whoever is out there isn't on his list: he meditates wherever
// he sits down, without the light of his lamp, and at home its oil waits for him. So the best place for
// every activity is still the one it belongs to.
export const OUTSIDE = Object.freeze({
  ACTIVITY: "meditation",
  // In front of the dojo he trains instead, anywhere up there. Not on the stairs that lead up to it, not on the path into the bamboo, and not on
  // the quiet rock, where there's nothing to do on purpose. In cells of its picture.
  YARD: Object.freeze({ place: "dojo", ACTIVITY: "martial_arts", LEFT: 60, BOTTOM: 398, ROCK: Object.freeze({ x: 406, y: 344, REACH: 26 }) }),
  SPEED: 0.5, // the same as without oil
  DRY_SPEED: 1, // on a clear night, under a friend's umbrella, or in the hot spring. The same as with oil in his room, and never more
  // The hot spring in the middle of the bamboo. The ways there change every week, but not where it is. Whoever sits this close is in.
  SPRING: Object.freeze({ place: "grove", x: 242, y: 290, REACH: 34 }),
  FIREFLIES_MS: 3 * MINUTE, // in DMs nobody walks there. Whoever has sat in the bamboo this long gets shown the way
  LIMIT_MS: 3 * DAY, // without coming by. Then he goes home by himself, and starts on his list
});

// What friends do to each other's lamps. Nobody is protected: an empty lamp still means half speed,
// so that's the worst anyone can do. The only limit is the cat, which is full after three.
export const FRIENDS = Object.freeze({
  DRAIN_MS: 2 * HOUR,
  DRAINS_PER_DAY: 3,
  POUR_MS: 2 * HOUR, // out of the helper's own oil for the day
  MESSAGE_MAX_LENGTH: 200,
  // And to whoever sits outside. Both are gone once he goes in. What's on his head falls off as soon as he gets up.
  UMBRELLA_MS: 8 * HOUR,
  UMBRELLAS_PER_DAY: 1, // you only have the one, and tomorrow you have it back
  HEAD_HOLDS: 8,        // one thing from each friend. It slows nobody down, it's only embarrassing
});

// The notes by your lamp, one for everything friends do to it. They stay until you've read them.
export const NOTES = Object.freeze({
  READ_KEPT_MS: 3 * DAY, // how long the read ones are still around
  KEPT_MS: 90 * DAY, // and the ones nobody ever reads
});

// The tea shop. While a student runs it, guests come as long as there's oil in the lamp and leaves in
// the tea chest. When the leaves are gone, he goes on with the next thing on the list until somebody
// fills the chest. The coins are on top: tea counts toward the level like everything else.
export const SHOP = Object.freeze({
  ACTIVITY: "tea_ceremony",
  GUESTS_PER_CUP: 5, // an hour, with washing up
  CUPS_PER_TABLE: 2, // and two seats, so a full house is six guests
  // What you can buy, step by step. Everyone starts with the first step of each.
  UPGRADES: Object.freeze({
    cup: [{ has: 1 }, { has: 2, price: 60 }, { has: 3, price: 200 }, { has: 4, price: 350 }, { has: 5, price: 1800 }, { has: 6, price: 2600 }],
    table: [{ has: 1 }, { has: 2, price: 700 }, { has: 3, price: 4500 }],
    tea: [{ has: 2 }, { has: 3, price: 240 }, { has: 4, price: 2400 }], // coins from every guest, after paying for the leaves
    chest: [{ has: 60 }, { has: 150, price: 150 }, { has: 360, price: 900 }, { has: 720, price: 3000 }], // guests it has leaves for
  }),
});

// The first days were a rehearsal, on a short road where belts came quickly. At this moment everybody begins again at level 1, on
// the real one, which takes half a year. Nobody has to press anything: see onTheRoad(), which settle() calls once it's time.
// Before that it can still be moved. Once it has passed, leave it alone, or people would change roads in the middle.
export const SEASON = Object.freeze({
  STARTS_AT: Date.UTC(2027, 0, 3, 18), // Sunday, January 3, noon in Chicago
});
const BELT_IDS = ["white", "yellow", "orange", "green", "blue", "purple", "brown", "black"];
const roadWith = (top, levels) => Object.freeze({ top, belts: Object.freeze(BELT_IDS.map((id, i) => Object.freeze({ id, level: levels[i] }))) });
const ROADS = Object.freeze([
  roadWith(50, [1, 4, 9, 15, 22, 30, 40, 50]),           // the rehearsal
  roadWith(240, [1, 30, 60, 90, 120, 150, 180, 210]),    // a belt every 30 levels, and at 240 you can be Sensei
]);
/**
 * The road somebody is on: { top, belts: [{ id, level }, ...] }. Belts are the next thing to work toward, and the black one stays
 * when a style is finished. Their colors are in src/scene/pixel/belts.js.
 */
export const roadOf = ({ season = 0 }) => ROADS[season];
/** And the one for whoever starts at this moment. */
export const seasonOf = (at) => (at >= SEASON.STARTS_AT ? 1 : 0);
/** What happened before this is none of today's business: notes, bouts, and who was at whose lamp. */
export const seasonStart = (now) => (seasonOf(now) > 0 ? SEASON.STARTS_AT : 0);

export const PROGRESSION = Object.freeze({
  BASE_PER_HOUR: 130,   // progress per hour at full speed; the unit everything else is relative to
  // Total progress to reach level L in the first style, with n = L - 1:
  //   LINEAR * n + QUADRATIC * n * n
  // The first level takes 4 and a half hours, and each one a little longer than the last, until a level takes a whole
  // day of oil. That's level 71, after about 5 weeks. From there on every level takes exactly that, so it never
  // turns into a crawl.
  LINEAR: 590,
  QUADRATIC: 18,
  STEADY: 24 * 130,     // the most a level can take: a day at full speed
  // Each mastered style makes the next one this much longer (added, not compounded).
  // Students also grow linearly, so runs neither collapse nor stall.
  STYLE_COST_STEP: 0.375,
});

// Playing yourself: a good round is worth this much training on top, in whatever you played, and more with every belt.
// How to play is in files of their own: kata.js for martial arts, cards.js for flashcards, mind.js for meditation, serve.js for tea.
export const ROUNDS = Object.freeze({
  PER_DAY: 3,
  WORTH_MS: HOUR,
  PER_BELT_MS: 5 * MINUTE,
});

// What people call you: a new word with every belt, and the last one for whoever comes home from the
// road. From foot soldier up it's the order they really had. Ranks are never lost.
export const RANKS = Object.freeze([
  { id: "minarai", name: "Minarai", means: "apprentice", belt: "white" },
  { id: "deshi", name: "Deshi", means: "pupil", belt: "yellow" },
  { id: "kenshi", name: "Kenshi", means: "sword fighter", belt: "orange" },
  { id: "ashigaru", name: "Ashigaru", means: "foot soldier", belt: "green" },
  { id: "samurai", name: "Samurai", means: "one who serves", belt: "blue" },
  { id: "hatamoto", name: "Hatamoto", means: "guard of the shogun", belt: "purple" },
  { id: "daimyo", name: "Daimyo", means: "lord", belt: "brown" },
  { id: "shogun", name: "Shogun", means: "ruler of the land", belt: "black" },
  { id: "sensei", name: "Sensei", means: "teacher", belt: null }, // not reachable yet, see "After the black belt"
]);

export const STUDENTS = Object.freeze({
  FIRST_RECRUITS: 3,          // granted on first becoming Sensei
  LEVELS_PER_RECRUIT: 10,     // +1 per this many levels in later styles
  YIELD_SHARE: 0.04,          // each trains at this share of BASE_PER_HOUR
  // Students need no oil, but stop this long after the last visit.
  UNATTENDED_MS: 48 * HOUR,
});

// The drinks machines outside. Nothing says what's in a can: a coin goes in, and chance decides. What the things are is in
// shared/finds.js.
export const MACHINE = Object.freeze({
  PRICE: 10,                  // coins
  CANS: 12,                   // cans in each machine
  PER_DAY: 3,                 // how many one player may buy per machine and day
  // Out of 100, what kind of thing comes. The rest: nothing comes. The one in the bamboo is better, hardly anybody gets that far.
  CHANCES: Object.freeze({ street: Object.freeze({ trade: 62, useful: 12, joke: 8 }), grove: Object.freeze({ trade: 34, useful: 34, joke: 26 }) }),
  // After nothing came, a kick, out of 100. The rest is a can, and `second` percent of those are two.
  KICK: Object.freeze({ nothing: 30, coin_back: 30, second: 25 }),
  LEAVES: 20,                 // what a tin of tea leaves puts back into the chest, in guests
  SOUP_MS: 30 * MINUTE,       // how long hot corn soup keeps him warm and dry outside
  UMBRELLA_MS: 2 * HOUR,      // and a small umbrella
  BIGGER_COIN: 30,            // coins
});

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export function createState(now) {
  return {
    season: seasonOf(now),      // which road he's on, see SEASON
    list: [DEFAULT_ACTIVITY],   // what to do, in order. The first is going on now
    listSince: now,             // when the player last changed it; the latest change wins
    startedAt: now,             // when the limit of the first one began to count
    finished: 0,                // how many have had their turn since the last visit. They went to the back of `list`
    progress: {},               // { [activity id]: progress earned by training it }, fractional
    oilUntil: now + LAMP.TANKS[0].holdsMs, // when the oil runs out. The old sensei left the lamp full
    today: freshDay(now),
    settledAt: now,             // progress is credited up to here
    outside: null,              // { place, x, y, umbrella?: { by, until, small? }, head?: [{ what, by }] } while he's outside. Only the
                                // eye cares where (see shared/world.js). `by` is a friend's id, `head` goes from the bottom up
    movedAt: now,               // when he last went out, in, or somewhere else out there
    shop: freshShop(),
    mind: { thoughts: [], learned: {}, round: null }, // what's on his mind, how well he knows it by heart, and the round that's being played. See mind.js
    serve: { round: null },     // the round of tea that's being served. See serve.js
    cards: { round: null },     // the round of flashcards that's being played. See cards.js
    // The moves he knows, his own kata from them, the round that's being played, and who he sparred with today. See kata.js
    kata: { moves: [], own: [], round: null, bouts: { day: 0, with: {} } },
    seed: now,                  // what's drawn by lot for this player alone comes from this number. It never changes
    cans: freshCans(now),       // today at the drinks machines, see MACHINE
    things: {},                 // { [find id]: how many } of what came out of them and is kept
    // Who asked him for something, what he has done today, his good name, and the beds in the fields. See favors.js
    favors: { day: 0, done: [], open: null, missed: null, sulks: [], name: 0, beds: {}, harvest: { carrot: 0, radish: 0 } },
    skin: null,                 // who he is, from shared/skins.js, once he has said so. No rule ever asks for it

    // After the black belt. Nothing in Phase 1 changes these.
    stylesMastered: 0,          // prestige count
    spentProgress: 0,           // used up by finished styles
    studentProgress: 0,         // earned by students rather than by training
    lastSeenAt: now,            // last time the player came by; students stop a while after it
  };
}

// `cup`, `table`, `tea` and `chest` are steps in SHOP.UPGRADES. Guests and coins are fractional.
const freshShop = () => ({
  cup: 0, table: 0, tea: 0, chest: 0,
  guests: 0,                    // ever served
  earned: 0, spent: 0,          // coins. What's in the till is the difference
  leavesUsed: 0,                // since somebody last filled the chest, in guests
});

// Which cans he has had today, what's owed to him, and for which day that counts.
const freshCans = (now) => ({ day: dayIndex(now), street: [], grove: [], owes: null });
/** Today's. What's from another day counts as nothing, coins owed too. */
export const todayCans = ({ cans }, now) => (cans?.day === dayIndex(now) ? cans : freshCans(now));

// Counters carry the time they were last changed. That tells which day they're for, so they reset by
// themselves and need no scheduled job.
const freshDay = (now) => ({ at: now, pouredMs: 0, drains: 0, umbrellas: 0, rounds: {} }); // rounds: { [activity id]: good ones }
const todayOf = (state, now) =>
  (dayIndex(state.today.at) === dayIndex(now) ? { ...state.today, at: now } : freshDay(now));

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
// The weather outside: one a day, and the same for everybody
//
// Only the day in Japan decides, like the season. Nothing is stored and nothing is sent: whoever asks for the same day gets the same
// answer, here and on the server. Change a share and all the days after it are new ones. What it's called is in weather.js.
// ---------------------------------------------------------------------------

/** How many days out of a hundred. One day there's a "sun" in the summer, until then it stays night. */
const SHARES = {
  winter: { snow: 64, clear: 26, rain: 10 },
  spring: { rain: 55, clear: 45 },
  june: { rain: 80, clear: 20 }, // the rainy season
  summer: { rain: 35, clear: 65 },
  autumn: { rain: 50, clear: 50 },
};
const IN_A_ROW = 4; // nobody gets the same for longer than that
const LATEST_RAIN = 24; // a month that was dry until this day gets some now, or the umbrellas are for nothing

/** The first days are written down: it rained when the street opened, and then came the snow. */
const FIRST = Date.UTC(2027, 0, 1) / DAY;
const days = ["rain", "snow", "snow", "snow"]; // from FIRST on, as far as somebody has asked

/** The same number between 0 and 1 for the same day. */
function dice(day) {
  let n = Math.imul(day ^ 0x5bd1e995, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

function decide(day) {
  const date = new Date(day * DAY); // a whole day, so this is the date in Japan
  const month = date.getUTCMonth();
  if (date.getUTCDate() === LATEST_RAIN && !days.slice(1 - LATEST_RAIN).includes("rain")) return "rain";
  const shares = { ...SHARES[month === 5 ? "june" : seasonAt(day * DAY)] };
  const last = days.slice(-IN_A_ROW);
  if (last.every((kind) => kind === last[0])) delete shares[last[0]];
  let left = dice(day) * Object.values(shares).reduce((sum, share) => sum + share, 0);
  for (const [kind, share] of Object.entries(shares)) {
    left -= share;
    if (left < 0) return kind;
  }
  return "rain";
}

/** "rain", "snow" or "clear", for as long as it's that day in Japan. */
export function weatherAt(now) {
  const day = Math.floor((now + 9 * HOUR) / DAY);
  if (day < FIRST) return "rain";
  while (days.length <= day - FIRST) days.push(decide(FIRST + days.length));
  return days[day - FIRST];
}

/** When it changes, if it does: the next midnight in Japan. */
const nextWeatherAt = (now) => (Math.floor((now + 9 * HOUR) / DAY) + 1) * DAY - 9 * HOUR;

// ---------------------------------------------------------------------------
// Levels, ranks and students
// ---------------------------------------------------------------------------

const styleCost = (stylesMastered) => 1 + PROGRESSION.STYLE_COST_STEP * stylesMastered;

// How many levels take less than STEADY. The nth one takes LINEAR + QUADRATIC * (2n - 1).
const GROWING = Math.floor((PROGRESSION.STEADY - PROGRESSION.LINEAR + PROGRESSION.QUADRATIC) / (2 * PROGRESSION.QUADRATIC));
const growingUpTo = (n) => PROGRESSION.LINEAR * n + PROGRESSION.QUADRATIC * n * n;

/** Total progress needed to reach `level` in the style after `stylesMastered` completed ones. */
export function progressForLevel(level, stylesMastered = 0) {
  const n = level - 1;
  return (growingUpTo(Math.min(n, GROWING)) + PROGRESSION.STEADY * Math.max(0, n - GROWING)) * styleCost(stylesMastered);
}

/** Inverse of progressForLevel, up to the top of the road. */
export function levelFromProgress(progress, stylesMastered = 0, top = ROADS.at(-1).top) {
  const { LINEAR: a, QUADRATIC: b, STEADY } = PROGRESSION;
  const p = progress / styleCost(stylesMastered), steady = p - growingUpTo(GROWING);
  let level = 1 + (steady >= 0 ? GROWING + Math.floor(steady / STEADY) : Math.floor((Math.sqrt(a * a + 4 * b * p) - a) / (2 * b)));
  // Correct for rounding right at a threshold.
  if (progress >= progressForLevel(level + 1, stylesMastered)) level += 1;
  else if (progress < progressForLevel(level, stylesMastered)) level -= 1;
  return Math.max(1, Math.min(top, level));
}

/** Progress in the current style. Every activity counts toward the same level. */
export function styleProgress(state) {
  const trained = Object.values(state.progress).reduce((sum, n) => sum + n, 0);
  return trained + state.studentProgress - state.spentProgress;
}

export function levelOf(state) {
  return levelFromProgress(styleProgress(state), state.stylesMastered, roadOf(state).top);
}

export function beltOf(state) {
  if (state.stylesMastered > 0) return "black";
  return roadOf(state).belts.filter((belt) => levelOf(state) >= belt.level).at(-1).id;
}

/** How many belts came after the white one. */
export const beltsEarned = (state) => BELT_IDS.indexOf(beltOf(state));

/** What a good round is worth to this player, in time spent training. */
export const roundWorthMs = (state) => ROUNDS.WORTH_MS + ROUNDS.PER_BELT_MS * beltsEarned(state);

/** How many more good rounds count today, whatever he plays. */
export const roundsLeft = (state, now) => Math.max(0, ROUNDS.PER_DAY - Object.values(todayOf(state, now).rounds).reduce((sum, n) => sum + n, 0));

/** A good round: training on top, if it still counts today. @param state settled up to now */
export function creditRound(state, activityId, now) {
  if (roundsLeft(state, now) === 0) return { state, worthMs: 0 };
  const today = todayOf(state, now), worthMs = roundWorthMs(state);
  const gained = (PROGRESSION.BASE_PER_HOUR * ACTIVITIES[activityId].yieldMultiplier * worthMs) / HOUR;
  return {
    worthMs,
    state: {
      ...state,
      progress: { ...state.progress, [activityId]: (state.progress[activityId] ?? 0) + gained },
      today: { ...today, rounds: { ...today.rounds, [activityId]: (today.rounds[activityId] ?? 0) + 1 } },
    },
  };
}

export function rankOf(state) {
  return state.stylesMastered > 0 ? RANKS.at(-1) : RANKS.find((rank) => rank.belt === beltOf(state));
}

/** The belt after this one, or null when it's black. */
export function nextBeltOf(state) {
  if (state.stylesMastered > 0) return null;
  return roadOf(state).belts.find((belt) => belt.level > levelOf(state)) ?? null;
}

/** Derived from progress, so it needs no storage. Never drops: a finished style's recruits stay. */
export function studentCount(state) {
  if (state.stylesMastered === 0) return 0;
  const perStyle = Math.floor(roadOf(state).top / STUDENTS.LEVELS_PER_RECRUIT);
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

/** The ids of the songs somebody has for an activity, at this level in it. */
export const songsAt = (activityId, level) => ACTIVITIES[activityId].songs.filter((song) => level >= song.level).map(({ id }) => id);

/** How long the oil lasts from now. Works for anything with an oilUntil. */
export function oilLeft({ oilUntil }, now) {
  return Math.max(0, oilUntil - now);
}

/** True once everything on the list has had its turn. Coming by wakes the student up. */
export function isAsleep(state) {
  return state.finished >= state.list.length;
}

/** The list as the player made it. What has had its turn went to the back, and here it's first again. */
export function orderOf({ list, finished }) {
  const toDo = list.length - finished;
  return [...list.slice(toDo), ...list.slice(0, toDo)];
}

/** Whether whoever is left alone here trains and doesn't meditate. @param at { place, x, y }, or null */
export const isInYard = (at) => at?.place === OUTSIDE.YARD.place && at.x >= OUTSIDE.YARD.LEFT && at.y < OUTSIDE.YARD.BOTTOM
  && (at.x - OUTSIDE.YARD.ROCK.x) ** 2 + (at.y - OUTSIDE.YARD.ROCK.y) ** 2 >= OUTSIDE.YARD.ROCK.REACH ** 2;
/** What he does out there. @param at where he is */
export const activityAt = (at) => (isInYard(at) ? OUTSIDE.YARD.ACTIVITY : OUTSIDE.ACTIVITY);
/** What he's doing right now: the first thing on his list, or whatever one does where he is outside. */
export const activityOf = (s) => (s.outside ? activityAt(s.outside) : s.list[0]);

// The first thing on the list has had its turn, and the next one starts.
const withNext = (s) => ({ ...s, list: [...s.list.slice(1), s.list[0]], startedAt: s.settledAt, finished: s.finished + 1 });

// Without leaves there's nothing to do in the shop, so he goes on with the next thing. If nothing else is
// left to do, he stays and goes on practicing in the closed shop.
function withWork(s) {
  const isOut = s.list[0] === SHOP.ACTIVITY && leavesLeft(s) === 0;
  return isOut && s.finished < s.list.length - 1 ? withNext(s) : s;
}

const stepOf = (shop, what) => SHOP.UPGRADES[what][shop[what]];

export const coinsOf = ({ shop }) => shop.earned - shop.spent;

// How many more guests the tea chest has leaves for. Exactly 0 once it's empty.
const leavesLeft = ({ shop }) => Math.max(0, stepOf(shop, "chest").has - shop.leavesUsed);

/** Guests an hour right now. 0 while the shop is closed. */
function guestsPerHour(state) {
  const isOpen = activityOf(state) === SHOP.ACTIVITY && !isAsleep(state)
    && oilLeft(state, state.settledAt) > 0 && leavesLeft(state) > 0;
  return isOpen ? stepOf(state.shop, "cup").has * SHOP.GUESTS_PER_CUP : 0;
}

/** The shop after this many more guests. */
function withGuests(shop, guests) {
  return {
    ...shop,
    guests: shop.guests + guests,
    earned: shop.earned + guests * stepOf(shop, "tea").has,
    leavesUsed: shop.leavesUsed + guests,
  };
}

/** Until when a friend's umbrella keeps him dry. 0 without one. */
const dryUntil = ({ outside }) => outside?.umbrella?.until ?? 0;
export const isDry = (state, now) => dryUntil(state) > now;
/** In the hot water. @param outside from any state, or null */
export const isInSpring = (outside) => outside?.place === OUTSIDE.SPRING.place
  && (outside.x - OUTSIDE.SPRING.x) ** 2 + (outside.y - OUTSIDE.SPRING.y) ** 2 < OUTSIDE.SPRING.REACH ** 2;
/** Why it's as good as his room where he sits: "spring", "umbrella" or "clear". null if it isn't. @param state from any player, if he's outside */
export const comfortOf = (state, now) => (isInSpring(state.outside) ? "spring" : isDry(state, now) ? "umbrella" : weatherAt(now) === "clear" ? "clear" : null);
/** Whether the fireflies have come to whoever sits in the bamboo. */
export const hasFireflies = ({ outside, movedAt }, now) => outside?.place === OUTSIDE.SPRING.place && !isInSpring(outside) && now - movedAt >= OUTSIDE.FIREFLIES_MS;

/** Progress per hour from each source, if that source is running. */
export function hourlyRates(state) {
  const inside = oilLeft(state, state.settledAt) > 0 ? 1 : LAMP.EMPTY_SPEED;
  const outside = comfortOf(state, state.settledAt) ? OUTSIDE.DRY_SPEED : OUTSIDE.SPEED;
  const speed = state.outside ? outside : inside;
  return {
    training: isAsleep(state) ? 0 : PROGRESSION.BASE_PER_HOUR * ACTIVITIES[activityOf(state)].yieldMultiplier * speed,
    students: PROGRESSION.BASE_PER_HOUR * STUDENTS.YIELD_SHARE * studentCount(state),
  };
}

/**
 * The core loop. Credits all progress from settledAt to now, to whichever activity was going on.
 * The only function that turns time into progress.
 * Jumps from one change to the next (the oil runs out, the tea leaves run out, an umbrella goes back, an activity reaches its
 * limit, students stop, a student joins), so a month away costs a handful of steps, and one long settle
 * equals many short ones.
 */
export function settle(state, now) {
  if ((state.season ?? 0) < seasonOf(now)) return settle(onTheRoad(state), now);
  let s = state;
  while (s.settledAt < now) s = pass(s, now); // a clock step backwards credits nothing
  return s;
}

/**
 * The reset. It should feel like the first evening, so everything starts over: levels, belts, the shop, the moves, what he found, and who
 * he is. He's asked that again at the front door, and then he's inside. What's on his mind and what he was going to do stay. The server
 * keeps what was before, see worker/store.js.
 */
function onTheRoad(s) {
  const at = Math.max(s.settledAt, SEASON.STARTS_AT);
  const fresh = createState(at);
  return { ...fresh, seed: s.seed, mind: { ...s.mind, round: null }, list: orderOf(s).slice(0, listFits(fresh)) };
}

/** One step of settle(): up to the next change, or to now if nothing changes before that. */
function pass(s, now) {
  const from = s.settledAt;
  const activityId = activityOf(s);
  const hasOil = s.oilUntil > from;
  const { training, students } = hourlyRates(s);
  const limitMs = s.outside ? OUTSIDE.LIMIT_MS : ACTIVITIES[activityId].limitMs;
  const limitAt = isAsleep(s) ? Infinity : Math.max(from, s.startedAt + limitMs);
  const studentsStopAt = s.lastSeenAt + STUDENTS.UNATTENDED_MS;
  const teaching = from < studentsStopAt ? students : 0;

  let until = Math.min(now, limitAt);
  if (hasOil && !s.outside) until = Math.min(until, s.oilUntil);
  if (dryUntil(s) > from) until = Math.min(until, dryUntil(s));
  if (s.outside) until = Math.min(until, nextWeatherAt(from));
  const guestRate = guestsPerHour(s);
  if (guestRate > 0) until = Math.min(until, from + Math.max(1, Math.ceil((leavesLeft(s) * HOUR) / guestRate)));
  if (teaching > 0) until = Math.min(until, studentsStopAt);
  const untilRecruit = nextRecruitProgress(s) - styleProgress(s);
  if (training + teaching > 0 && untilRecruit < Infinity) {
    // Stop on the first whole millisecond at or past the recruit, then continue at the new rate.
    const wait = Math.ceil((untilRecruit * HOUR) / (training + teaching));
    until = Math.min(until, from + Math.max(1, wait));
  }

  const hours = (until - from) / HOUR;
  const trained = (s.progress[activityId] ?? 0) + training * hours;
  const after = {
    ...s,
    settledAt: until,
    oilUntil: hasOil && s.outside ? s.oilUntil + until - from : s.oilUntil, // his lamp at home is turned down
    progress: training > 0 ? { ...s.progress, [activityId]: trained } : s.progress,
    studentProgress: s.studentProgress + teaching * hours,
    // The last millisecond may go past the last leaf, so never more guests than there are leaves.
    shop: guestRate > 0 ? withGuests(s.shop, Math.min(leavesLeft(s), guestRate * hours)) : s.shop,
  };
  if (until !== limitAt) return withWork(after);
  return withWork(s.outside ? { ...after, outside: null, movedAt: until, list: orderOf(s), startedAt: until, finished: 0 } : withNext(after));
}

// Progress at which the next student joins in this style, or Infinity.
function nextRecruitProgress(state) {
  if (state.stylesMastered === 0) return Infinity;
  const step = STUDENTS.LEVELS_PER_RECRUIT;
  const level = (Math.floor(levelOf(state) / step) + 1) * step;
  return level > roadOf(state).top ? Infinity : progressForLevel(level, state.stylesMastered);
}

/** Call whenever the player comes by or does something. Banks progress and starts the list from the top again. */
export function checkIn(state, now) {
  const s = settle(state, now);
  const visit = Math.max(s.lastSeenAt, now);
  return withWork({ ...s, list: orderOf(s), startedAt: visit, finished: 0, lastSeenAt: visit });
}

// ---------------------------------------------------------------------------
// The list, online and offline
// ---------------------------------------------------------------------------

/** How many things fit on this player's list. */
export function listFits(state) {
  return LIST.FITS_AT_FIRST + LIST.PER_BELT * beltsEarned(state);
}

// The list with one activity moved or added to the front. The last one falls off if it doesn't fit.
const startWith = (state, activityId) =>
  [activityId, ...orderOf(state).filter((id) => id !== activityId)].slice(0, listFits(state));

const withList = (s, list, now) => withWork({ ...s, list, listSince: now, finished: 0 });
const withFullChest = (s) => ({ ...s, shop: { ...s.shop, leavesUsed: 0 } });

/** Does this now, and the rest of the list after it, and goes in for it if he's outside. Whoever opens an empty shop brings the leaves along. */
export function setActivity(state, activityId, now) {
  const s = checkIn(state, now);
  if (!isActivity(activityId)) return { ok: false, code: "UNKNOWN_ACTIVITY", state: s };
  const isOut = activityId === SHOP.ACTIVITY && leavesLeft(s) === 0;
  const inside = { ...(isOut ? withFullChest(s) : s), outside: null, movedAt: now };
  return { ok: true, state: withList(inside, startWith(s, activityId), now) };
}

/** What there is to do behind a door: the tea shop, or whichever kind of training comes first on his list. */
export const workBehind = (door, state) => (door === "tea_house" ? SHOP.ACTIVITY
  : orderOf(state).find((id) => id !== SHOP.ACTIVITY) ?? DEFAULT_ACTIVITY);

/**
 * Goes outside, or to another place out there. What's on the list waits until he goes back in. A friend's umbrella comes along, and
 * so does the towel from the hot spring. Whatever else was on his head falls off, also what he pulled in the fields once he sits
 * down somewhere else in the same place. @param at { place, x, y }
 */
export function goOutside(state, at, now) {
  let s = checkIn(state, now);
  if (s.outside?.place === at.place && (s.outside.x !== at.x || s.outside.y !== at.y)) s = withoutHarvest(s);
  const umbrella = isDry(s, now) && { umbrella: s.outside.umbrella };
  const towel = (s.outside?.towel || isInSpring(at)) && { towel: true };
  return { ...s, outside: { ...at, ...umbrella, ...towel }, movedAt: now };
}

const withoutHarvest = (s) => (s.favors.harvest.carrot + s.favors.harvest.radish > 0 ? { ...s, favors: { ...s.favors, harvest: { carrot: 0, radish: 0 } } } : s);

/** He walks over to another place out there, on his feet, so he keeps what's on his head. Does nothing if that's where he is. @param at where somebody rests there */
export const walkTo = (s, at, now) => (s.outside.place === at.place ? s : { ...s, outside: { ...s.outside, ...at }, movedAt: now });

/** The same player with so many coins more. */
export const withCoins = (s, coins) => ({ ...s, shop: { ...s.shop, spent: s.shop.spent - coins } });

/** Replaces the whole list. Time already passed is credited to the old one first. */
export function setList(state, list, now) {
  const s = checkIn(state, now);
  if (!list.every(isActivity)) return { ok: false, code: "UNKNOWN_ACTIVITY", state: s };
  if (list.length === 0) return { ok: false, code: "LIST_EMPTY", state: s };
  if (new Set(list).size < list.length) return { ok: false, code: "LIST_REPEATS", state: s };
  if (list.length > listFits(s)) return { ok: false, code: "LIST_TOO_LONG", state: s };
  return { ok: true, state: withList(s, [...list], now) };
}

/**
 * Replays what somebody did on a page, which may have been offline, then settles to now.
 * @param changes [{ list, agoMs }] for a new list, [{ activityId, agoMs }] for one thing to do now, [{ outside, agoMs }]
 *   for going there, and just [{ agoMs }] for coming by. "How long ago" survives a wrong device clock; a timestamp would not.
 *
 * Each change lands between settledAt (already credited) and now, so it only decides what the
 * server's own elapsed time is spent on. Changes older than the current list or the last visit are
 * skipped, so the latest one wins across devices and a repeated request changes nothing.
 * Every change counts as coming by, so it also starts the list over. That's the one thing taken on
 * trust, and it's worth no more than opening the page would have been.
 */
export function replayChanges(state, changes, now) {
  const timeline = changes
    .map(({ agoMs, ...change }) => ({ ...change, at: Math.min(now, now - agoMs) }))
    .sort((a, b) => a.at - b.at);
  let s = state;
  for (const { list, activityId, outside, at } of timeline) {
    if (outside) {
      if (at > s.movedAt) s = goOutside(s, outside, at);
    } else if (!list && !activityId) {
      if (at > s.lastSeenAt) s = checkIn(s, at);
    } else if (at > s.listSince) {
      const result = list ? setList(s, list, at) : setActivity(s, activityId, at);
      if (result.ok) s = result.state;
    }
  }
  return settle(s, now);
}

/**
 * What's on the list and when, if nobody comes by, in the order the player made it. It runs the same clock
 * as settle(), so it knows when the leaves will be gone.
 * @returns [{ id, startsAt, endsAt, runsOut }], where runsOut means that what it needs is gone before its
 *   limit, and [{ id, finished: true }] for what has had its turn or can't be done right now
 */
export function planOf(state) {
  const turns = {};
  let s = state;
  while (s.outside) s = pass(s, Infinity); // it all starts once he's home
  while (!isAsleep(s)) {
    const { list: [id], startedAt: startsAt, finished } = s;
    while (s.finished === finished) s = pass(s, Infinity);
    turns[id] = { startsAt, endsAt: s.startedAt, runsOut: s.startedAt < startsAt + ACTIVITIES[id].limitMs };
  }
  return orderOf(state).map((id) => ({ id, ...(turns[id] ?? { finished: true }) }));
}

// ---------------------------------------------------------------------------
// The oil: filling up, and what friends do
// ---------------------------------------------------------------------------

/** How much oil this player's lamp holds, in hours of burning. */
export function tankOf(state) {
  return LAMP.TANKS.filter(({ belt }) => BELT_IDS.indexOf(belt) <= beltsEarned(state)).at(-1).holdsMs;
}

const roomIn = (state, now) => Math.max(0, tankOf(state) - oilLeft(state, now));

/** What's left to pour today. It starts over every day and doesn't add up. */
export function oilForToday(state, now) {
  return Math.max(0, LAMP.OIL_PER_DAY_MS - todayOf(state, now).pouredMs);
}

export function drainsLeft(state, now) {
  return Math.max(0, FRIENDS.DRAINS_PER_DAY - todayOf(state, now).drains);
}

// Less than a minute of oil isn't worth a trip, and would only make the numbers on screen look wrong.
const isWorthIt = (ms) => ms >= MINUTE;

/** Why `giver` can't pour oil into this lamp, or null if they can. Both states are from now. */
function pourRefusal(giver, lamp, now, full) {
  if (!isWorthIt(oilForToday(giver, now))) return "NO_OIL_LEFT";
  return isWorthIt(roomIn(lamp, now)) ? null : full;
}

const withPoured = (state, ms, now) => {
  const today = todayOf(state, now);
  return { ...state, today: { ...today, pouredMs: today.pouredMs + ms } };
};
const withOil = (state, ms, now) => ({ ...state, oilUntil: now + Math.max(0, oilLeft(state, now) + ms) });

/** Fills up your own lamp, as far as today's oil goes. Nothing is wasted, however often you do it. */
export function fillLamp(state, now) {
  const s = checkIn(state, now);
  const code = pourRefusal(s, s, now, "LAMP_FULL");
  if (code) return { ok: false, code, state: s, ms: 0 };
  const ms = Math.min(roomIn(s, now), oilForToday(s, now));
  return { ok: true, state: withOil(withPoured(s, ms, now), ms, now), ms };
}

/**
 * Pours some of my oil into a friend's lamp: what a flask holds, or less if there's less room.
 * The caller must pass two different players, each with all earlier events applied. So for drain().
 * @returns {{ ok, code?, me, them, ms }}
 */
export function pourFor(me, them, now) {
  const mine = checkIn(me, now);
  const theirs = settle(them, now); // not a visit by them, so lastSeenAt stays
  const code = pourRefusal(mine, theirs, now, "THEIR_LAMP_FULL");
  if (code) return { ok: false, code, me: mine, them: theirs, ms: 0 };
  const ms = Math.min(FRIENDS.POUR_MS, roomIn(theirs, now), oilForToday(mine, now));
  return { ok: true, me: withPoured(mine, ms, now), them: withOil(theirs, ms, now), ms };
}

/**
 * My cat licks oil out of someone's lamp. They keep everything earned up to now.
 * A refused attempt doesn't count.
 */
export function drain(me, them, now) {
  const mine = checkIn(me, now);
  const theirs = settle(them, now);
  const ms = Math.min(FRIENDS.DRAIN_MS, oilLeft(theirs, now));
  const code = drainsLeft(mine, now) === 0 ? "CAT_IS_FULL" : ms === 0 && "THEIR_LAMP_EMPTY";
  if (code) return { ok: false, code, me: mine, them: theirs, ms: 0 };
  const today = todayOf(mine, now);
  return {
    ok: true, me: { ...mine, today: { ...today, drains: today.drains + 1 } }, them: withOil(theirs, -ms, now), ms,
  };
}

/** Says who he is, once and for all. It changes how he looks and what people call him, and nothing else. @param skin from shared/skins.js */
export function arriveAs(state, skin, now) {
  const s = checkIn(state, now);
  return s.skin ? { ok: false, code: "ALREADY_SOMEBODY", state: s } : { ok: true, state: { ...s, skin } };
}

// ---------------------------------------------------------------------------
// What friends do to whoever sits outside
// ---------------------------------------------------------------------------

export const umbrellasLeft = (state, now) => Math.max(0, FRIENDS.UMBRELLAS_PER_DAY - todayOf(state, now).umbrellas);

/** Why somebody can't have my umbrella, or null. @param left how many I have */
function umbrellaRefusal(left, them, now) {
  if (!them.outside) return "THEY_ARE_INSIDE";
  if (isInSpring(them.outside)) return "IN_HOT_WATER";
  if (isDry(them, now)) return "ALREADY_DRY";
  return left === 0 ? "UMBRELLA_IS_OUT" : null;
}
/** And why I can't put anything on their head. @param by my id */
function headRefusal({ outside }, by) {
  if (!outside) return "THEY_ARE_INSIDE";
  const { head = [] } = outside;
  return head.some((thing) => thing.by === by) ? "ALREADY_ON_HEAD" : head.length >= FRIENDS.HEAD_HOLDS ? "HEAD_IS_FULL" : null;
}

/**
 * My umbrella for a friend who sits outside. Like pourFor(), and for two different players.
 * @param by my id
 * @returns {{ ok, code?, me, them, ms }}
 */
export function lendUmbrella(me, them, by, now) {
  const mine = checkIn(me, now);
  const theirs = settle(them, now);
  const code = umbrellaRefusal(umbrellasLeft(mine, now), theirs, now);
  if (code) return { ok: false, code, me: mine, them: theirs };
  const today = todayOf(mine, now);
  return {
    ok: true, me: { ...mine, today: { ...today, umbrellas: today.umbrellas + 1 } }, ms: FRIENDS.UMBRELLA_MS,
    them: { ...theirs, outside: { ...theirs.outside, umbrella: { by, until: now + FRIENDS.UMBRELLA_MS } } },
  };
}

/** Something on the head of a friend who sits outside, on top of what's there. @param what a name from ON_HEADS in shared/world.js */
export function putOnHead(me, them, what, by, now) {
  const mine = checkIn(me, now);
  const theirs = settle(them, now);
  const code = headRefusal(theirs, by);
  if (code) return { ok: false, code, me: mine, them: theirs };
  const { outside } = theirs;
  return { ok: true, me: mine, them: { ...theirs, outside: { ...outside, head: [...(outside.head ?? []), { what, by }] } } };
}

/** What I can do for somebody out there right now: why not, or null. @param friend { outside } @param summary mine, from describe() */
export const refusalsOutside = (friend, summary, by, now) => ({
  umbrella: umbrellaRefusal(summary.umbrellasLeft, friend, now),
  head: headRefusal(friend, by),
});

// ---------------------------------------------------------------------------
// The tea shop: filling the chest, and buying things
// ---------------------------------------------------------------------------

/** Why the tea chest can't be filled now, or null if it can. Less than one guest's leaves isn't worth a trip. */
const chestRefusal = (s) => (leavesLeft(s) > stepOf(s.shop, "chest").has - 1 ? "CHEST_FULL" : null);

/** Fills up the tea chest. If the shop was waiting for that, he goes back to it. */
export function fillChest(state, now) {
  const s = settle(state, now);
  const code = chestRefusal(s);
  return code ? { ok: false, code, state: checkIn(s, now) } : { ok: true, state: checkIn(withFullChest(s), now) };
}

/** What the next step of this would be, and why it can't be bought now. Null once there's nothing left to buy. */
function nextStep({ shop, ...state }, what) {
  const step = shop[what] + 1, next = SHOP.UPGRADES[what][step];
  if (!next) return null;
  let refusal = coinsOf({ ...state, shop }) < next.price ? "NOT_ENOUGH_COINS" : null;
  if (what === "cup" && next.has > stepOf(shop, "table").has * SHOP.CUPS_PER_TABLE) refusal = "NO_ROOM_FOR_CUPS";
  return { step, ...next, refusal };
}

/**
 * A bigger tea chest comes full.
 * @param what a key of SHOP.UPGRADES
 * @param step which step of it. Naming it means that a repeated request can't buy two
 */
export function buy(state, what, step, now) {
  const s = checkIn(state, now);
  if (!Object.hasOwn(SHOP.UPGRADES, what)) return { ok: false, code: "UNKNOWN_UPGRADE", state: s };
  const next = nextStep(s, what);
  const code = next === null || step !== next.step ? "ALREADY_BOUGHT" : next.refusal;
  if (code) return { ok: false, code, state: s };
  const bought = { ...s, shop: { ...s.shop, [what]: step, spent: s.shop.spent + next.price } };
  return { ok: true, state: what === "chest" ? checkIn(withFullChest(bought), now) : bought };
}

// ---------------------------------------------------------------------------
// The drinks machines
// ---------------------------------------------------------------------------
// Chance comes in as `dice`, a function returning [0, 1), and what there is to get as `finds`, { [id]: { kind } } from shared/finds.js.

const isMachine = (place) => typeof place === "string" && Object.hasOwn(MACHINE.CHANCES, place);
const sumOf = ({ trade, useful, joke }) => trade + useful + joke;

/** One thing of the kind that `roll`, from 0 to the sum of the chances, falls on. */
function thingFor(place, roll, { dice, finds }) {
  const { trade, useful } = MACHINE.CHANCES[place];
  const kind = roll < trade ? "trade" : roll < trade + useful ? "useful" : "joke";
  const ids = Object.keys(finds).filter((id) => finds[id].kind === kind);
  return ids[Math.floor(dice() * ids.length)];
}

// Out of the warm soup or under his own small umbrella. A friend's umbrella that lasts longer stays as it is. `small`: it can be seen.
function keptDry(s, ms, now, small = false) {
  if (!s.outside || dryUntil(s) >= now + ms) return s;
  return { ...s, outside: { ...s.outside, umbrella: { by: null, until: now + ms, ...(small && { small }) } } };
}

/** Takes in what came out. Some of it is used up at once, and the rest is kept. */
function receive(s, id, now) {
  if (id === "bigger_coin") return withCoins(s, MACHINE.BIGGER_COIN);
  if (id === "tea_leaves") return { ...s, shop: { ...s.shop, leavesUsed: Math.max(0, s.shop.leavesUsed - MACHINE.LEAVES) } };
  if (id === "corn_soup") return keptDry(s, MACHINE.SOUP_MS, now);
  if (id === "small_umbrella") return keptDry(s, MACHINE.UMBRELLA_MS, now, true);
  return { ...s, things: { ...s.things, [id]: (s.things?.[id] ?? 0) + 1 } };
}

/**
 * A coin into the machine at `place`, and the can in this slot.
 * @param options { gone: slots the others took there today, dice, finds }
 * @returns {{ ok, code?, state, can?: { what: id | null } }} what: null when nothing came. Then the machine owes him
 */
export function buyCan(state, place, slot, { gone = [], dice, finds }, now) {
  const s = checkIn(state, now);
  const no = (code) => ({ ok: false, code, state: s });
  if (!isMachine(place) || !Number.isInteger(slot) || slot < 0 || slot >= MACHINE.CANS) return no("UNKNOWN_CAN");
  if (s.outside?.place !== place) return no("NOT_THERE");
  const cans = todayCans(s, now);
  if (gone.includes(slot) || cans[place].includes(slot)) return no("CAN_GONE");
  if (cans[place].length >= MACHINE.PER_DAY) return no("NO_MORE_CANS");
  if (coinsOf(s) < MACHINE.PRICE) return no("NOT_ENOUGH_COINS");
  const roll = dice() * 100;
  const what = roll < sumOf(MACHINE.CHANCES[place]) ? thingFor(place, roll, { dice, finds }) : null;
  const paid = {
    ...s, shop: { ...s.shop, spent: s.shop.spent + MACHINE.PRICE },
    cans: { ...cans, [place]: [...cans[place], slot], owes: what === null ? place : null },
  };
  return { ok: true, state: what === null ? paid : receive(paid, what, now), can: { what } };
}

/**
 * A kick, for a machine that took the coin and gave nothing.
 * @returns {{ ok, code?, state, can?: { what: id | "coin_back" | null, more?: id } }}
 */
export function kickMachine(state, place, { dice, finds }, now) {
  const s = checkIn(state, now);
  const cans = todayCans(s, now);
  if (!isMachine(place) || cans.owes !== place || s.outside?.place !== place) return { ok: false, code: "NOTHING_OWED", state: s };
  const settled = { ...s, cans: { ...cans, owes: null } };
  const { nothing, coin_back: coinBack, second } = MACHINE.KICK;
  const roll = dice() * 100;
  if (roll < nothing) return { ok: true, state: settled, can: { what: null } };
  if (roll < nothing + coinBack) {
    return { ok: true, state: withCoins(settled, MACHINE.PRICE), can: { what: "coin_back" } };
  }
  const any = () => thingFor(place, dice() * sumOf(MACHINE.CHANCES[place]), { dice, finds });
  const what = any();
  const more = dice() * 100 < second ? any() : undefined;
  const got = receive(settled, what, now);
  return { ok: true, state: more ? receive(got, more, now) : got, can: { what, ...(more && { more }) } };
}

// ---------------------------------------------------------------------------
// Everything a player may want to see, in one place
// ---------------------------------------------------------------------------

/**
 * Whether there's anything to tell about the time in between. Then "While you were away..." opens by itself.
 * @param recap { since, lamp } from the server
 */
export function wasAway(state, recap, now) {
  if (recap.lamp.length > 0) return true;
  const started = styleProgress(state) > 0; // someone who has never trained has missed nothing
  return started && now - recap.since >= TIMING.RECAP_AFTER_MS;
}

// Where `progress` stands between two levels.
function levelProgress(progress, stylesMastered, { top }) {
  const level = levelFromProgress(progress, stylesMastered, top);
  const start = progressForLevel(level, stylesMastered);
  const size = progressForLevel(level + 1, stylesMastered) - start;
  return { level, into: progress - start, size, maxed: level === top };
}

/**
 * Display values, derived from state. The page, the Discord cards and the API all show these,
 * so they can't disagree.
 */
export function describe(state, now) {
  const s = settle(state, now);
  const leftMs = oilLeft(s, now);
  const holdsMs = tankOf(s);
  const todayMs = oilForToday(s, now);
  return {
    ...levelProgress(styleProgress(s), s.stylesMastered, roadOf(s)),
    rank: rankOf(s),
    skin: s.skin,
    belt: beltOf(s),
    nextBelt: nextBeltOf(s),
    isDone: canPrestige(s), // the top for now
    startsOverAt: seasonOf(now) < ROADS.length - 1 ? SEASON.STARTS_AT : null, // when everybody begins again at level 1, as long as that's still to come
    activityId: activityOf(s),
    weather: weatherAt(now),
    outside: s.outside && { ...s.outside, until: s.startedAt + OUTSIDE.LIMIT_MS }, // and when he'd go home by himself
    list: planOf(s),
    listFits: listFits(s),
    asleep: isAsleep(s),
    activities: Object.keys(ACTIVITIES).map((id) => ({
      id,
      progress: s.progress[id] ?? 0,
      ...levelProgress(s.progress[id] ?? 0, 0, roadOf(s)),
    })),
    perHour: hourlyRates(s).training,
    oil: {
      leftMs,
      until: s.oilUntil,
      holdsMs,
      share: leftMs / holdsMs,
      todayMs,                        // what's left to pour today
      refusal: pourRefusal(s, s, now, "LAMP_FULL"), // why it can't be filled up now, or null
      fillMs: Math.min(holdsMs - leftMs, todayMs),  // what filling it up would pour in
    },
    drainsLeft: drainsLeft(s, now),
    umbrellasLeft: umbrellasLeft(s, now),
    nextDayAt: nextDayAt(now),
    coins: coinsOf(s),
    shop: describeShop(s),
    machine: describeMachine(s, now),
    things: s.things ?? {},                           // what he keeps out of the machines
  };
}

function describeMachine(s, now) {
  const cans = todayCans(s, now);
  return {
    price: MACHINE.PRICE,
    left: Object.fromEntries(Object.keys(MACHINE.CHANCES).map((place) => [place, MACHINE.PER_DAY - cans[place].length])), // for him, today
    owes: cans.owes,                                // the place whose machine owes him a kick's worth, or null
  };
}

function describeShop(s) {
  const perHour = guestsPerHour(s), pays = stepOf(s.shop, "tea").has;
  return {
    cups: stepOf(s.shop, "cup").has,
    tables: stepOf(s.shop, "table").has,
    pays,                                       // coins from every guest
    chestHolds: stepOf(s.shop, "chest").has,
    leavesLeft: leavesLeft(s),
    refusal: chestRefusal(s),                   // why the chest can't be filled now, or null
    guestsPerHour: perHour,                     // 0 while it's closed
    coinsPerHour: perHour * pays,
    guests: s.shop.guests,
    next: Object.fromEntries(Object.keys(SHOP.UPGRADES).map((what) => [what, nextStep(s, what)])),
  };
}

// ---------------------------------------------------------------------------
// After the black belt
// ---------------------------------------------------------------------------
// The math for what follows the top: only scripts/simulate.js calls it. The Worker won't
// until there's something for a Sensei to do. Players who get there early keep earning, and prestige()
// carries everything past the threshold forward, so nobody loses anything by waiting.

export function canPrestige(state) {
  return styleProgress(state) >= progressForLevel(roadOf(state).top, state.stylesMastered);
}

/**
 * Completes the style and starts the next one.
 *  Resets:   level within the style.
 *  Persists: rank, students, the tank and its oil, each activity's own progress, daily counters,
 *            and any progress past the threshold.
 */
export function prestige(state, now) {
  const s = checkIn(state, now);
  if (!canPrestige(s)) return { ok: false, code: "REQUIREMENT_NOT_MET", state: s };
  return {
    ok: true,
    state: {
      ...s,
      spentProgress: s.spentProgress + progressForLevel(roadOf(s).top, s.stylesMastered),
      stylesMastered: s.stylesMastered + 1,
    },
  };
}
