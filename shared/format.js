// shared/format.js: wording shared by the Discord cards and the web page. No rules live here.
import { MIND } from "./mind.js";
import { ACTIVITIES, DAY, FRIENDS, HOUR, NOTES, RANKS, SHOP, comfortOf, isInYard, weatherAt } from "./rules.js";
import { titleOf } from "./skins.js";
import { wordsAt } from "./weather.js";
import { ON_HEADS } from "./world.js";

/** 3h 12m, 45m, or "under a minute" */
export function duration(ms, { inDays = true } = {}) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return "under a minute";
  const days = inDays ? Math.floor(minutes / 1440) : 0;
  const hours = Math.floor(minutes / 60) - days * 24;
  const parts = days > 0 ? [[days, "d"], [hours, "h"]] : [[hours, "h"], [minutes % 60, "m"]];
  return parts.filter(([n]) => n > 0).map(([n, unit]) => `${n}${unit}`).join(" ");
}

/** Like duration(), but a day stays 24h. For oil, which comes in hours. */
export const hours = (ms) => duration(ms, { inDays: false });

/** "7h 30m of oil" */
export const oilText = (ms) => `${hours(ms)} of oil`;

/** What the first note says about the lamp. It burns from the start, and somebody may read that note a day later. @param oil from describe() */
export const firstOilText = ({ leftMs, holdsMs }) => {
  if (leftMs === 0) return "It's empty by now, so that comes first.";
  return holdsMs - leftMs < HOUR ? `It's full now, which lasts ${hours(holdsMs)}.` : `There's ${oilText(leftMs)} left in it.`;
};

/** 12,345 */
export const amount = (n) => Math.floor(n).toLocaleString("en-US");

export const activityName = (id) => ACTIVITIES[id]?.name ?? id;

/** What all of it is for. The welcome on the page and the first DM both start with this. */
export const GOAL = "You start with a white belt. Every belt brings a new name, and at the end of the road "
  + "you're the sensei.";

/** "Deshi (pupil)", or only the name where it says it all. @param title from titleOf() */
export const rankName = ({ name, means }) => (means ? `${name} (${means})` : name);
/** The same at the start of a sentence. */
export const atStart = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the next belt is, and when. Empty once it's black. */
export function nextBeltText({ nextBelt, skin, rank }) {
  if (!nextBelt) return "";
  const [now, then] = [rank, RANKS.find(({ belt }) => belt === nextBelt.id)].map((one) => titleOf({ skin, rank: one }));
  return `The ${nextBelt.id} belt comes at level ${nextBelt.level}, ${then.name === now.name ? `and they'll still call you ${now.name}` : `and with it a new name: ${rankName(then)}`}.`;
}

/** What there is to buy for the tea shop. `brings` says what the next step of it does. */
export const UPGRADES = {
  cup: { name: "Another cup", brings: () => `${SHOP.GUESTS_PER_CUP} more guests an hour` },
  table: { name: "Another table", brings: () => `room for ${SHOP.CUPS_PER_TABLE} more cups` },
  tea: { name: "Better tea", brings: ({ has }) => `every guest pays ${has} coins` },
  chest: { name: "A bigger tea chest", brings: ({ has }) => `leaves for ${has} guests` },
};

/** What the shop is doing right now. @param s from rules.describe() */
export function shopText({ shop, activityId, oil, asleep }) {
  if (shop.guestsPerHour > 0) {
    return `Open. ${shop.guestsPerHour} guests an hour bring ${shop.coinsPerHour} coins. The leaves last for another ${hours((shop.leavesLeft / shop.guestsPerHour) * HOUR)}.`;
  }
  if (shop.leavesLeft === 0) return "Closed, because the tea leaves are gone. Fill the chest to open it again.";
  if (activityId !== SHOP.ACTIVITY || asleep) return "Closed. Guests come while your student is running it.";
  return oil.leftMs === 0 ? "Closed, because there's no oil in the lamp." : "Closed.";
}

/** What it's called when he trains by himself in front of the dojo. The joke is OgBlackDragon's, and the Japanese word is the real one. */
export const ALONE = "Yard Work";
export const SUBURI = { written: "素振り", said: "suburi", doing: "swinging a wooden sword at nobody" };
/** What he does where he is outside. @param outside from any state. @returns { does: "meditate", isTraining } */
export const outThere = (outside) => (isInYard(outside) ? { does: "train", isTraining: true } : { does: "meditate", isTraining: false });

