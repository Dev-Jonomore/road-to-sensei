// worker/discord/render.js: turns game data into Discord messages.
import * as rules from "../../shared/rules.js";
import { GOAL, activityName, amount, duration, logSentence, flaskCost, nextBeltText } from "../../shared/format.js";
import { STORY } from "../../shared/story.js";
import { GameError } from "../errors.js";

const ROW = 1, BUTTON = 2, SELECT = 3, TEXT_INPUT = 4, LABEL = 18; // component types
const PRIMARY = 1, SECONDARY = 2, DANGER = 4;                      // button styles
const FLAME = 0xff9152;                                            // the lamp's orange
const MAX_OPTIONS = 25, MAX_ROW_BUTTONS = 5, MAX_ACTIVITY_ROWS = 3;

// Every part is always set, because updating a message keeps any part that's left out.
const message = ({ content = "", embeds = [], components = [] }) =>
  ({ content, embeds, components, allowed_mentions: { parse: [] } });

/** Escapes names and notes, so they can't format a message or mention anyone. */
export const plain = (text) => text.replace(/[!-/:-@[-`{-~]/g, "\\$&"); // all ASCII punctuation
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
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
  return message({
    embeds: [{
      title: `${plain(player.name)} · ${s.rank.name}, level ${s.level}`,
      color: colorOf(s.activityId),
      description: [headline, recapText(snapshot), levelText(s)].filter(Boolean).join("\n\n"),
      fields: [
        {
          name: "Training",
          value: `${activity.emoji} **${activity.name}**, ${activity.doing}\n`
            + `+${amount(s.perHour)} an hour${s.lamp ? "" : ", half speed in the dark"}\n${planLines(s).join("\n")}`,
        },
        { name: "Lamp", value: lampText(s, now) },
        {
          name: "Progress",
          value: s.activities.map((a) =>
            `${rules.ACTIVITIES[a.id].emoji} ${activityName(a.id)}: level ${a.level}, ${amount(a.progress)} earned`).join("\n"),
        },
      ],
      ...(activity.art && { image: { url: origin + activity.art } }),
    }],
    components: [
      ...chunk(ids, MAX_ROW_BUTTONS).slice(0, MAX_ACTIVITY_ROWS).map((group) => row(...group.map((id) =>
        button(`train:${id}`, activityName(id), {
          emoji: rules.ACTIVITIES[id].emoji,
          style: id === s.activityId ? PRIMARY : SECONDARY,
          disabled: id === s.activityId,
        })))),
      row(
        button("light", s.lamp ? "Refill your lamp" : "Light your lamp", {
          emoji: "🏮", style: s.lamp ? SECONDARY : PRIMARY, disabled: s.flasksLeft === 0,
        }),
        button("list", "Change the list", { emoji: "📋" }),
        button("targets", "Blow out a lamp", { emoji: "💨", disabled: s.blowOutsLeft === 0 }),
        button("log", "Dojo log", { emoji: "📜" }),
        button("status", "Refresh", { emoji: "🔄" }),
      ),
    ],
  });
}

function levelText(s) {
  if (s.atFork) {
    return "**You've reached the fork in the path: Sensei or Ronin.** That choice comes in a later "
      + "update. Everything you earn until then still counts.";
  }
  return `${bar(s.into / s.size)}  ${amount(s.into)} / ${amount(s.size)} to level ${s.level + 1}\n`
    + `Your belt is ${s.belt}. ${nextBeltText(s)}`;
}

function lampText(s, now) {
  const left = `${s.flasksLeft} of ${rules.LAMP.FLASKS_PER_DAY} flasks of oil left today. More ${at(s.nextDayAt)}.`;
  if (!s.lamp) return `Out. In the dark you train at half speed.\n${left}`;
  const { litAt, burnsUntil, safeUntil, multiplier, doubled } = s.lamp;
  return [
    `${panes((burnsUntil - now) / (burnsUntil - litAt))}  ${duration(burnsUntil - now)} of oil left, until ${at(burnsUntil, "t")}`,
    now < safeUntil ? `It burns too strong to blow out until ${at(safeUntil, "t")}.` : "It's burning low, so it can be blown out.",
    doubled && `First flask of the day: training counts ×${multiplier}.`,
    left,
  ].filter(Boolean).join("\n");
}

function recapText({ state, recap, serverTime }) {
  if (!rules.isRecapDue(state, recap, serverTime)) return "";
  const earned = Object.entries(recap.progress);
  return [
    `**While you were away** (${duration(serverTime - recap.since)})`,
    ...earned.map(([id, n]) => `${rules.ACTIVITIES[id]?.emoji ?? "•"} ${activityName(id)} +${amount(n)}`),
    earned.length === 0 && "No training happened.",
    ...recap.blowOuts.map((hit) =>
      `💨 **${plain(hit.by.name)}** blew out your lamp with ${duration(hit.forfeitedMs)} of oil left.${quote(hit.message)}`),
  ].filter(Boolean).join("\n");
}

/** Asks before refilling a lamp that still has oil in it. */
export function confirmRefill({ summary: s, serverTime: now }) {
  return message({
    content: `Your lamp still has ${duration(s.lamp.burnsUntil - now)} of oil, and it only holds one flask. Refilling `
      + `now wastes what's left and ${flaskCost(s.flasksLeft)}.`,
    components: [row(
      button(`light:${s.lamp.litAt}`, "Refill it", { emoji: "🏮", style: DANGER }),
      button("status", "Keep it burning"),
    )],
  });
}

