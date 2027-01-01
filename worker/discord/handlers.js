// worker/discord/handlers.js: what each command, button, menu and form does. The game itself is in
// ../game.js, shared with the web API.
import { ACTIVITIES } from "../../shared/rules.js";
import { STORY } from "../../shared/story.js";
import { GameError, badRequest } from "../errors.js";
import * as game from "../game.js";
import { getKey, linkFor, revokeKey, rotateKey } from "../keys.js";
import { findPlayer, savePlayer, setAlerts } from "../store.js";
import { parseMessage, parsePlayerId } from "../validate.js";
import * as render from "./render.js";
import { editReply, sendLink } from "./rest.js";

const COMMAND = 2, COMPONENT = 3, AUTOCOMPLETE = 4, FORM = 5;        // what Discord sends
const REPLY = 4, DEFERRED_REPLY = 5, UPDATE = 7, CHOICES = 8, OPEN_FORM = 9; // what it accepts back
const EPHEMERAL = 64;                                                 // only the caller sees it

const COMMANDS = {
  play, newkey, status, log: showLog, botkey, blowout, alerts, list: (c) => showList(c),
  train: (c, { activity }) => train(c, activity),
  light: (c) => light(c),
};
const COMPONENTS = {
  status, train, light, log: showLog, targets: showTargets, aim: openNoteForm, intro,
  list: showList, "list-now": startNow, "list-add": addToList, "list-drop": takeOffList,
};
const WORKS_WITHOUT_ACCOUNT = ["play", "botkey"];

/** @returns {Promise<object>} the interaction response to send back */
export async function respond(interaction, env, ctx, origin) {
  const user = interaction.member?.user ?? interaction.user;
  const c = {
    interaction, env, ctx, origin,
    userId: user.id,
    name: nameOf(user, interaction.member),
    inServer: Boolean(interaction.guild_id),
    isHome: interaction.guild_id === env.DISCORD_GUILD_ID,
  };
  const { data, type } = interaction;
  if (!WORKS_WITHOUT_ACCOUNT.includes(data.name) && !(await findPlayer(env.DB, c.userId))) {
    throw new GameError(404, "NOT_JOINED", "You haven't joined the dojo yet. Run /play in the server to start.");
  }

  if (type === COMMAND && COMMANDS[data.name]) return COMMANDS[data.name](c, readOptions(data.options));
  if (type === AUTOCOMPLETE) return suggestPlayers(c, data.options);
  const [action, argument] = (data.custom_id ?? "").split(":");
  if (type === COMPONENT && COMPONENTS[action]) return COMPONENTS[action](c, data.values?.[0] ?? argument);
  if (type === FORM && action === "blowout") return submitNoteForm(c, argument, data.components);
  throw badRequest("I don't know that one. Try /status.");
}

// ---------- Links and keys ----------

async function play(c) {
  return replyLater(c, async () => {
    const now = Date.now();
    let isNew = false;
    if (c.isHome) isNew = await savePlayer(c.env.DB, { id: c.userId, kind: "human", name: c.name }, now);
    else if (!(await findPlayer(c.env.DB, c.userId))) {
      throw new GameError(403, "JOIN_IN_SERVER", "Run /play in the dojo's server first. After that, everything works here too.");
    }
    const intro = isNew ? render.welcomeText(c.name) : "**Your way into the dojo:**";
    return deliverLink(c, await getKey(c.env, c.userId, c.userId, now), intro);
  });
}

async function newkey(c) {
  return replyLater(c, async () => {
    const key = await rotateKey(c.env, c.userId, c.userId, Date.now());
    return deliverLink(c, key, "**Your new link.** The old one has stopped working.");
  });
}

async function deliverLink(c, key, intro) {
  const link = linkFor(c.origin, key);
  if (!c.inServer) return render.linkMessage(link, intro); // the reply is already a DM
  if (await sendLink(c.env, c.userId, link, intro)) return render.textMessage("I've sent your link. Check your DMs.");
  return render.linkMessage(link, `I couldn't DM you, so here it is. Only you can see this.\n${intro}`);
}

/** The story, card by card. The first one is a message of its own, so the link it was opened from stays. */
function intro(c, shot) {
  const number = Math.min(STORY.length - 1, Math.max(0, Math.trunc(Number(shot)) || 0));
  const card = render.introCard(number, c.origin);
  if (number > 0) return show(c, card);
  return c.inServer ? privately(card) : { type: REPLY, data: card };
}

/** Owner only. Issues or revokes the key a bot player uses on the web API. */
async function botkey(c, { issue, revoke }) {
  if (c.userId !== c.env.OWNER_DISCORD_ID) throw new GameError(403, "OWNER_ONLY", "Only the dojo's owner can do that.");
  const botId = (issue ?? revoke).bot;
  const bot = c.interaction.data.resolved.users[botId];
  if (!bot.bot) throw badRequest("That's a person. They can run /play themselves.");
  const name = nameOf(bot, c.interaction.data.resolved.members?.[botId]);
  const now = Date.now();

  if (revoke) {
    const revoked = await revokeKey(c.env, botId, now);
    return privately(render.textMessage(`${render.plain(name)} ${revoked ? "can't get in any more." : "has no key to revoke."}`));
  }
  await savePlayer(c.env.DB, { id: botId, kind: "bot", name }, now);
  const key = await rotateKey(c.env, botId, c.userId, now);
  return privately(render.botKeyMessage(name, key, linkFor(c.origin, key), c.origin));
}