/** What it's worth to be outside. @param s from rules.describe(), while he's out there */
export function outsideText({ oil, outside }, now) {
  const comfort = comfortOf({ outside }, now);
  if (comfort === "spring") return "As fast as in your room, because the water is hot and nobody says a word.";
  if (comfort === "clear") return "As fast as in your room, because the sky is clear tonight. Your lamp at home waits for you.";
  if (comfort) return `As fast as in your room, because ${wordsAt(now)[outside.umbrella.by ? "helps" : "helpsItself"](hours(outside.umbrella.until - now))}.`;
  return oil.leftMs > 0
    ? "Half as fast as in your room. Your lamp at home waits for you."
    : "As fast as in your room, because your lamp is empty.";
}

/** What an umbrella is good for when a friend gets it now. */
export const giftText = (now) => (weatherAt(now) === "clear"
  ? `Nobody needs one on a clear night, but it stays with them for ${hours(FRIENDS.UMBRELLA_MS)}, whatever comes after.`
  : `With it, it's as fast as in a room, for ${hours(FRIENDS.UMBRELLA_MS)}.`);

/** "a radish, a sardine and the cat", from the bottom up. @param head from state.outside. Skips what only a newer version knows */
export function headText(head) {
  const names = (head ?? []).map(({ what }) => ON_HEADS[what]).filter(Boolean);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "";
}

/** What keeps the shop closed after some time away, if it's the leaves. Otherwise nothing. @param s from rules.describe() */
export const leavesNews = ({ shop, list }) => (shop.leavesLeft === 0 && list.some(({ id }) => id === SHOP.ACTIVITY)
  ? "The tea leaves are gone, so your shop is closed."
  : "");

/** What's under the button that fills the tea chest. */
export const chestText = ({ refusal, leavesLeft, chestHolds }) => (refusal === null
  ? `Leaves for ${amount(chestHolds - leavesLeft)} guests`
  : "It's full");

/** What somebody did at a friend's, to follow their name. `at` is when: that day's weather counts. @param whose "your" or "Mira's" */
export function lampDeed({ kind, ms, isOpen, isWon, what, at }, whose) {
  if (kind === "umbrella") return wordsAt(at ?? Date.now()).deed(whose);
  if (kind === "head") return `put ${ON_HEADS[what] ?? "something"} on ${whose} head.`;
  if (kind === "sparred") return isWon ? `got past ${whose} kata.` : `ran into ${whose} kata, and lost.`;
  if (kind === "visited") return `came by ${whose} tea shop${isOpen ? " for a cup of tea." : ", but it was closed."}`;
  return kind === "drained" ? `drained ${oilText(ms)} from ${whose} lamp, and blames the cat.` : `poured ${oilText(ms)} into ${whose} lamp.`;
}

/** How a friend's tea shop is doing. @param friend an entry of GET /api/players @param clean escapes names for wherever they'll be shown */
export function friendsShopText({ name, activityId, asleep, outside, shop }, hasOil, clean = (text) => text) {
  if (shop.guestsPerHour > 0 && hasOil) return `Open. ${shop.guestsPerHour} guests come every hour.`;
  if (outside) return `Closed. ${clean(name)} is ${outThere(outside).isTraining ? SUBURI.doing : "out for a walk"}.`;
  if (asleep) return `Closed. ${clean(name)} is asleep.`;
  if (activityId !== SHOP.ACTIVITY) return `Closed. ${clean(name)} is ${ACTIVITIES[activityId].doing}.`;
  return hasOil ? "Closed. The tea leaves are gone." : "Closed. There's no oil in the lamp.";
}

/** How far somebody is with a deck of flashcards. @param deck { many, known, due, fresh } from worker/decks.js */
export const deckText = ({ many, known, due, fresh }) => [
  `${many} cards`, due > 0 && `${due} due again`, fresh > 0 && (fresh === many ? "all new" : `${fresh} new`), known > 0 && `${known} known well`,
].filter(Boolean).join(", ");

/** What's in a tea shop, as in "1 table and 2 cups". */
export const shopSize = ({ tables, cups }) => `${tables} ${tables === 1 ? "table" : "tables"} and ${cups} ${cups === 1 ? "cup" : "cups"}`;