/** When each thing on the list ends, if nobody comes by. */
function planLines({ list }) {
  const lines = list.filter((item) => !item.finished)
    .map(({ id, endsAt }, i) => (i === 0 ? `Until ${at(endsAt, "f")}` : `Then ${named(id)}, until ${at(endsAt, "f")}`));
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
        "\nEach goes on until its limit, then the next one starts. Coming back starts every limit over.",
      ].join("\n"),
      footer: { text: `Your ${s.belt} belt fits ${s.listFits} things.` },
    }],
    components: [
      menu("list-now", "Do this now", ids.filter((id) => id !== s.activityId)),
      onList.length < s.listFits && menu("list-add", "Add to the end", ids.filter((id) => !onList.includes(id))),
      onList.length > 1 && menu("list-drop", "Take off the list", onList),
      row(button("status", "Back")),
    ].filter(Boolean),
  });
}

// ---------------------------------------------------------------------------
// Blowing out someone's lamp
// ---------------------------------------------------------------------------

/** Who can be blown out, and why the rest can't. @param when formats a timestamp */
function targetStatus(player, when) {
  switch (player.shield) {
    case null: return "can be blown out";
    case "LAMP_TOO_FULL": return `safe ${when(player.safeUntil)}`;
    case "TARGET_ALREADY_HIT": return "already blown out today";
    default: return player.asleep ? "asleep" : "in the dark";
  }
}

export function targetsCard({ players }) {
  const open = players.filter((p) => p.shield === null).slice(0, MAX_OPTIONS);
  const list = players.slice(0, 40)
    .map((p) => `**${plain(p.name)}**, level ${p.level}: ${targetStatus(p, (ms) => `until ${at(ms, "t")}`)}`);
  return message({
    embeds: [{
      title: "Whose lamp?",
      description: list.join("\n") || "You're the only one here so far.",
      footer: { text: "They lose the oil that's left in it. Nothing they've earned is touched." },
    }],
    components: [
      ...(open.length > 0 ? [row({
        type: SELECT,
        custom_id: "aim",
        placeholder: "Choose someone",
        options: open.map((p) => ({ label: clip(p.name, 100), value: p.id, description: `Level ${p.level}` })),
      })] : []),
      row(button("status", "Back")),
    ],
  });
}

/** A last step before the deed, with room for a note. */
export const noteModal = (target) => ({
  custom_id: `blowout:${target.id}`,
  title: clip(`Blow out ${target.name}'s lamp`, 45),
  components: [{
    type: LABEL,
    label: "Leave a note (optional)",
    component: {
      type: TEXT_INPUT, custom_id: "message", style: 1, required: false,
      max_length: rules.BLOW_OUT.MESSAGE_MAX_LENGTH,
    },
  }],
});