// ---------- Playing ----------

async function status(c) {
  return card(c, await game.sync(c.env, c.userId, { seen: true }));
}

async function train(c, activityId) {
  const snapshot = await game.switchActivity(c.env, c.userId, activityId, { seen: true });
  return card(c, snapshot, `Now ${ACTIVITIES[activityId].doing}.`);
}

async function showList(c) {
  return show(c, render.listCard(await game.sync(c.env, c.userId)));
}

async function startNow(c, activityId) {
  return show(c, render.listCard(await game.switchActivity(c.env, c.userId, activityId)));
}

async function addToList(c, activityId) {
  return show(c, render.listCard(await game.changeList(c.env, c.userId, (list) => [...list, activityId])));
}

async function takeOffList(c, activityId) {
  const without = (list) => list.filter((id) => id !== activityId);
  return show(c, render.listCard(await game.changeList(c.env, c.userId, without)));
}

/** @param lampId litAt of the lamp to refill while it's burning, from the confirm button */
async function light(c, lampId) {
  try {
    const snapshot = await game.lightLamp(c.env, c.userId, { refill: lampId ? Number(lampId) : null, seen: true });
    const { name, burnsUntil } = snapshot.summary.lamp;
    return card(c, snapshot, `🏮 Your lamp is lit. This flask of ${name.toLowerCase()} lasts until ${render.at(burnsUntil, "t")}.`);
  } catch (error) {
    if (error.code !== "ALREADY_BURNING") throw error;
    const snapshot = await game.getState(c.env, c.userId);
    if (snapshot.summary.flasksLeft === 0) throw error;
    return show(c, render.confirmRefill(snapshot));
  }
}

async function showLog(c, before) {
  return show(c, render.logCard(await game.getLog(c.env, { before: Number(before) || undefined, limit: 10 })));
}

async function showTargets(c) {
  return show(c, render.targetsCard(await game.listPlayers(c.env, c.userId)));
}

async function openNoteForm(c, targetId) {
  return { type: OPEN_FORM, data: render.noteModal(await findPlayer(c.env.DB, parsePlayerId(targetId))) };
}

async function submitNoteForm(c, targetId, components) {
  const message = parseMessage(components[0]?.component?.value);
  const snapshot = await game.blowOut(c.env, c.ctx, c.userId, parsePlayerId(targetId), { message, seen: true });
  return card(c, snapshot, render.blowOutHeadline(snapshot));
}

async function blowout(c, { player, message }) {
  const note = parseMessage(message);
  const target = await resolvePlayer(c, player);
  const snapshot = await game.blowOut(c.env, c.ctx, c.userId, target.id, { message: note, seen: true });
  // In a channel it's public: half the fun is everyone seeing it.
  if (c.inServer) return { type: REPLY, data: render.blowOutNews(snapshot) };
  return card(c, snapshot, render.blowOutHeadline(snapshot));
}

/** Autocomplete sends an ID, but people can also just type a name. */
async function resolvePlayer(c, value) {
  const { players } = await game.listPlayers(c.env, c.userId);
  const matches = players.filter((p) => p.id === value || p.name.toLowerCase() === value.trim().toLowerCase());
  if (value === c.userId) throw badRequest("That's your own lamp.");
  if (matches.length === 0) throw badRequest("Nobody by that name is in the dojo. Pick someone from the list.");
  if (matches.length > 1) throw badRequest("More than one person has that name. Pick one from the list.");
  return matches[0];
}

async function suggestPlayers(c, options) {
  const typed = options.find((option) => option.focused)?.value ?? "";
  return { type: CHOICES, data: { choices: render.playerChoices(await game.listPlayers(c.env, c.userId), typed) } };
}

async function alerts(c, { on }) {
  await setAlerts(c.env.DB, c.userId, on);
  return show(c, render.textMessage(on
    ? "I'll DM you when someone blows out your lamp."
    : "No more DMs about your lamp. You'll still see it when you come back."));
}

// ---------- Replies ----------

const privately = (data) => ({ type: REPLY, data: { ...data, flags: EPHEMERAL } });

/** Updates the message a button belongs to, or answers a command. Private in the server. */
function show(c, message) {
  if (c.interaction.message) return { type: UPDATE, data: message };
  return c.inServer ? privately(message) : { type: REPLY, data: message };
}

const card = (c, snapshot, headline) => show(c, render.statusCard(snapshot, c.origin, headline));

/** For work that may take longer than the 3 seconds Discord allows, such as sending a DM. */
function replyLater(c, work) {
  const finish = async () => {
    let message;
    try {
      message = await work();
    } catch (error) {
      if (!(error instanceof GameError)) console.error("Deferred reply failed", error);
      message = render.errorMessage(error);
    }
    await editReply(c.env, c.interaction, message);
  };
  c.ctx.waitUntil(finish().catch((error) => console.error("Couldn't edit the reply", error.message)));
  return { type: DEFERRED_REPLY, data: c.inServer ? { flags: EPHEMERAL } : {} };
}

// ---------- Reading what Discord sends ----------

const nameOf = (user, member) => member?.nick ?? user.global_name ?? user.username;

/** [{ name, value }] to { name: value }, including options nested in subcommands. */
function readOptions(options = []) {
  return Object.fromEntries(options.map(({ name, value, options: nested }) => [name, value ?? readOptions(nested)]));
}