/** 3 days, or hours on the last one. */
const daysText = (ms) => {
  const days = Math.round(ms / DAY);
  return ms < DAY - HOUR / 2 ? duration(ms) : `${days} ${days === 1 ? "day" : "days"}`;
};

/** What everybody is told once the real road has begun. */
export const NEW_ROAD = {
  title: "Day one",
  says: "The rehearsal is over, and the real road has begun. Everybody started again at level 1, with a full lamp. It's half a year to "
    + "Sensei from here, and a belt every 30 levels.",
  keeps: "What's on your mind is still there, and whatever you know by heart. So are your flashcards.",
  /** For whoever comes by later. Training doesn't wait for anybody. */
  early: (level) => (level > 1 ? `The training didn't wait for you, by the way. You're at level ${level} already.` : null),
};
/** And before that. @param when such as "Sunday, 12:00 PM" */
export const rehearsalText = (when) => `This is still the rehearsal. Everybody begins again at level 1 on ${when}, and then the real road starts.`;

/** How far somebody is with a text they learn by heart. @param one { stage, isByHeart, next } from describeMind() */
export function heartText({ stage, isByHeart, next }, now) {
  if (isByHeart) return next > now ? `by heart, back in ${daysText(next - now)}` : "by heart, and due again";
  return stage === 0 ? "new" : `${stage} of ${MIND.STAGES}`;
}

/** And after a good round: what comes next. */
export function nextVerseText({ stage, isByHeart, next }, now) {
  if (isByHeart) return `You know this one by heart. It comes back in ${daysText(next - now)}.`;
  return stage >= MIND.STAGES - 1 ? "Next time all of it is missing." : "Next time more of it is missing.";
}

export const NO_NOTES = "None right now. Whoever comes by, pours oil into your lamp, drains it or tries your kata leaves one here.";
export const READ_NOTES = `Once you've read them they stay for ${NOTES.READ_KEPT_MS / DAY} days. Then they're gone.`;

/** What somebody did while you were away, to follow their name. @param note an entry of the log */
export function noteText(note) {
  if (note.kind === "blew_out") return "blew out your lamp."; // that was before the light stayed on
  return `${lampDeed(note, "your")}${note.kind === "sparred" ? ` ${broomText(note.isWon)}` : ""}`;
}

/** What it costs to lose a bout, for whoever reads it. @param isMine true if they're the one who lost */
const broomText = (isMine) => (isMine ? "So you have the broom today." : "So they have the broom today.");

/** Who sweeps the training ground today. @param sweeps from standings() in shared/kata.js @param myId who reads it */
export function sweepsText(sweeps, myId, clean = (text) => text) {
  if (!sweeps) return "";
  const { loser, winner } = sweeps;
  const name = ({ id, name: called }) => (id === myId ? "you" : clean(called));
  return `${loser.id === myId ? "You have" : `${name(loser)} has`} the broom today, after losing to ${name(winner)}.`;
}

/** How somebody's kata did in the last seven days. @param kata { held, passed } */
export const kataRecord = ({ held, passed }) => (held + passed === 0 ? "Nobody has tried it this week" : `This week it held ${held} of ${held + passed} times`);

/** One entry of everyone's log as a sentence. @param clean escapes names for wherever they'll be shown */
export function logSentence(entry, clean = (text) => text) {
  const actor = clean(entry.actor.name);
  switch (entry.kind) {
    case "joined":
      return `${actor} joined the dojo.`;
    case "ranked_up": {
      const rank = RANKS.find(({ id }) => id === entry.rankId);
      if (!rank) return `${actor} has a new name.`; // from a newer version than this page
      return rank.belt ? `${actor} earned the ${rank.belt} belt and is called ${rankName(titleOf({ skin: entry.skin, rank }))} now.` : `${actor} came home, and is the sensei now.`;
    }
    case "drained":
    case "helped":
    case "visited":
    case "umbrella":
    case "head":
    case "sparred":
      return `${actor} ${lampDeed(entry, `${clean(entry.target.name)}'s`)}`;
    case "blew_out": // from before the light stayed on
      return `${actor} blew out ${clean(entry.target.name)}'s lamp.`;
    default:
      return `${actor} did something new.`; // written by a newer version than this page
  }
}
