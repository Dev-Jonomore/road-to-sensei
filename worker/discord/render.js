// worker/discord/render.js: turns game data into Discord messages.
import { CABINETS } from "../../shared/arcade.js";
import * as rules from "../../shared/rules.js";
import {
  GOAL, UPGRADES, activityName, amount, chestText, deckText, duration, lampDeed, leavesNews, logSentence, nextBeltText, noteText, oilText,
  ALONE, SUBURI, friendsShopText, giftText, headText, heartText, kataRecord, nextVerseText, rehearsalText, NEW_ROAD, NO_NOTES, READ_NOTES, outThere, outsideText, rankName, shopSize, shopText, sweepsText,
} from "../../shared/format.js";
import { CARDS, askOf, describeCards } from "../../shared/cards.js";
import { describeFavors, placesToLook } from "../../shared/favors.js";
import { CUTS, FAMILIES, KATA, MOVES, SPAR, arrowsOf, cutsInAll, describeKata } from "../../shared/kata.js";
import { MIND, describeMind, piecesOf, progressOf, thoughtAt } from "../../shared/mind.js";
import { FINDS } from "../../shared/finds.js";
import { NEIGHBORS, POTS, SERVE, cupAt, describeServing, sayingOf } from "../../shared/serve.js";
import { SKINS, skinOf, titleOf } from "../../shared/skins.js";
import { STORY } from "../../shared/story.js";
import { HAIKU } from "../../shared/verses.js";
import { VERSIONS, shortVersion } from "../../shared/versions.js";
import { saysAt, wordsAt } from "../../shared/weather.js";
import { ON_HEADS, PLACES, restIn } from "../../shared/world.js";
import { GameError } from "../errors.js";

const ROW = 1, BUTTON = 2, SELECT = 3, TEXT_INPUT = 4, LABEL = 18; // component types
const PRIMARY = 1, SECONDARY = 2, LINK = 5;                        // button styles
const FLAME = 0xff9152;                                            // the lamp's orange
const MAX_OPTIONS = 25, MAX_ROW_BUTTONS = 5, MAX_ACTIVITY_ROWS = 3, MAX_DESCRIPTION = 4096;
const MAX_SPAR_BUTTONS = 20;                                       // with more friends than that it's a menu

// Every part is always set, because updating a message keeps any part that's left out.
const message = ({ content = "", embeds = [], components = [] }) =>
  ({ content, embeds, components, allowed_mentions: { parse: [] } });