export const playerChoices = ({ players, serverTime }, typed) => players
  .filter((p) => p.name.toLowerCase().includes(typed.toLowerCase()))
  .sort((a, b) => (a.shield !== null) - (b.shield !== null))
  .slice(0, MAX_OPTIONS)
  .map((p) => ({
    name: clip(`${p.name} (${targetStatus(p, (ms) => `for ${duration(ms - serverTime)}`)})`, 100),
    value: p.id,
  }));

const hitText = (blowerName, hit) =>
  `💨 **${plain(blowerName)}** blew out **${plain(hit.targetName)}**'s lamp with ${duration(hit.forfeitedMs)} of oil left.`
  + quote(hit.message);

/** For the channel it happened in. */
export const blowOutNews = (snapshot) => message({ content: hitText(snapshot.player.name, snapshot.hit) });
export const blowOutHeadline = (snapshot) => hitText(snapshot.player.name, snapshot.hit);

/** DM to the player whose lamp it was. */
export const blownOutAlert = (blowerName, hit) => message({
  embeds: [{
    title: "Your lamp was blown out",
    color: colorOf(hit.activityId),
    description: `**${plain(blowerName)}** did it, with ${duration(hit.forfeitedMs)} of oil left.${quote(hit.message)}\n\n`
      + rules.ACTIVITIES[hit.activityId].blownOut,
  }],
  components: [row(
    button("light", "Light your lamp", { emoji: "🏮", style: PRIMARY }),
    button("status", "See my training"),
  )],
});

// ---------------------------------------------------------------------------
// Everything else
// ---------------------------------------------------------------------------

export function logCard({ entries, nextBefore }) {
  const lines = entries.map((entry) => `${at(entry.at)} ${logSentence(entry, plain)}${quote(entry.message)}`);
  return message({
    embeds: [{ title: "Dojo log", description: lines.join("\n") || "Nothing has happened yet." }],
    components: [row(
      ...(nextBefore ? [button(`log:${nextBefore}`, "Older")] : []),
      button("status", "My training"),
    )],
  });
}

/** The first thing a new player reads in Discord. On the page that's Welcome in src/components/Notes.jsx. */
export function welcomeText(name) {
  const { OILS, FLASKS_PER_DAY } = rules.LAMP;
  return `**Welcome to the dojo, ${plain(name)}.** ${GOAL}\n\n`
    + "📋 **Line up what to do.** You do one thing after the other, even when you're not here. Change it with `/list`.\n"
    + `🏮 **Light your lamp.** You train twice as fast while it burns. It lasts ${duration(OILS[0].burnMs)}, and you have oil for `
    + `${FLASKS_PER_DAY} a day.\n`
    + "💨 **Blow out someone else's**, once a day, when half its oil is gone. They lose the oil that's left, never what "
    + "they've earned. They can do the same to you.\n\n**Your way in:**";
}

/** The intro, one card per shot. The pictures are made by tools/intro/cards.py. @param shot counts from 0 */
export function introCard(shot, origin) {
  const isLast = shot === STORY.length - 1;
  return message({
    embeds: [{
      color: FLAME,
      description: isLast ? "**His lamp is still waiting.**" : STORY[shot].says.map(([, text]) => text).join("\n"),
      image: { url: `${origin}/art/intro/${shot + 1}.${shot === 0 ? "gif" : "png"}` },
      footer: { text: `${shot + 1} of ${STORY.length}` },
    }],
    components: [isLast
      ? row(button("light", "Light your lamp", { emoji: "🏮", style: PRIMARY }), button("status", "Look around"))
      : row(button(`intro:${shot + 1}`, "Next", { style: PRIMARY }), button("status", "Skip"))],
  });
}

export const linkMessage = (link, intro) => message({
  content: `${intro}\n<${link}>\n\nThis link is your key, so anyone who has it can play as you. It works on your phone `
    + "and your computer. If it ever gets out, run `/newkey`.\n\nRather stay in Discord? `/status` does everything "
    + "the page does, and `/alerts` DMs you when someone blows out your lamp.",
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