/** Escapes names and notes, so they can't format a message or mention anyone. */
export const plain = (text) => text.replace(/[!-/:-@[-`{-~]/g, "\\$&"); // all ASCII punctuation
// Never half an emoji: Discord wouldn't take that.
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, "")}…` : text);
const quote = (note) => (note ? `\n> ${plain(note)}` : "");

/** A time Discord shows in each reader's own time zone. "R" is relative, "t" a clock time. */
export const at = (ms, style = "R") => `<t:${Math.floor(ms / 1000)}:${style}>`;

const colorOf = (activityId) => parseInt(rules.ACTIVITIES[activityId].color.slice(1), 16);

function bar(share, width = 12) {
  const full = Math.max(0, Math.min(width, Math.round(share * width)));
  return "▰".repeat(full) + "▱".repeat(width - full);
}

/** The oil that's left, as the six panes of the lamp in the picture. */
function panes(share) {
  const lit = Math.max(0, Math.min(6, Math.ceil(share * 6)));
  return "🟧".repeat(lit) + "⬛".repeat(6 - lit);
}

const button = (custom_id, label, { style = SECONDARY, emoji, disabled = false } = {}) =>
  ({ type: BUTTON, style, custom_id, label, disabled, ...(emoji && { emoji: { name: emoji } }) });
const row = (...components) => ({ type: ROW, components });

// ---------------------------------------------------------------------------
// The status card: everything the web page shows, with a button for everything it does
// ---------------------------------------------------------------------------

export function statusCard(snapshot, origin, headline = "") {
  const { player, summary: s, serverTime: now } = snapshot;
  const activity = rules.ACTIVITIES[s.activityId];
  const ids = Object.keys(rules.ACTIVITIES);
  const kata = describeKata(snapshot.state, now);
  const hasKata = kata.offer !== null || (s.activityId === KATA.ACTIVITY && kata.roundsLeft > 0);
  const mind = describeMind(snapshot.state, now);
  const isMeditating = s.activityId === MIND.ACTIVITY;
  // Private, like the rest of this card: in a server it's only ever an ephemeral message.
  const thought = isMeditating && thoughtAt(mind, now);
  const deeds = [
    button("fill", "Fill your lamp", {
      emoji: "🏮", style: s.oil.leftMs > 0 ? SECONDARY : PRIMARY, disabled: s.oil.refusal !== null,
    }),
    button("list", "Change the list", { emoji: "📋" }),
    button("shop", "Tea shop", { emoji: "🍵" }),
    button("lamps", "Friends' lamps", { emoji: "🐈" }),
    ...(hasKata ? [button("kata", "Kata", { emoji: "🥋" })] : []),
    ...(isMeditating && mind.roundsLeft > 0 ? [button("mind", "Meditate", { emoji: "🧘" })] : []),
    ...(s.activityId === SERVE.ACTIVITY && mind.roundsLeft > 0 ? [button("serve", "Serve tea", { emoji: "🫖" })] : []),
  ];
  return message({
    embeds: [{
      title: `${plain(player.name)} · ${titleOf(s).name}, level ${s.level}`,
      thumbnail: { url: origin + portraitOf(skinOf(s), s.belt) },
      color: colorOf(s.activityId),
      description: [headline, recapText(snapshot), levelText(s), thought && thoughtLine(thought)].filter(Boolean).join("\n\n"),
      fields: [
        {
          name: "Training",
          value: `${activity.emoji} **${activity.name}**, ${outThere(s.outside).isTraining ? SUBURI.doing : activity.doing}${s.outside ? `. You're outside: ${lowerFirst(PLACES[s.outside.place].name)}` : ""}\n`
            + `+${amount(s.perHour)} an hour${slowText(s, now)}\n${planLines(s).join("\n")}`,
        },
        { name: "Lamp", value: lampText(s, now) },
        { name: "Tea shop", value: `🪙 ${amount(s.coins)} coins\n${shopText(s)}` },
        {
          name: "Progress",
          value: s.activities.map((a) =>
            `${rules.ACTIVITIES[a.id].emoji} ${activityName(a.id)}: level ${a.level}, ${amount(a.progress)} earned`).join("\n"),
        },
      ],
      ...pictureOf(s, origin, now),
    }],
    components: [
      ...chunk(ids, MAX_ROW_BUTTONS).slice(0, MAX_ACTIVITY_ROWS).map((group) => row(...group.map((id) =>
        button(`train:${id}`, activityName(id), {
          emoji: rules.ACTIVITIES[id].emoji,
          style: isAtIt(s, id) ? PRIMARY : SECONDARY,
          disabled: isAtIt(s, id),
        })))),
      // With a move to choose while he meditates it's one more than fits in a row.
      ...chunk(deeds, MAX_ROW_BUTTONS).map((group) => row(...group)),
      row(
        ...(leavesNews(s) ? [button("chest", "Fill the tea chest", { emoji: "🍃", style: PRIMARY })] : []),
        ...(s.skin ? [] : [button("who", "Who are you?", { emoji: "🚪", style: PRIMARY })]),
        button("outside", s.outside ? "Look around" : "Go outside", { emoji: wordsAt(now).emoji }),
        button("log", "Notes", { emoji: "📝" }),
        button("status", "Refresh", { emoji: "🔄" }),
      ),
    ],
  });
}

/** Whether he's in the room where this happens and busy with it. Meditating or training outside isn't that. */
const isAtIt = (s, activityId) => activityId === s.activityId && !s.outside;

const levelText = (s) => [roadText(s), s.startsOverAt && `-# ${rehearsalText(at(s.startsOverAt, "F"))}`].filter(Boolean).join("\n");

function roadText(s) {
  if (s.isDone) {
    return `**You've made it to the black belt, and they call you ${titleOf(s).name}.** The road opens in a later update. Everything `
      + "you earn until then still counts.";
  }
  return `${bar(s.into / s.size)}  ${amount(s.into)} / ${amount(s.size)} to level ${s.level + 1}\n`
    + `You wear the ${s.belt} belt, and they call you ${rankName(titleOf(s))}. ${nextBeltText(s)}`;
}

function lampText({ oil, outside, nextDayAt }, now) {
  return [
    oil.leftMs > 0
      ? `${panes(oil.share)}  ${oilText(oil.leftMs)} left, ${outside ? "for when you're back inside" : `until ${at(now + oil.leftMs, "t")}`}`
      : `${panes(0)}  No oil left, so you train at half speed.`,
    oil.todayMs > 0
      ? `${oilText(oil.todayMs)} left to pour today. More ${at(nextDayAt)}.`
      : `You've poured all of today's oil. More ${at(nextDayAt)}.`,
  ].join("\n");
}

function recapText({ state, summary, recap, serverTime }) {
  if (!rules.wasAway(state, recap, serverTime)) return "";
  const earned = Object.entries(recap.progress);
  return [
    `**While you were away** (${duration(serverTime - recap.since)})`,
    ...earned.map(([id, n]) => `${rules.ACTIVITIES[id]?.emoji ?? "•"} ${activityName(id)} +${amount(n)}`),
    earned.length === 0 && "No training happened.",
    recap.shop.coins >= 1 && `🪙 ${amount(Math.round(recap.shop.guests))} guests left ${amount(Math.round(recap.shop.coins))} coins`,
    leavesNews(summary) && `🍃 ${leavesNews(summary)}`,
    ...recap.lamp.map((news) => `${emojiOf(news)} **${plain(news.by.name)}** ${lampDeed(news, "your")}${quote(news.message)}`),
  ].filter(Boolean).join("\n");
}

const DEED_EMOJI = { drained: "🐈", helped: "🫗", visited: "🍵", head: "🎩", sparred: "🥋" };
const emojiOf = ({ kind, at: when }) => (kind === "umbrella" ? wordsAt(when ?? Date.now()).giftEmoji : DEED_EMOJI[kind]);

/** Why it goes at half speed, if it does. */
function slowText({ outside, oil }, now) {
  if (rules.isInSpring(outside)) return ", warm in the hot spring";
  if (outside) {
    const comfort = rules.comfortOf({ outside }, now);
    if (comfort === "umbrella") return `, ${outside.umbrella.by ? wordsAt(now).safe : "warm and dry"}`;
    return comfort === "spring" ? ", in the hot spring" : `, ${comfort ? "" : "half speed "}${wordsAt(now).there}`;
  }
  return oil.leftMs > 0 ? "" : ", half speed without oil";
}

/** When each thing on the list ends, if nobody comes by. */
function planLines({ list, outside }) {
  if (outside) return [`Your list waits until you go back in. At the latest that's ${at(outside.until, "f")}`];
  const lines = list.filter((item) => !item.finished).map(({ id, endsAt, runsOut }, i) =>
    `${i === 0 ? "Until" : `Then ${named(id)}, until`} ${at(endsAt, "f")}${runsOut ? ", when the tea leaves are gone" : ""}`);
  return [...lines, lines.length > 0 ? "Then asleep, until you're back" : "Asleep. Everything on the list is done."];
}

const named = (activityId) => `${rules.ACTIVITIES[activityId].emoji} ${activityName(activityId)}`;

/** What the student does next, with menus to change it. */
export function listCard({ summary: s }) {
  const ids = Object.keys(rules.ACTIVITIES);
  const onList = s.list.map((item) => item.id);
  const menu = (custom_id, placeholder, choices) => choices.length > 0 && row({
    type: SELECT,
    custom_id,
    placeholder,
    options: choices.slice(0, MAX_OPTIONS).map((id) => ({
      label: activityName(id), value: id, emoji: { name: rules.ACTIVITIES[id].emoji },
      description: `Goes on for ${duration(rules.ACTIVITIES[id].limitMs)}`,
    })),
  });
  return message({
    embeds: [{
      title: "Your list",
      color: colorOf(s.activityId),
      description: [
        ...onList.map((id, i) => `${i + 1}. ${named(id)}, for ${duration(rules.ACTIVITIES[id].limitMs)}`),
        "\nEach goes on until its limit, and the tea shop only as long as there are leaves. Then the next one starts. "
          + "Whenever you come by, it starts from the top again.",
      ].join("\n"),
      footer: { text: `Your ${s.belt} belt fits ${s.listFits} things.` },
    }],
    components: [
      menu("list-now", "Do this now", ids.filter((id) => !isAtIt(s, id))),
      onList.length < s.listFits && menu("list-add", "Add to the end", ids.filter((id) => !onList.includes(id))),
      onList.length > 1 && menu("list-drop", "Take off the list", onList),
      row(button("status", "Back")),
    ].filter(Boolean),
  });
}

// ---------------------------------------------------------------------------
// Kata: playing martial arts yourself, see shared/kata.js
// ---------------------------------------------------------------------------

const CUT_EMOJI = { L: "⬅️", U: "⬆️", D: "⬇️", R: "➡️" }; // in the order the buttons are in
const NOT_YET = "▫️"; // a cut that's still to do

const kataEmbed = (description, title = "Kata") => ({ title, color: colorOf(KATA.ACTIVITY), description });

/** How many rounds still count today, for kata and for meditation. */
const roundsText = ({ roundsLeft, roundsPerDay, worthMs }, nextDayAt) => (roundsLeft === 0
  ? `Today's three are done. More are just for fun, until ${at(nextDayAt)}.`
  : `${roundsLeft} ${roundsLeft < roundsPerDay ? "more " : ""}${roundsLeft === 1 ? "round counts" : "rounds count"} today, whatever you play, each worth ${duration(worthMs)}.`);

/** After a good round. */
const wellDone = (worthMs) => (worthMs > 0
  ? `Well done. That's worth ${duration(worthMs)} of training.`
  : "Well done. Today's three are already counted, so this one was for the beauty of it.");

/** How the rounds stand, the moves, and the way to everything else. @param others from game.listPlayers(), for who has the broom */
export function kataCard({ player, state, summary, serverTime: now }, { sweeps }, origin, headline) {
  const kata = describeKata(state, now);
  const { moves, offer, nextChoiceAt } = kata;
  const rounds = roundsText(kata, summary.nextDayAt);
  const next = offer ? "There's a new one to choose." : nextChoiceAt && `The next one to choose comes at level ${nextChoiceAt}.`;
  const known = moves.length === 0 ? "You don't know any moves yet." : `You know ${moves.length} ${moves.length === 1 ? "move" : "moves"}.`;
  return message({
    embeds: [{
      ...kataEmbed([headline, rounds, [known, next].filter(Boolean).join(" "), sweepsText(sweeps, player.id, plain)].filter(Boolean).join("\n\n")),
      ...pictureOf(summary, origin, now, KATA.ACTIVITY),
    }],
    components: [
      row(
        button("kata-start", "Start a round", { style: PRIMARY }),
        ...(offer ? [button("kata-choose", "Choose a new move", { style: PRIMARY })] : []),
        ...(moves.length > 0 ? [button("kata-moves", "Your moves")] : []),
        button("status", "Back"),
      ),
      row(button("spar", "Spar", { emoji: "🥋" }), ...(moves.length > 0 ? [button("kata-own", "Your kata")] : []), button("cards", "Flashcards", { emoji: "🗂️" })),
    ],
  });
}

const moveLine = (id) => `**${MOVES[id].name}**  ${arrowsOf(MOVES[id].cuts)}`;

/** The moves on offer, or null if it isn't time. */
export function chooseCard({ state, serverTime: now }) {
  const { offer } = describeKata(state, now);
  if (!offer) return null;
  return message({
    embeds: [kataEmbed(offer.map((id) => `${moveLine(id)}\n${FAMILIES[MOVES[id].family].name}. ${MOVES[id].says}`).join("\n\n"), "Choose a new move")],
    components: [row(...offer.map((id) => button(`kata-learn:${id}`, MOVES[id].name, { style: PRIMARY })), button("kata", "Back"))],
  });
}

/** All the moves you know. With very many, what people say about them has to go. */
export function movesCard({ state, serverTime: now }) {
  const { moves } = describeKata(state, now);
  const full = moves.map((id) => `${moveLine(id)}\n${MOVES[id].says}`).join("\n");
  const text = full.length <= MAX_DESCRIPTION ? full : moves.map(moveLine).join("\n");
  return message({
    embeds: [kataEmbed(clip(text || "You don't know any moves yet.", MAX_DESCRIPTION), "Your moves")],
    components: [row(button("kata", "Back"))],
  });
}

/** The player's own kata, what friends have to get past, with a menu to put it together. */
export function ownKataCard({ state, serverTime: now }) {
  const { moves, own, isOwnChosen, holds } = describeKata(state, now);
  // Until something is chosen, the first move starts an empty list.
  const chosen = isOwnChosen ? own : [];
  const fits = moves.toReversed().filter((id) => !chosen.includes(id) && chosen.length < SPAR.MOVES && cutsInAll([...chosen, id]) <= holds);
  const description = moves.length === 0 ? "You don't know any moves yet, so there's nothing in it." : [
    ...own.map((id, i) => `${i + 1}. ${moveLine(id)}`),
    `\n${cutsInAll(own)} of ${holds} cuts used, with room for up to ${SPAR.MOVES} moves.`,
    !isOwnChosen && "These are just your newest ones for now. The first move you add starts a list of your own.",
    "Nobody sees what's in it until it comes at them.",
  ].filter(Boolean).join("\n");
  return message({
    embeds: [kataEmbed(description, "Your kata")],
    components: [
      fits.length > 0 && row({
        type: SELECT, custom_id: "kata-own-add", placeholder: "Add a move",
        options: fits.slice(0, MAX_OPTIONS).map((id) => ({ label: MOVES[id].name, value: id, description: arrowsOf(MOVES[id].cuts) })),
      }),
      row(button("kata-own-clear", "Start over", { disabled: !isOwnChosen }), button("kata", "Back")),
    ].filter(Boolean),
  });
}

/** Who there is to spar with, and how it went. Never what's in anybody's kata. */
export function sparCard({ state, serverTime: now }, { players }) {
  const { bouts } = describeKata(state, now);
  const ready = players.filter(({ kata }) => kata.moves > 0).slice(0, MAX_OPTIONS);
  const without = players.filter(({ kata }) => kata.moves === 0).slice(0, 10);
  const today = (id) => (Object.hasOwn(bouts, id) ? ` ${bouts[id] ? "You got past it today" : "It held against you today"}.` : "");
  const sizeOf = (n) => `${n} ${n === 1 ? "move" : "moves"}`;
  const lines = [
    ...ready.map(({ id, name, kata }) => `**${clip(plain(name), 60)}**: ${sizeOf(kata.moves)}. ${kataRecord(kata)}.${today(id)}`),
    ...without.map(({ name }) => `**${clip(plain(name), 60)}**: no kata yet.`),
  ];
  const intro = "A friend's kata, one move after the other, and you do each one back. It works while they're away.\n"
    + "Your first bout with each friend a day leaves them a note, and whoever lost last has the broom. Winning counts as one of the day's three rounds.";
  const challenges = ready.length > MAX_SPAR_BUTTONS
    ? [row({
      type: SELECT, custom_id: "spar-with", placeholder: "Spar with somebody",
      options: ready.map(({ id, name, kata }) => ({ label: clip(name, 100), value: id, description: sizeOf(kata.moves) })),
    })]
    : chunk(ready, MAX_ROW_BUTTONS).map((group) => row(...group.map(({ id, name }) => button(`spar-with:${id}`, clip(name, 80)))));
  return message({
    embeds: [kataEmbed(clip([intro, "", ...(players.length > 0 ? lines : ["You're the only one here so far."])].join("\n"), MAX_DESCRIPTION), "Sparring")],
    components: [...challenges, row(button("kata", "Back"))],
  });
}

const cutsIn = (moves) => moves.map(([, cuts]) => cuts).join("");
/** Which row it is, and in a bout whose kata that is. */
const rowNumber = ({ row: index, rows, with: friend }) => (friend
  ? `${plain(friend.name)}'s kata, move ${index + 1} of ${rows.length}.`
  : `Row ${index + 1} of ${rows.length}.`);

export const missText = (misses) => `Not quite. That's ${misses} of ${KATA.MISSES} mistakes.`;

/** The row to remember. */
export function lookCard({ state: { kata: { round } } }, headline) {
  const moves = round.rows[round.row];
  // Only single cuts would just say the arrows again.
  const names = moves.some(([id]) => id) && moves.map(([id, cuts]) => MOVES[id]?.name ?? arrowsOf(cuts)).join(", then ");
  return message({
    embeds: [kataEmbed([headline, `${rowNumber(round)} Look at it, then press the button.`, `# ${arrowsOf(cutsIn(moves))}`, names].filter(Boolean).join("\n"))],
    components: [row(button(`kata-ready:${round.id}`, "I've got it", { style: PRIMARY }))],
  });
}

/** Your turn. Nothing in here may give away what's still to come, the ids of the buttons neither. */
export function turnCard({ state: { kata: { round } } }) {
  const wanted = cutsIn(round.rows[round.row]);
  const shown = [...wanted].map((cut, i) => (i < round.cuts ? CUTS[cut].arrow : NOT_YET)).join(" ");
  const step = `${round.id}.${round.row}.${round.cuts}.${round.misses}`;
  return message({
    embeds: [kataEmbed(`${rowNumber(round)} Your turn.\n# ${shown}`)],
    components: [row(...Object.entries(CUT_EMOJI).map(([cut, emoji]) => button(`kata-cut:${step}.${cut}`, undefined, { emoji })))],
  });
}

const worthText = (worthMs) => (worthMs > 0
  ? `That's worth ${duration(worthMs)} of training.`
  : "Today's three are already counted, so this one was for the beauty of it.");

/** @param news "over" or "done", from the last cut. @param bout from the game, if it was one */
export function roundOverCard(news, worthMs, bout) {
  if (bout) return boutOverCard(worthMs, bout);
  return message({
    embeds: [kataEmbed(news === "over" ? "Three mistakes, so that round is over. It costs nothing." : `Well done. ${worthText(worthMs)}`)],
    components: [row(button("kata-start", "Once more", { style: PRIMARY }), button("kata", "Back"))],
  });
}

function boutOverCard(worthMs, { with: friend, counts, isWon }) {
  const name = plain(friend.name);
  return message({
    embeds: [kataEmbed([
      isWon ? `**You got past ${name}'s kata.** ${worthText(worthMs)}` : `**${name}'s kata held.** Three mistakes, so that's that.`,
      counts && (isWon ? `${name} has the broom today.` : "You have the broom today."),
      `-# Another bout with ${name} today leaves no note, and the broom stays where it is.`,
    ].filter(Boolean).join("\n"), "Sparring")],
    components: [row(button(`spar-with:${friend.id}`, "Again", { style: PRIMARY }), button("spar", "Back"))],
  });
}

// ---------------------------------------------------------------------------
// Meditating yourself, and what's on your mind, see shared/mind.js. The texts are private: these cards are only ever for their owner.
// ---------------------------------------------------------------------------

const mindEmbed = (description, title = "On your mind") => ({ title, color: colorOf(MIND.ACTIVITY), description });
const firstLine = (text) => text.split("\n")[0];
// A reminder is about the end of a day. Noon of that day is the same date nearly everywhere.
const dayOf = (until) => at(until - rules.DAY / 2, "D");
const thoughtLine = ({ text, until }) => `💭 ${plain(clip(firstLine(text), 120))}${until === null ? "" : `, ${dayOf(until)}`}`;

/** How the rounds stand, what's there, and what you can do with it. */
export function mindCard({ state, summary, serverTime: now }, headline) {
  const mind = describeMind(state, now);
  const { thoughts, holds, haiku, next } = mind;
  const verses = thoughts.filter(({ isVerse }) => isVerse);
  const reminders = thoughts.filter(({ isVerse }) => !isVerse);
  const lines = (most) => [
    verses.length > 0 && "**To know by heart**",
    ...verses.map((one) => `• ${plain(clip(firstLine(one.text), Math.min(most, 80)))} · ${heartText(one, now)}`),
    reminders.length > 0 && "**Reminders**",
    ...reminders.map((one) => `• ${plain(clip(one.text.replace(/\n+/g, " "), most))}`
      + (one.until === null ? "" : ` · ${dayOf(one.until)}${one.isOver ? ", gone by" : ""}`)),
  ];
  const describe = (most) => [
    headline,
    roundsText(mind, summary.nextDayAt),
    thoughts.length > 0 ? lines(most).filter(Boolean).join("\n") : "Nothing of your own on your mind yet.",
    `${thoughts.length} of ${holds} places taken. You know ${haiku.known} of ${haiku.all} haiku by heart.`,
    `Next round: “${plain(clip(firstLine(next.text), 80))}”, ${next.by ? `a haiku by ${next.by}` : "one of yours"}.`,
  ].filter(Boolean).join("\n\n");
  const full = describe(MIND.LONGEST);

  // Your own, then the haiku somebody has started or knows.
  const about = [
    ...verses.map((one) => ({ id: one.id, text: one.text, says: heartText(one, now) })),
    ...Object.entries(HAIKU).filter(([id]) => state.mind.learned[id]).map(([id, { text, by }]) => {
      return { id, text, says: `by ${by}, ${heartText(progressOf(state, id), now)}` };
    }),
  ];
  const menu = (custom_id, placeholder, choices) => choices.length > 0 && row({
    type: SELECT,
    custom_id,
    placeholder,
    options: choices.slice(0, MAX_OPTIONS).map(({ id, text, says }) =>
      ({ label: clip(firstLine(text), 100), value: id, ...(says && { description: clip(says, 100) }) })),
  });
  return message({
    embeds: [mindEmbed(full.length <= MAX_DESCRIPTION ? full : clip(describe(80), MAX_DESCRIPTION))],
    components: [
      row(
        button("mind-start", "Meditate", { style: PRIMARY }),
        ...(thoughts.length < holds ? [button("mind-add:verse", "Learn something"), button("mind-add:reminder", "Remind me")] : []),
        button("status", "Back"),
      ),
      menu("mind-start:choose", "Meditate on...", about),
      menu("mind-forget", "Let go of...", thoughts),
    ].filter(Boolean),
  });
}

export const mindMissText = (misses) => `Not that one. That's ${misses} of ${MIND.MISSES}.`;

/** The text with its gaps, and three words for the one it's about. Nothing here may give away a word that's still to come. */
export function verseCard({ state: { mind: { round } } }, headline) {
  const gaps = round.passes[round.pass];
  const text = piecesOf(round.text, gaps).map(({ gap, open, word, close, n }) => {
    let shown = plain(word);
    if (n < round.gap) shown = `**${shown}**`;
    else if (n === round.gap) shown = plain("__ ? __");
    else if (n > round.gap) shown = plain("____"); // all as long as each other
    return gap + plain(open) + shown + plain(close);
  }).join("");
  const step = `${round.id}.${round.pass}.${round.gap}.${round.misses}`;
  const footer = [`${gaps[0][2] > 1 ? "Part" : "Word"} ${round.gap + 1} of ${gaps.length}`, round.by].filter(Boolean).join(" · ");
  return message({
    embeds: [{ ...mindEmbed([headline, text].filter(Boolean).join("\n\n"), "Meditation"), footer: { text: footer } }],
    components: [row(...gaps[round.gap][1].map((word, choice) => button(`mind-pick:${step}.${choice}`, clip(word, 80))))],
  });
}

/** @param news "over" or "done", from the last word. @param played the round as it was: { verse, text, by } */
export function verseOverCard(news, worthMs, { state, serverTime: now }, { verse, text, by }) {
  const isDone = news === "done";
  const description = isDone
    ? [plain(text), by && `*${plain(by)}*`, wellDone(worthMs), nextVerseText(progressOf(state, verse), now)]
    : ["Your mind has wandered off. It happens to everybody, and it costs nothing."];
  return message({
    embeds: [mindEmbed(description.filter(Boolean).join("\n\n"), "Meditation")],
    components: [row(button(isDone ? "mind-start" : `mind-start:${verse}`, "Once more", { style: PRIMARY }), button("mind", "On your mind"))],
  });
}

// Your own flashcards, see shared/cards.js. What's on them is private unless somebody shares it, and these cards are only ever for one.

const cardsEmbed = (description, title = "Flashcards") => ({ title, color: colorOf(CARDS.ACTIVITY), description });
const deckName = ({ name, isMine, isShared, owner }) => `**${plain(name)}**${isMine ? (isShared ? ", shared" : "") : `, from ${owner ? plain(owner.name) : "the dojo"}`}`;

/** The decks, and a menu to pick one. @param decks from game.getDecks() */
export function decksCard({ state, summary, serverTime: now }, { decks, fits }, headline) {
  const mine = decks.filter(({ isMine }) => isMine).length;
  const lines = decks.slice(0, MAX_OPTIONS).map((deck) => `• ${deckName(deck)}: ${deckText(deck)}`);
  return message({
    embeds: [cardsEmbed(clip([
      headline,
      roundsText(describeCards(state, now), summary.nextDayAt),
      lines.join("\n"),
      mine === 0 && "None of them is yours yet. Write one card on every line, the question first, then a dash or a tab, then the answer. What Quizlet exports fits as it is.",
      `${mine} of ${fits} places on your shelf taken. Nobody sees your cards until you share them.`,
    ].filter(Boolean).join("\n\n"), MAX_DESCRIPTION))],
    components: [
      row({
        type: SELECT, custom_id: "deck", placeholder: "Take one",
        options: decks.slice(0, MAX_OPTIONS).map((deck) => ({
          label: clip(deck.name, 100), value: deck.id, description: clip(deck.isMine ? deckText(deck) : `From ${deck.owner?.name ?? "the dojo"}, ${deckText(deck)}`, 100),
        })),
      }),
      row(...(mine < fits ? [button("deck-add", "New deck", { emoji: "🗂️", style: mine > 0 ? SECONDARY : PRIMARY })] : []), button("kata", "Kata"), button("status", "Back")),
    ],
  });
}

/** One of them, and what you can do with it. */
export const deckCard = (deck, { headline, isSure = false } = {}) => message({
  embeds: [cardsEmbed([headline, `${deckName(deck)}\n${deckText(deck)}`, isSure && "Throw it away, with everything anybody has learned of it?"].filter(Boolean).join("\n\n"))],
  components: isSure
    ? [row(button(`deck-drop:${deck.id}.yes`, "Throw it away", { style: PRIMARY }), button(`deck:${deck.id}`, "Keep it"))]
    : [
      row(button(`cards-start:${deck.id}`, "Start a round", { style: PRIMARY }), button(`cards-start:${deck.id}.turned`, "The other way round"), button("cards", "Your decks")),
      deck.isMine && row(
        button(`deck-share:${deck.id}.${deck.isShared ? "no" : "yes"}`, deck.isShared ? "Keep it to yourself" : "Share it with everybody here"),
        button(`deck-drop:${deck.id}`, "Throw it away"),
      ),
    ].filter(Boolean),
});

export const deckModal = () => ({
  custom_id: "deck-add",
  title: "A new deck",
  components: [
    { type: LABEL, label: "What is it about?", description: "Only you ever see it, until you share it.", component: { type: TEXT_INPUT, custom_id: "name", style: 1, required: true, max_length: CARDS.NAME } },
    {
      type: LABEL, label: "The cards", description: "One on every line: question, a dash or a tab, answer. What Quizlet exports fits.",
      component: { type: TEXT_INPUT, custom_id: "text", style: 2, required: true, max_length: 4000 },
    },
  ],
});

/** What's asked, and what hangs on the three dummies. Short answers fit on the buttons. */
export function askCard({ state: { cards: { round } } }, headline) {
  const { question, choices, isNew } = askOf(round);
  const isShort = choices.every((one) => one.length <= 75);
  return message({
    embeds: [{
      ...cardsEmbed([headline, `**${plain(question)}**`, !isShort && choices.map((one, i) => `${i + 1}. ${plain(one)}`).join("\n")].filter(Boolean).join("\n\n"), plain(round.name)),
      footer: { text: [`${round.queue.length} to go`, round.misses > 0 && `${round.misses} of ${CARDS.MISSES} wrong`, isNew && "new"].filter(Boolean).join(" · ") },
    }],
    components: [row(...choices.map((one, i) => button(`cards-cut:${round.id}.${round.cuts.length}.${i}`, isShort ? one : String(i + 1))))],
  });
}

/** After a cut. @param ask the card it was about. A wrong one says what's right, that's what they're for */
export const cutText = ({ question, choices, right }, isRight) => (isRight ? "Right." : `Not that one. ${plain(question)}: **${plain(choices[right])}**. It comes again.`);

/** @param news "over" or "done", from the last cut. headline: about that one. deck: the round's */
export const cardsOverCard = (news, worthMs, deck, headline) => message({
  embeds: [cardsEmbed([
    headline, news === "done" ? `All of them are down. ${wellDone(worthMs)}` : `That's ${CARDS.MISSES} wrong, so take a break. What you've learned on the way stays.`,
  ].filter(Boolean).join("\n\n"))],
  components: [row(button(`cards-start:${deck}`, "Once more", { style: PRIMARY }), button("cards", "Your decks"), button("status", "Your training"))],
});

// Serving tea yourself, see shared/serve.js. First everybody says what they'd like, and on the next card that's gone.

const serveEmbed = (description, title = "Serving tea") => ({ title, color: colorOf(SERVE.ACTIVITY), description });
const POT_EMOJI = { green: "🟢", roasted: "🟠", cherry: "🌸" };
const potName = (pot) => `${POTS[pot][0].toUpperCase()}${POTS[pot].slice(1)}`;

/** How the rounds stand, and how it goes. */
export function serveCard({ state, summary, serverTime: now }, headline) {
  const serving = describeServing(state, now);
  return message({
    embeds: [serveEmbed([
      headline,
      roundsText(serving, summary.nextDayAt),
      "The neighbors sit down and say what they'd like. Keep it in your head. Then they hold out their cups, and you pour. "
        + `With the third wrong cup a round is over.${serving.isHarderAt ? ` They're still going easy on you, until level ${serving.isHarderAt} of tea ceremony.` : ""}`,
    ].filter(Boolean).join("\n\n"))],
    components: [row(button("serve-start", "Put the kettle on", { style: PRIMARY }), button("shop", "Tea shop", { emoji: "🍵" }), button("status", "Back"))],
  });
}

/** Who sits there, and what they say. */
export function ordersCard({ state: { serve: { round } } }, headline) {
  const lines = round.trays[round.tray].orders.map((order) => `**${NEIGHBORS[order.who].name}:** ${sayingOf(order)}`);
  return message({
    embeds: [{ ...serveEmbed([headline, lines.join("\n")].filter(Boolean).join("\n\n")), footer: { text: `Table ${round.tray + 1} of ${round.trays.length}` } }],
    components: [row(button(`serve-pour:${round.id}`, "Coming right up", { style: PRIMARY }))],
  });
}

/** Whose turn it is, and the three pots. Nothing here may give away what anybody said. */
export function cupCard({ state: { serve: { round } } }, headline) {
  const { who } = cupAt(round, round.tray, round.turn);
  return message({
    embeds: [{
      ...serveEmbed([headline, `**${NEIGHBORS[who].name}** holds out a cup.`].filter(Boolean).join("\n\n")),
      footer: { text: `Cup ${round.turn + 1} of ${round.trays[round.tray].turns.length}` },
    }],
    components: [row(...POTS.map((tea, pot) =>
      button(`serve-cup:${round.id}.${round.tray}.${round.turn}.${round.misses}.${pot}`, potName(pot), { emoji: POT_EMOJI[tea] })))],
  });
}

export const wrongCupText = ({ round }) => `${NEIGHBORS[cupAt(round, round.tray, round.turn).who].name} looks into the cup, and then at you. That's ${round.misses} of ${SERVE.MISSES}.`;
export const rightCupText = (pot) => `${potName(pot)}. That was it.`;
export const NEXT_TABLE = "Everybody drinks, and nobody says a word. That's a good sign. Then the next ones sit down.";

/** @param news "over" or "done", from the last cup */
export const serveOverCard = (news, worthMs) => message({
  embeds: [serveEmbed(news === "done" ? `The cups are empty, and they bow on their way out.\n\n${wellDone(worthMs)}` : "The kettle has gone cold. It happens to everybody, and it costs nothing.")],
  components: [row(button("serve-start", "Once more", { style: PRIMARY }), button("status", "Your training"))],
});

/** The form for something new. @param kind "verse" to learn by heart, or "reminder" */
export function thoughtModal(kind) {
  const isVerse = kind === "verse";
  const field = (label, description, component) => ({ type: LABEL, label, description, component: { type: TEXT_INPUT, ...component } });
  return {
    custom_id: `mind-add:${isVerse ? "verse" : "reminder"}`,
    title: isVerse ? "Learn something" : "Remind me",
    components: [
      field(isVerse ? "What to learn by heart" : "What to remind you of",
        isVerse ? `${MIND.FEWEST_WORDS} to ${MIND.MOST_WORDS} words. Only you ever see it.` : "Only you ever see it.",
        { custom_id: "text", style: 2, required: true, min_length: 1, max_length: MIND.LONGEST }),
      ...(isVerse ? [] : [field("In how many days?", "Leave it empty if it isn't about a day.", { custom_id: "days", style: 1, required: false, max_length: 4 })]),
    ],
  };
}

// ---------------------------------------------------------------------------
// The world outside: a card for each place
// ---------------------------------------------------------------------------

const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1);

/**
 * Where he sits, who else is there, and what there is to see.
 * @param thing what he's looking at right now, if he is: { name, says }
 */
/** What the picture over somebody's head is called here. Nobody forgets a face that let them down. */
const WANTS = { glasses: "👓", soup: "🍜", coin: "🪙", carrot: "🥕", train: "🚉", fish: "🐟", umbrella: "☂️", noodle: "💢" };
const JUST_NOW = 10 * rules.MINUTE;

const inHand = ({ carrot, radish }) => [
  carrot > 0 && `${carrot} carrot${carrot > 1 ? "s" : ""}`, radish > 0 && `${radish} radish${radish > 1 ? "es" : ""}`,
].filter(Boolean).join(" and ");

/**
 * Whoever would like something out here. Nobody walks in Discord, so for the way there are three places to look at, and one of them is it.
 * @param asked the one you're talking to, before you've said yes
 * @returns { lines, buttons }
 */
function favorsIn(place, favors, asked, seed) {
  const { asking, open, missed, harvest, beds } = favors;
  const carried = inHand(harvest);
  const here = asking.filter((one) => one.at === place);
  const isGrowing = place === "fields" && Object.values(beds).some((left) => left > 0);
  const pull = isGrowing ? [button("pull", "Pull something out", { emoji: "🥕" })] : [];
  const gives = open?.harvest && carried ? [button(`there:${open.step}.${open.at}`, `Give it to ${lowerFirst(open.name)}`)] : [];
  const carries = carried && `You carry ${carried}.`;
  if (open) {
    return {
      lines: [`${WANTS[open.wants]} **${open.name}** is waiting. Time's up ${at(open.until)}. ${open.asks}`, carries],
      buttons: open.harvest ? [...(place === open.at ? pull : [button(`outside:${open.at}`, `To ${lowerFirst(PLACES[open.at].name)}`)]), ...gives]
        : open.answers ? open.answers.map((words) => button(`say:${open.step}.${words}`, words))
          : [...placesToLook(open, seed).map(({ where, name }) => button(`there:${open.step}.${where}`, name)), ...pull],
    };
  }
  const talks = here.find(({ id }) => id === asked);
  if (talks) {
    return {
      lines: [`${WANTS[talks.wants]} **${talks.name}.** ${talks.asks}`, `You'd have ${talks.minutes} minutes. ${talks.coins > 0 ? `It's worth ${talks.coins} coins and a good name.` : "There's nothing in it for you but peace."}`, carries],
      buttons: [button(`help:${talks.id}`, "I'll do it", { style: PRIMARY }), button("outside", "Not now")],
    };
  }
  return {
    lines: [
      missed && missed.isFresh && `**Too late.** ${missed.says}`,
      here.length > 0 && `${here.map(({ wants, name }, i) => `${WANTS[wants]} **${i ? lowerFirst(name) : name}**`).join(", ").replace(/, (?=[^,]*$)/, " and ")} would like something.`,
      carries,
    ],
    buttons: [...here.map(({ id, wants, name }) => button(`ask:${id}`, name, { emoji: WANTS[wants] })), ...pull],
  };
}

/** @param thing { name, says } of what you've just looked at, or heard. asked: who you're talking to, an id from shared/favors.js */
export function outsideCard({ summary: s, state }, { players, serverTime: now }, origin, thing, asked) {
  const { place, until } = s.outside;
  const { name, spots } = PLACES[place];
  const others = players.filter((p) => p.outside?.place === place);
  const isWarm = rules.isInSpring(s.outside);
  const lookOf = ({ outside }) => [rules.isInSpring(outside) ? "in the hot spring" : rules.isDry({ outside }, now) && (outside.umbrella.by ? wordsAt(now).under : "warm and dry"), outside.head?.length > 0 && `${headText(outside.head)} on the head`].filter(Boolean).join(", ");
  const { isTraining } = outThere(s.outside);
  const does = isWarm ? "♨️ You sit in the hot spring, between five monkeys, and meditate" : isTraining ? `🥋 **${ALONE}** (${SUBURI.written}, ${SUBURI.said}): you train ${wordsAt(now).there}` : `🧘 You sit down ${wordsAt(now).there} and meditate`;
  const are = outThere(restIn(place)).isTraining ? ["are", "is"] : ["sit", "sits"];
  const inWords = (p) => `**${clip(plain(p.name), 60)}**${lookOf(p) && ` (${lookOf(p)})`}`;
  const ways = Object.values(spots).filter(({ to, inside, hidden }) => (to || inside) && !hidden);
  const wayOut = ({ name: label, to, inside }) => button(to ? `outside:${to[0]}` : `inside:${inside}`, label);
  const things = Object.entries(spots).filter(([, { to, inside, hidden }]) => !to && !inside && !hidden);
  const favors = describeFavors(state, now);
  const { missed } = favors;
  const wishes = favorsIn(place, { ...favors, missed: missed && { ...missed, isFresh: now - missed.at < JUST_NOW } }, asked, state.seed);
  return message({
    embeds: [{
      title: name,
      color: colorOf(s.activityId),
      description: [
        thing && `**${thing.name}.** ${saysAt(thing, now)}\n`,
        ...wishes.lines,
        favors.known,
        (favors.known || wishes.lines.some(Boolean)) && " ",
        `${does}, +${amount(s.perHour)} an hour. ${outsideText(s, now)}`,
        place === rules.OUTSIDE.SPRING.place && !isWarm && "All you see is what your lamp shows you. But it's said that fireflies come to whoever sits still for a while.",
        s.outside.towel && "There's a towel on your head. You keep it until you go back in, and everybody can see where you've been.",
        s.outside.head?.length > 0 && `On your head: ${headText(s.outside.head)}. It falls off once you get up.`,
        others.length > 0 && `${others.slice(0, 10).map(inWords).join(", ")} ${others.length > 1 ? are[0] : are[1]} here, too.`,
        `Your list waits until you go back in. At the latest that's ${at(until, "f")}.`,
      ].filter(Boolean).join("\n"),
      ...pictureOf(s, origin, now),
    }],
    components: [
      row({
        type: SELECT, custom_id: "look", placeholder: "Look at something",
        options: things.slice(0, MAX_OPTIONS).map(([spot, { name: label }]) => ({ label, value: `${place}.${spot}` })),
      }),
      others.length > 0 && row({
        type: SELECT, custom_id: "meet", placeholder: "Go over to somebody",
        options: others.slice(0, MAX_OPTIONS).map((p) => ({ label: clip(p.name, 100), value: p.id, ...(lookOf(p) && { description: clip(lookOf(p), 100) }) })),
      }),
      wishes.buttons.length > 0 && row(...wishes.buttons),
      // Discord takes five buttons in a row, and the street has four ways out.
      ways.length > 3 && row(...ways.map(wayOut)),
      row(
        ...(place === rules.OUTSIDE.SPRING.place && !isWarm ? [button("fireflies", "Follow the fireflies", { emoji: "✨" })] : []),
        ...(ways.length > 3 ? [] : ways.map(wayOut)),
        button("inside", "Go home", { emoji: "🏮", style: PRIMARY }),
        button("status", "Your training"),
      ),
    ].filter(Boolean),
  });
}

/** How somebody sits out there. */
function sitsText({ outside }, now) {
  const comfort = rules.comfortOf({ outside }, now);
  if (comfort === "spring") return "♨️ Sits in the hot spring, in the middle of the bamboo, as fast as in a room.";
  const words = wordsAt(now);
  const { isTraining } = outThere(outside);
  if (comfort !== "umbrella") return `${words.emoji} ${isTraining ? `Trains ${words.there}` : `Sits ${words.there} and meditates`}, ${comfort ? "" : "half "}as fast as in a room.`;
  return outside.umbrella.by
    ? `${words.giftEmoji} ${isTraining ? "Trains" : "Sits"} ${words.friends}, as fast as in a room. It's theirs until ${at(outside.umbrella.until, "t")}.`
    : `${words.giftEmoji} ${words.alone}, as fast as in a room, until ${at(outside.umbrella.until, "t")}.`;
}

/** A friend who sits outside, and what you can do for them, or to them. */
export function friendCard({ summary: mine, player }, friend, now, headline) {
  const { umbrella, head } = rules.refusalsOutside(friend, mine, player.id, now);
  const name = clip(plain(friend.name), 60);
  const { outside } = friend;
  const words = wordsAt(now);
  return message({
    content: headline,
    embeds: [{
      title: name,
      color: colorOf(rules.activityAt(outside)),
      description: !outside ? `**${name}** has gone inside.` : [
        sitsText(friend, now),
        outside.head?.length > 0 && `On the head, from the bottom up: ${headText(outside.head)}.`,
        umbrella === null && `\nYour ${words.gift}: ${giftText(now)} You have it back tomorrow.`,
        umbrella === "UMBRELLA_IS_OUT" && `\nYour own ${words.gift} is out until ${at(mine.nextDayAt, "t")}.`,
        head === "ALREADY_ON_HEAD" && "\nOne of those is yours. Somebody else has to put the next one on.",
      ].filter(Boolean).join("\n"),
    }],
    components: [
      head === null && row({
        type: SELECT, custom_id: "head", placeholder: "Put something on their head",
        options: Object.entries(ON_HEADS).map(([what, label]) => ({ label: label[0].toUpperCase() + label.slice(1), value: `${friend.id}.${what}` })),
      }),
      row(
        ...(umbrella === null ? [button(`umbrella:${friend.id}`, `Leave them your ${words.gift}`, { emoji: words.giftEmoji, style: PRIMARY })] : []),
        button(`visit:${friend.id}`, "Their tea shop", { emoji: "🍵" }),
        button("outside", "Look around"),
      ),
    ].filter(Boolean),
  });
}

// ---------------------------------------------------------------------------
// The drinks machines
// ---------------------------------------------------------------------------

/** The machine in a place, or null. @returns [its name in shared/world.js, its words] */
const machineIn = (place) => Object.entries(PLACES[place].spots).find(([, { closeUp }]) => closeUp === "machine");

const thingText = (id) => `**${FINDS[id].name}.** ${FINDS[id].says}`;

/** What came of the coin or the kick. @param can { what, more } from the game */
function canText({ what, more }, isKick) {
  if (what === "coin_back") return "Your coin drops back into the tray.";
  if (what === null) return isKick ? "Nothing. The machine doesn't feel it." : "Nothing comes. The machine hums to itself, with your coin in it.";
  return [what, more].filter(Boolean).map(thingText).join("\n");
}

/**
 * The machine from close up, with a button for every can.
 * @param can what came just now, if anything was asked of it. isKick: it was a kick
 */
export function machineCard({ state, summary: s, serverTime: now }, { players }, place, can, isKick = false) {
  const [, thing] = machineIn(place);
  const gone = new Set([...rules.todayCans(state, now)[place], ...players.flatMap((p) => p.cans[place])]);
  const left = s.machine.left[place];
  const owes = s.machine.owes === place;
  const slots = Array.from({ length: rules.MACHINE.CANS }, (_, slot) => slot);
  return message({
    embeds: [{
      title: "A drinks machine",
      color: colorOf(s.activityId),
      description: [
        `${thing.says}\n`,
        can && `${canText(can, isKick)}\n`,
        `${s.machine.price} coins a can. 🪙 You have ${amount(s.coins)}.`,
        left > 0 ? `You can have ${left} more from this one today.` : "That's all from this one today.",
        owes && "It still has your coin.",
      ].filter(Boolean).join("\n"),
    }],
    components: [
      // Only a question mark on each, so no label.
      ...chunk(slots, 4).map((group) => row(...group.map((slot) => ({
        type: BUTTON, style: SECONDARY, custom_id: `can:${place}.${slot}`, disabled: gone.has(slot), emoji: { name: gone.has(slot) ? "🔴" : "❔" },
      })))),
      row(
        button(`kick:${place}`, "Kick it", { emoji: "🦶", style: owes ? PRIMARY : SECONDARY, disabled: !owes }),
        button(`found:${place}`, "What you've found", { emoji: "🎒" }),
        button("outside", "Look around"),
      ),
    ],
  });
}

/** What's kept of it all. @param place the machine to go back to */
export function foundCard({ summary: s }, place) {
  const lines = Object.entries(FINDS).filter(([id]) => s.things[id] > 0).map(([id, { name }]) => `• **${name}**${s.things[id] > 1 ? ` × ${s.things[id]}` : ""}`);
  return message({
    embeds: [{
      title: "What you've found",
      color: colorOf(s.activityId),
      description: lines.join("\n") || "Nothing yet. There's a machine right here.",
    }],
    components: [row(button(`look:${place}.${machineIn(place)[0]}`, "The machine", { emoji: "🥤" }), button("outside", "Look around"))],
  });
}

// ---------------------------------------------------------------------------
// The arcade
// ---------------------------------------------------------------------------

/** Every cabinet, with a link to play it and a button for the file. */
export function arcadeCard() {
  const cabinets = Object.entries(CABINETS);
  const buttons = cabinets.flatMap(([id, { name, link }]) =>
    [{ type: BUTTON, style: LINK, label: name, url: link }, button(`arcade-file:${id}`, `${name} as a file`, { emoji: "💾" })]);
  const rows = chunk(buttons, cabinets.length > 4 ? 4 : 2).map((group) => row(...group)); // there's room for five rows
  return message({
    embeds: [{
      title: "The arcade",
      color: FLAME,
      description: cabinets.map(([, { name, says }]) => `**${name}.** ${says}`).join("\n\n"),
    }],
    components: [...rows, row(button("outside", "Look around"))],
  });
}

/** What comes with a game's file. */
export const gameFileText = (id) =>
  message({ content: `**${CABINETS[id].name}.** The whole game in one file. Save it on a computer and open it with a browser.` });

// ---------------------------------------------------------------------------
// The tea shop
// ---------------------------------------------------------------------------

/** What's there and what can be bought, with a button for each. */
export function shopCard({ summary: s }) {
  const { shop } = s;
  const offers = Object.entries(shop.next).filter(([, next]) => next !== null);
  const why = (next) => (next.refusal === "NO_ROOM_FOR_CUPS" ? ", once there's another table" : "");
  return message({
    embeds: [{
      title: "Your tea shop",
      color: colorOf(rules.SHOP.ACTIVITY),
      description: [
        `🪙 **${amount(s.coins)} coins**`,
        `${shopText(s)}\n`,
        `${shop.tables} ${shop.tables === 1 ? "table" : "tables"}, ${shop.cups} ${shop.cups === 1 ? "cup" : "cups"}, and a tea chest for ${shop.chestHolds} guests. `
          + `Every guest pays ${shop.pays} coins. ${amount(shop.guests)} served so far.`,
        ...offers.map(([what, next]) => `• **${UPGRADES[what].name}** for ${amount(next.price)}: ${UPGRADES[what].brings(next)}${why(next)}`),
        offers.length === 0 && "It can't get any better than this.",
      ].filter(Boolean).join("\n"),
    }],
    components: [
      row(button("chest", `Fill the tea chest: ${chestText(shop).toLowerCase()}`, {
        emoji: "🍃", style: shop.leavesLeft < shop.chestHolds / 2 ? PRIMARY : SECONDARY, disabled: shop.refusal !== null,
      })),
      offers.length > 0 && row(...offers.map(([what, next]) =>
        button(`buy:${what}-${next.step}`, `${UPGRADES[what].name}, ${amount(next.price)}`, { disabled: next.refusal !== null }))),
      row(
        ...(isAtIt(s, rules.SHOP.ACTIVITY) ? [] : [button(`train:${rules.SHOP.ACTIVITY}`, "Run it now", { emoji: "🍵", style: PRIMARY })]),
        button("serve", "Serve tea", { emoji: "🫖" }), button("status", "Back"),
      ),
    ].filter(Boolean),
  });
}

const visitEmbed = ({ visited, serverTime }) => ({
  title: clip(`${plain(visited.name)}'s tea shop`, 200),
  color: colorOf(rules.SHOP.ACTIVITY),
  description: [
    `${friendsShopText(visited, rules.oilLeft(visited, serverTime) > 0, plain)}\n`,
    `${shopSize(visited.shop)}. Every guest pays ${visited.shop.pays} coins. ${amount(visited.shop.guests)} served so far.`,
  ].join("\n"),
});

/** A friend's tea shop, from the inside. */
export const visitCard = (answer) => message({
  embeds: [visitEmbed(answer)],
  components: [row(button(`pour:${answer.visited.id}`, "Pour oil into their lamp", { emoji: "🫗" }), button("lamps", "Your friends"), button("status", "Go home"))],
});

/** The same for the channel it happened in. */
export const visitText = (actorName, answer) => message({
  content: `🍵 **${plain(actorName)}** ${lampDeed({ kind: "visited", isOpen: answer.visited.shop.guestsPerHour > 0 }, `**${plain(answer.visited.name)}**'s`)}`,
  embeds: [visitEmbed(answer)],
});

// ---------------------------------------------------------------------------
// Friends' lamps
// ---------------------------------------------------------------------------

const oilOf = (player, now) => {
  const left = rules.oilLeft(player, now);
  return left > 0 ? oilText(left) : "no oil";
};

/** Everyone's oil, with a menu to pour some in and one to drain some. */
export function lampsCard({ summary: mine }, { players, serverTime: now }) {
  const menu = (custom_id, placeholder, choices, textOf = (p) => `Level ${p.level}, ${oilOf(p, now)}`) => choices.length > 0 && row({
    type: SELECT,
    custom_id,
    placeholder,
    options: choices.slice(0, MAX_OPTIONS).map((p) =>
      ({ label: clip(p.name, 100), value: p.id, description: clip(textOf(p), 100) })),
  });
  const hasRoom = (p) => p.holdsMs - rules.oilLeft(p, now) >= rules.MINUTE;
  const cat = mine.drainsLeft > 0 ? `Your cat has room for ${mine.drainsLeft} more today.` : `Your cat is full until ${at(mine.nextDayAt, "t")}.`;
  return message({
    embeds: [{
      title: "Whose lamp?",
      description: players.length === 0 ? "You're the only one here so far." : [
        ...players.slice(0, 40).map((p) => `**${plain(p.name)}**, level ${p.level}: ${oilOf(p, now)}${p.outside ? ", outside" : p.asleep ? ", asleep" : ""}`),
        `\n🫗 Pouring gives them up to ${duration(rules.FRIENDS.POUR_MS)} of yours. You have ${oilText(mine.oil.todayMs)} left today.`,
        `🐈 Draining takes up to ${duration(rules.FRIENDS.DRAIN_MS)} of theirs. ${cat}`,
      ].join("\n"),
      footer: { text: "It only ever costs time. Nobody loses what they've earned." },
    }],
    components: [
      mine.oil.todayMs >= rules.MINUTE && menu("pour", "Pour some oil in", players.filter(hasRoom)),
      mine.drainsLeft > 0 && menu("drain", "Send the cat", players.filter((p) => rules.oilLeft(p, now) > 0)),
      menu("visit", "Visit a tea shop", players, (p) => friendsShopText(p, rules.oilLeft(p, now) > 0)),
      row(button("status", "Back")),
    ].filter(Boolean),
  });
}

/** A last step before the deed, with room for a note. */
export const noteModal = (deed, target) => ({
  custom_id: `${deed}:${target.id}`,
  title: clip(deed === "pour" ? `Pour oil into ${target.name}'s lamp` : `Send the cat to ${target.name}'s lamp`, 45),
  components: [{
    type: LABEL,
    label: "Leave a note (optional)",
    component: {
      type: TEXT_INPUT, custom_id: "message", style: 1, required: false,
      max_length: rules.FRIENDS.MESSAGE_MAX_LENGTH,
    },
  }],
});

export const playerChoices = ({ players, serverTime }, typed) => players
  .filter((p) => p.name.toLowerCase().includes(typed.toLowerCase()))
  .slice(0, MAX_OPTIONS)
  .map((p) => ({ name: clip(`${p.name} (${oilOf(p, serverTime)})`, 100), value: p.id }));

/** What just happened, for the channel it happened in and on top of the player's own card. */
export const deedText = ({ player, deed }) =>
  `${emojiOf(deed)} **${plain(player.name)}** ${lampDeed(deed, `**${plain(deed.targetName)}**'s`)}${quote(deed.message)}`;

const ALERT_TITLES = {
  drained: "Your lamp is missing some oil", helped: "Your lamp is fuller than before",
  head: "There's something on your head",
};

/** The way to what it was done to. */
function alertButton(kind) {
  if (kind === "sparred") return button("kata-own", "See your kata", { emoji: "🥋" });
  if (kind === "umbrella" || kind === "head") return button("outside", "Look around", { emoji: "🌧️" });
  return button("fill", "Fill your lamp", { emoji: "🏮", style: kind === "drained" ? PRIMARY : SECONDARY });
}

/** DM to the player it was done to. */
export const lampAlert = (actorName, deed) => message({
  embeds: [{
    title: deed.kind === "umbrella" ? wordsAt(deed.at ?? Date.now()).news
      : deed.kind === "sparred" ? (deed.isWon ? "Somebody got past your kata" : "Your kata held") : ALERT_TITLES[deed.kind],
    color: colorOf(deed.activityId),
    description: `**${plain(actorName)}** ${noteText(deed)}${quote(deed.message)}` // which for a bout says who has the broom
      + (deed.kind === "drained" ? `\n\n${rules.ACTIVITIES[deed.activityId].distracted}` : ""),
  }],
  components: [row(
    alertButton(deed.kind),
    button("status", "See my training"),
  )],
});

// ---------------------------------------------------------------------------
// Everything else
// ---------------------------------------------------------------------------

/** The notes by a player's lamp. @param isOwner adds the way to everyone's log */
export function notesCard({ entries, nextBefore }, { isOwner }) {
  const lines = entries.map((note) => `${note.readAt ? "" : "🔸 "}${at(note.at)} **${plain(note.actor.name)}** ${noteText(note)}${quote(note.message)}`);
  const hasNew = entries.some((note) => !note.readAt);
  return message({
    embeds: [{
      title: "Notes by your lamp",
      description: lines.join("\n") || NO_NOTES,
      ...(lines.length > 0 && { footer: { text: READ_NOTES } }),
    }],
    components: [row(
      ...(hasNew ? [button(`read:${entries[0].id}`, "Mark as read", { style: PRIMARY })] : []),
      ...(nextBefore ? [button(`log:${nextBefore}`, "Older")] : []),
      button("status", "My training"),
      ...(isOwner ? [button("everyone", "Everyone's log", { emoji: "📜" })] : []),
    )],
  });
}

/** What everyone did. Only for the owner. */
export function everyonesCard({ entries, nextBefore }) {
  const lines = entries.map((entry) => `${at(entry.at)} ${logSentence(entry, plain)}${quote(entry.message)}`);
  return message({
    embeds: [{ title: "Everyone's log", description: lines.join("\n") || "Nothing has happened yet." }],
    components: [row(
      ...(nextBefore ? [button(`everyone:${nextBefore}`, "Older")] : []),
      button("log", "My notes", { emoji: "📝" }),
    )],
  });
}

/** The first thing a new player reads in Discord. On the page that's Welcome in src/components/Notes.jsx. */
export function welcomeText(name) {
  return `**Welcome to the dojo, ${plain(name)}.** ${GOAL}\n\n`
    + "📋 **Line up what to do.** You do one thing after the other, even when you're not here. Change it with `/list`.\n"
    + `🏮 **Keep your lamp filled.** You train twice as fast while there's oil in it. It's full now, which lasts `
    + `${duration(rules.LAMP.TANKS[0].holdsMs)}. Pour more in with \`/fill\`.\n`
    + "🐈 **Send the cat to your friends' lamps** with `/drain`, or help them out with `/pour`. It only ever costs time, "
    + "never what anyone has earned. They can do the same to you.\n\n**Your way in:**";
}

/** The last few versions of the game. All of them are in the menu of the page. */
export const newsCard = () => message({
  embeds: VERSIONS.slice(0, 3).map(({ id, name, news }) => ({
    title: `${shortVersion(id)}: ${name}`, color: FLAME, description: news.map((line) => `- ${line}`).join("\n"),
  })),
  components: [row(button("status", "Your training"))],
});

// What there is a picture of: the three rooms, and every place outside in each weather. The card of anything else does without.
const TAKEN = ["meditation", "martial_arts", "tea_ceremony", "street", "market", "dojo", "grove", "fields", "spring"];

function sceneOf({ outside, activityId }) {
  if (!outside) return activityId;
  return rules.isInSpring(outside) ? "spring" : outside.place;
}

/**
 * The picture on a card: where he is or what he's doing right now, with himself in it and the belt he wears. How they're made
 * is in tools/cards/README.md.
 * @param scene something else than right now, by the names in TAKEN
 */
function pictureOf(s, origin, now, scene = sceneOf(s)) {
  if (!TAKEN.includes(scene)) return {};
  const weather = Object.hasOwn(rules.ACTIVITIES, scene) ? "" : `-${rules.weatherAt(now)}`;
  return { image: { url: `${origin}/art/cards/${scene}${weather}-${skinOf(s)}-${s.belt}.png` } };
}

/** Everybody at every belt, made by tools/dojo/portraits.py. */
const portraitOf = (skin, belt) => `/art/who/${skin}-${belt}.png`;
/** "You're the robot." */
export const whoText = (skin) => `You're ${SKINS[skin].name.replace(/^The /, "the ")}.`;

/** The door on the first evening: whoever he could be stands in it. Or who he is. @param skin whoever he's looking at */
export function whoCard({ summary: s }, origin, skin = s.skin ?? Object.keys(SKINS)[0]) {
  const id = s.skin ?? skin;
  const { name, about, names } = SKINS[id];
  return message({
    embeds: [{
      title: s.skin ? whoText(id) : name,
      color: FLAME,
      description: [
        about,
        names[0] === names[1] ? `Around here everybody calls you **${names[0]}**, whatever belt you wear.` : `Around here they'd call you **${names[0]}**, and with every belt something better.`,
        s.skin ? `Right now it's **${titleOf(s).name}**. You can be somebody else once you're the sensei.`
          : "It's only about how you look and what people call you. But you stay who you are until you're the sensei.",
      ].join("\n\n"),
      thumbnail: { url: origin + portraitOf(id, s.belt) },
    }],
    components: [
      !s.skin && row({
        type: SELECT, custom_id: "who", placeholder: "Somebody else",
        options: Object.entries(SKINS).map(([value, one]) => ({ label: one.name, value, description: clip(one.about, 100), default: value === id })),
      }),
      row(...(s.skin ? [] : [button(`that-is-me:${id}`, "That's me", { style: PRIMARY })]), button("status", "Your training")),
    ].filter(Boolean),
  });
}

/** The intro, one card per shot. The pictures are made by tools/intro/cards.py. @param shot counts from 0. isNobody: hasn't said yet who he is */
export function introCard(shot, origin, isNobody) {
  const isLast = shot === STORY.length - 1;
  return message({
    embeds: [{
      color: FLAME,
      description: isLast ? "**His lamp is still on.**" : STORY[shot].says.map(([, text]) => text).join("\n"),
      image: { url: `${origin}/art/intro/${shot + 1}.${shot === 0 ? "gif" : "png"}` },
      footer: { text: `${shot + 1} of ${STORY.length}` },
    }],
    components: [isLast
      ? row(isNobody ? button("who", "Go in", { emoji: "🚪", style: PRIMARY }) : button("status", "Look around", { emoji: "🏮", style: PRIMARY }))
      : row(button(`intro:${shot + 1}`, "Next", { style: PRIMARY }), button("status", "Skip"))],
  });
}

/** Everybody has begun again. It should feel like the first evening, so it starts with the story, too. */
export const dayOneCard = ({ summary: s }, origin) => message({
  embeds: [{
    title: NEW_ROAD.title, color: FLAME,
    description: [NEW_ROAD.says, NEW_ROAD.keeps, NEW_ROAD.early(s.level)].filter(Boolean).join("\n\n"),
    image: { url: `${origin}/art/intro/1.gif` },
  }],
  components: [row(button("intro:0", "Watch the story", { emoji: "🎬", style: PRIMARY }), button(s.skin ? "status" : "who", "Skip it"))],
});

export const linkMessage = (link, intro) => message({
  content: `${intro}\n<${link}>\n\nThis link is your key, so anyone who has it can play as you. It works on your phone `
    + "and your computer. If it ever gets out, run `/newkey`.\n\nRather stay in Discord? `/status` does everything "
    + "the page does, and `/alerts` DMs you when someone was at your lamp.",
  components: [row(button("intro:0", "Watch the story", { emoji: "🎬" }))],
});

export const botKeyMessage = (name, key, link, origin) => message({
  content: `**Key for ${plain(name)}.** Only you can see this. Running the command again replaces it.\n`
    + `\`\`\`\n${key}\n\`\`\`API: \`${origin}/api\`, with the header \`Authorization: Bearer <key>\`\nWeb page: <${link}>`,
});

export const textMessage = (content) => message({ content });

export function errorMessage(error) {
  if (!(error instanceof GameError)) return textMessage("Something went wrong in the dojo. Try again in a moment.");
  const { retryAt } = error.details;
  return textMessage(error.message + (retryAt ? ` Try again ${at(retryAt)}.` : ""));
}

function chunk(items, size) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
